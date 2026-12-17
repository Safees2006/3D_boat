<?php

namespace App\Services\Admin;

use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminBoatPartService
{
    public const PROTOTYPE_PART_PRESETS = [
        ['key' => 'Hull_Main', 'name' => 'Main Body Hull', 'color' => '#2563EB', 'prefixes' => ['Hull_Main', 'HullMain', 'Body_Main']],
        ['key' => 'Hull_Bottom', 'name' => 'Bottom Hull', 'color' => '#172554', 'prefixes' => ['Hull_Bottom', 'HullBottom', 'Keel']],
        ['key' => 'Interior', 'name' => 'Interior Deck & Ribs', 'color' => '#4EACE5', 'prefixes' => ['Interior', 'Deck']],
        ['key' => 'Bow', 'name' => 'Bow Section', 'color' => '#FFFFFF', 'prefixes' => ['Bow']],
        ['key' => 'Stern', 'name' => 'Stern Section', 'color' => '#2563EB', 'prefixes' => ['Stern', 'Transom']],
        ['key' => 'Gunwale', 'name' => 'Gunwale Trim', 'color' => '#FFFFFF', 'prefixes' => ['Gunwale']],
        ['key' => 'Rubber_Beading', 'name' => 'Rubber Beading', 'color' => '#181C21', 'prefixes' => ['Rubber_Beading', 'RubberBeading', 'Fender']],
        ['key' => 'Design_01', 'name' => 'Primary Design Stripe', 'color' => '#06B6D4', 'prefixes' => ['Design_01', 'Design01']],
        ['key' => 'Design_02', 'name' => 'Secondary Design Accent', 'color' => '#FFFFFF', 'prefixes' => ['Design_02', 'Design02']],
        ['key' => 'Design_03', 'name' => 'Additional Trim Accent', 'color' => '#DC2626', 'prefixes' => ['Design_03', 'Design03']],
    ];

    public function __construct(
        private AdminBoatModelAssetService $assetService,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 25): LengthAwarePaginator
    {
        $assetId = isset($filters['boat_model_asset_id']) ? (int) $filters['boat_model_asset_id'] : 0;
        $boatModelId = isset($filters['boat_model_id']) ? (int) $filters['boat_model_id'] : 0;
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = (string) ($filters['status'] ?? '');

        return BoatPart::query()
            ->with(['asset.boatModel:id,name,model_number'])
            ->when($assetId > 0, fn (Builder $q) => $q->where('boat_model_asset_id', $assetId))
            ->when($boatModelId > 0, fn (Builder $q) => $q->whereHas('asset', fn (Builder $aq) => $aq->where('boat_model_id', $boatModelId)))
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $q) => $q->where('is_active', false))
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('part_key', 'like', $like)
                        ->orWhere('display_name', 'like', $like);
                });
            })
            ->ordered()
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): BoatPart
    {
        $assetId = (int) $data['boat_model_asset_id'];
        $partKey = trim((string) $data['part_key']);

        if (
            BoatPart::query()
                ->where('boat_model_asset_id', $assetId)
                ->where('part_key', $partKey)
                ->exists()
        ) {
            throw ValidationException::withMessages([
                'part_key' => ["Part identifier \"{$partKey}\" is already mapped on this 3D asset version."],
            ]);
        }

        return DB::transaction(function () use ($assetId, $partKey, $data) {
            $part = BoatPart::query()->create([
                'boat_model_asset_id' => $assetId,
                'part_key' => $partKey,
                'display_name' => trim((string) $data['display_name']),
                'mesh_names' => $this->normalizeStringList($data['mesh_names']),
                'material_names' => $this->normalizeStringList($data['material_names'] ?? []),
                'default_color' => strtoupper(trim((string) $data['default_color'])),
                'allow_custom_hex' => (bool) ($data['allow_custom_hex'] ?? true),
                'is_customizable' => (bool) ($data['is_customizable'] ?? true),
                'sort_order' => (int) ($data['sort_order'] ?? 0),
                'is_active' => (bool) ($data['is_active'] ?? true),
            ]);

            $this->syncAssetCustomizationSchema($part->asset()->firstOrFail());

            return $part->load('asset.boatModel:id,name,model_number');
        });
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(BoatPart $part, array $data): BoatPart
    {
        $partKey = trim((string) ($data['part_key'] ?? $part->part_key));

        if (
            BoatPart::query()
                ->where('boat_model_asset_id', $part->boat_model_asset_id)
                ->where('part_key', $partKey)
                ->where('id', '!=', $part->id)
                ->exists()
        ) {
            throw ValidationException::withMessages([
                'part_key' => ["Part identifier \"{$partKey}\" already exists on this 3D asset version."],
            ]);
        }

        return DB::transaction(function () use ($part, $partKey, $data) {
            $part->update([
                'part_key' => $partKey,
                'display_name' => trim((string) ($data['display_name'] ?? $part->display_name)),
                'mesh_names' => array_key_exists('mesh_names', $data)
                    ? $this->normalizeStringList($data['mesh_names'])
                    : $part->mesh_names,
                'material_names' => array_key_exists('material_names', $data)
                    ? $this->normalizeStringList($data['material_names'])
                    : $part->material_names,
                'default_color' => array_key_exists('default_color', $data)
                    ? strtoupper(trim((string) $data['default_color']))
                    : $part->default_color,
                'allow_custom_hex' => array_key_exists('allow_custom_hex', $data)
                    ? (bool) $data['allow_custom_hex']
                    : $part->allow_custom_hex,
                'is_customizable' => array_key_exists('is_customizable', $data)
                    ? (bool) $data['is_customizable']
                    : $part->is_customizable,
                'sort_order' => (int) ($data['sort_order'] ?? $part->sort_order),
                'is_active' => array_key_exists('is_active', $data)
                    ? (bool) $data['is_active']
                    : $part->is_active,
            ]);

            $this->syncAssetCustomizationSchema($part->asset()->firstOrFail());

            return $part->fresh(['asset.boatModel:id,name,model_number']);
        });
    }

    public function updateStatus(BoatPart $part, bool $isActive): BoatPart
    {
        $part->update(['is_active' => $isActive]);
        $this->syncAssetCustomizationSchema($part->asset()->firstOrFail());

        return $part->fresh(['asset.boatModel:id,name,model_number']);
    }

    public function delete(BoatPart $part): void
    {
        $asset = $part->asset()->first();

        DB::transaction(function () use ($part, $asset) {
            $part->delete();
            if ($asset !== null) {
                $this->syncAssetCustomizationSchema($asset);
            }
        });
    }

    /**
     * Auto-map detected GLB meshes matching standard prototype part groups without inventing missing meshes.
     *
     * @return int Number of newly created part mappings
     */
    public function seedDetectedGroups(BoatModelAsset $asset): int
    {
        $asset = $this->assetService->ensureInspected($asset);
        $detectedMeshes = $asset->inspection_metadata['meshes'] ?? [];
        if (! is_array($detectedMeshes) || $detectedMeshes === []) {
            return 0;
        }

        $createdCount = 0;

        DB::transaction(function () use ($asset, $detectedMeshes, &$createdCount) {
            $presets = [
                [
                    'key' => 'Hull_Main',
                    'name' => 'Main Body',
                    'color' => '#2563EB',
                    'matches' => ['Hull_Main', 'HullMain', 'Main_Hull', 'Transom_Blue', 'Body_Main'],
                ],
                [
                    'key' => 'Hull_Bottom',
                    'name' => 'Bottom Hull',
                    'color' => '#172554',
                    'matches' => ['Hull_Bottom', 'HullBottom', 'Lower_Hull', 'Transom_Lower', 'Keel'],
                ],
                [
                    'key' => 'Interior',
                    'name' => 'Interior',
                    'color' => '#4EACE5',
                    'matches' => ['Interior', 'Transom_Interior', 'Deck'],
                ],
                [
                    'key' => 'Bow',
                    'name' => 'Bow',
                    'color' => '#FFFFFF',
                    'matches' => ['Foredeck', 'Bow_Port', 'Bow_Starboard', 'Bow_Deck'],
                    'sort_order' => 4,
                ],
                [
                    'key' => 'Gunwale',
                    'name' => 'Gunwale',
                    'color' => '#FFFFFF',
                    'matches' => ['Gunwale', 'White_Topside'],
                    'sort_order' => 6,
                ],
                [
                    'key' => 'Rubber_Beading',
                    'name' => 'Rubber Beading',
                    'color' => '#181C21',
                    'matches' => ['Rubber_Beading', 'RubberBeading', 'Black_Perimeter_Rub_Rail', 'Rub_Rail', 'Stern_Motor_Mount_Plate', 'Fender'],
                    'sort_order' => 7,
                ],
                [
                    'key' => 'Stern',
                    'name' => 'Stern',
                    'color' => '#2563EB',
                    'matches' => ['Transom_White', 'Transom_Top', 'Stern_Port', 'Stern_Starboard', 'Stern'],
                    'sort_order' => 5,
                ],
                [
                    'key' => 'Design_01',
                    'name' => 'Primary Design',
                    'color' => '#06B6D4',
                    'matches' => ['Design_01', 'Design01', 'Accent_Cyan'],
                ],
                [
                    'key' => 'Design_02',
                    'name' => 'Secondary Design',
                    'color' => '#FFFFFF',
                    'matches' => ['Design_02', 'Design02', 'Accent_White'],
                ],
                [
                    'key' => 'Design_03',
                    'name' => 'Additional Design',
                    'color' => '#DC2626',
                    'matches' => ['Design_03', 'Design03', 'Accent_Red'],
                ],
            ];

            $claimedMeshes = [];
            foreach ($presets as $idx => $preset) {
                $matchedMeshes = [];
                $matchedMaterials = [];

                foreach ($detectedMeshes as $mesh) {
                    $name = (string) ($mesh['name'] ?? $mesh['meshName'] ?? '');
                    if ($name === '' || isset($claimedMeshes[$name])) {
                        continue;
                    }
                    $lower = strtolower($name);
                    foreach ($preset['matches'] as $prefix) {
                        if (str_starts_with($lower, strtolower($prefix))) {
                            $matchedMeshes[] = $name;
                            $claimedMeshes[$name] = true;
                            foreach (($mesh['materials'] ?? []) as $matName) {
                                $matchedMaterials[] = (string) $matName;
                            }
                            break;
                        }
                    }
                }

                $matchedMeshes = array_values(array_unique($matchedMeshes));
                $matchedMaterials = array_values(array_unique($matchedMaterials));

                if ($matchedMeshes === []) {
                    continue;
                }

                $exists = BoatPart::query()
                    ->where('boat_model_asset_id', $asset->id)
                    ->where('part_key', $preset['key'])
                    ->exists();

                if ($exists) {
                    continue;
                }

                BoatPart::query()->create([
                    'boat_model_asset_id' => $asset->id,
                    'part_key' => $preset['key'],
                    'display_name' => $preset['name'],
                    'mesh_names' => $matchedMeshes,
                    'material_names' => $matchedMaterials,
                    'default_color' => $preset['color'],
                    'allow_custom_hex' => true,
                    'is_customizable' => true,
                    'sort_order' => (int) ($preset['sort_order'] ?? ($idx + 1)),
                    'is_active' => true,
                ]);

                $createdCount++;
            }

            $this->syncAssetCustomizationSchema($asset);
        });

        return $createdCount;
    }

    public function syncAssetCustomizationSchema(BoatModelAsset $asset): void
    {
        $parts = $asset->parts()->with('colors')->ordered()->get();
        $schema = is_array($asset->customization_schema) ? $asset->customization_schema : [];

        $defaultColors = [];
        $meshMappings = [];
        $partList = [];

        foreach ($parts as $part) {
            if (! $part->is_active) {
                continue;
            }

            $activeColors = $part->colors
                ->where('is_active', true)
                ->map(fn ($color) => [
                    'id' => $color->id,
                    'name' => $color->name,
                    'code' => $color->code,
                    'hex_code' => $color->hex_code,
                ])
                ->values()
                ->all();

            $defaultColors[$part->part_key] = $part->default_color;
            $meshMappings[$part->part_key] = $part->mesh_names ?? [];
            $partList[] = [
                'id' => $part->id,
                'key' => $part->part_key,
                'label' => $part->display_name,
                'mesh_names' => $part->mesh_names ?? [],
                'material_names' => $part->material_names ?? [],
                'default_color' => $part->default_color,
                'allow_custom_hex' => $part->allow_custom_hex,
                'is_customizable' => $part->is_customizable,
                'allowed_colors' => $activeColors,
                'sort_order' => $part->sort_order,
            ];
        }

        if ($partList !== []) {
            $schema['parts'] = $partList;
            $schema['default_colors'] = $defaultColors;
            $schema['mesh_mappings'] = $meshMappings;
            $asset->forceFill(['customization_schema' => $schema])->save();
        }
    }

    /**
     * @return list<string>
     */
    private function normalizeStringList(mixed $items): array
    {
        if (! is_array($items)) {
            return [];
        }

        $clean = [];
        foreach ($items as $item) {
            $val = trim((string) $item);
            if ($val !== '' && ! in_array($val, $clean, true)) {
                $clean[] = $val;
            }
        }

        return $clean;
    }
}
