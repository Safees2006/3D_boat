<?php

namespace App\Services\Admin;

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\CustomizationRequest;
use App\Models\DesignPattern;
use App\Support\PublicMediaStorage;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminDesignPatternService
{
    public const INITIAL_TEMPLATES = [
        ['code' => 'plain', 'name' => 'Plain Design', 'description' => 'Clean factory hull gelcoat without hull graphics.', 'primary' => '#2563EB', 'secondary' => '#FFFFFF', 'accent' => '#0891B2'],
        ['code' => 'classic_stripe', 'name' => 'Classic Stripe Design', 'description' => 'Traditional twin sheerline stripes along port and starboard hull sides.', 'primary' => '#06B6D4', 'secondary' => '#FFFFFF', 'accent' => '#DC2626'],
        ['code' => 'wave', 'name' => 'Wave Design', 'description' => 'Sweeping ocean swell motif tailored for coastal and offshore trawlers.', 'primary' => '#0891B2', 'secondary' => '#E0F2FE', 'accent' => '#F59E0B'],
        ['code' => 'arrow', 'name' => 'Arrow Design', 'description' => 'Forward-pointing speed spear tapering smoothly toward the bow.', 'primary' => '#126B9A', 'secondary' => '#FFFFFF', 'accent' => '#F59E0B'],
        ['code' => 'shark', 'name' => 'Shark Design', 'description' => 'Bold shark-inspired bow markings for deep-sea fishing vessels.', 'primary' => '#092D40', 'secondary' => '#FFFFFF', 'accent' => '#EF4444'],
        ['code' => 'multi_colour', 'name' => 'Multi-Colour Design', 'description' => 'Multi-zone colour blocks spanning sheerline, midsection, and trim.', 'primary' => '#2563EB', 'secondary' => '#F59E0B', 'accent' => '#DC2626'],
    ];

    public function __construct(
        private AdminBoatModelAssetService $assetService,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = (string) ($filters['status'] ?? '');
        $rendererType = (string) ($filters['renderer_type'] ?? '');
        $boatModelId = isset($filters['boat_model_id']) ? (int) $filters['boat_model_id'] : 0;

        return DesignPattern::query()
            ->with(['boatModels:id,name,model_number'])
            ->withCount('boatModels')
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $q) => $q->where('is_active', false))
            ->when($rendererType !== '', fn (Builder $q) => $q->where('renderer_type', $rendererType))
            ->when($boatModelId > 0, fn (Builder $q) => $q->whereHas('boatModels', fn (Builder $bq) => $bq->where('boat_models.id', $boatModelId)))
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('name', 'like', $like)
                        ->orWhere('code', 'like', $like)
                        ->orWhere('description', 'like', $like);
                });
            })
            ->ordered()
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(
        array $data,
        ?UploadedFile $previewImage = null,
        ?UploadedFile $maskImage = null,
    ): DesignPattern {
        $rendererType = (string) ($data['renderer_type'] ?? 'procedural');
        if ($rendererType === 'uv_mask' && $maskImage === null) {
            throw ValidationException::withMessages([
                'mask_image' => ['A PNG/WebP texture mask image is required for UV mask patterns.'],
            ]);
        }

        $storedPaths = [];
        $previewPath = $previewImage ? PublicMediaStorage::storeImage($previewImage, 'design-patterns/previews', 'preview_image') : null;
        if ($previewPath) {
            $storedPaths[] = $previewPath;
        }
        $maskPath = $maskImage ? PublicMediaStorage::storeImage($maskImage, 'design-patterns/masks', 'mask_image') : null;
        if ($maskPath) {
            $storedPaths[] = $maskPath;
        }

        try {
            return DB::transaction(function () use ($data, $rendererType, $previewPath, $maskPath) {
                $pattern = DesignPattern::query()->create([
                    'name' => trim((string) $data['name']),
                    'code' => strtolower(trim((string) $data['code'])),
                    'description' => isset($data['description']) && trim((string) $data['description']) !== ''
                        ? trim((string) $data['description'])
                        : null,
                    'preview_image_path' => $previewPath,
                    'renderer_type' => $rendererType,
                    'mask_image_path' => $maskPath,
                    'renderer_config' => $data['renderer_config'] ?? null,
                    'primary_default_color' => strtoupper(trim((string) $data['primary_default_color'])),
                    'secondary_default_color' => strtoupper(trim((string) $data['secondary_default_color'])),
                    'accent_default_color' => strtoupper(trim((string) $data['accent_default_color'])),
                    'customizable_channels' => $this->normalizeChannels($data['customizable_channels'] ?? null),
                    'sort_order' => (int) ($data['sort_order'] ?? 0),
                    'is_active' => (bool) ($data['is_active'] ?? true),
                ]);

                if (isset($data['boat_model_ids']) && is_array($data['boat_model_ids'])) {
                    $entries = array_map(fn ($id) => ['boat_model_id' => (int) $id, 'boat_model_asset_id' => null], $data['boat_model_ids']);
                    $this->syncCompatibility($pattern, $entries);
                }

                return $pattern->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
            });
        } catch (\Throwable $e) {
            foreach ($storedPaths as $path) {
                PublicMediaStorage::deleteIfManaged($path);
            }
            throw $e;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(
        DesignPattern $pattern,
        array $data,
        ?UploadedFile $previewImage = null,
        ?UploadedFile $maskImage = null,
        bool $removePreview = false,
        bool $removeMask = false,
    ): DesignPattern {
        $rendererType = (string) ($data['renderer_type'] ?? $pattern->renderer_type);
        $oldPreview = $pattern->preview_image_path;
        $oldMask = $pattern->mask_image_path;

        $newPreview = $previewImage ? PublicMediaStorage::storeImage($previewImage, 'design-patterns/previews', 'preview_image') : null;
        $newMask = $maskImage ? PublicMediaStorage::storeImage($maskImage, 'design-patterns/masks', 'mask_image') : null;

        try {
            $updated = DB::transaction(function () use (
                $pattern,
                $data,
                $rendererType,
                $newPreview,
                $newMask,
                $removePreview,
                $removeMask,
            ) {
                $previewPath = $newPreview ?? ($removePreview ? null : $pattern->preview_image_path);
                $maskPath = $newMask ?? ($removeMask ? null : $pattern->mask_image_path);

                if ($rendererType === 'uv_mask' && ($maskPath === null || $maskPath === '')) {
                    throw ValidationException::withMessages([
                        'mask_image' => ['A UV texture mask asset is required when using UV mask rendering.'],
                    ]);
                }

                $pattern->update([
                    'name' => trim((string) $data['name']),
                    'code' => strtolower(trim((string) $data['code'])),
                    'description' => array_key_exists('description', $data)
                        ? (trim((string) ($data['description'] ?? '')) !== '' ? trim((string) $data['description']) : null)
                        : $pattern->description,
                    'preview_image_path' => $previewPath,
                    'renderer_type' => $rendererType,
                    'mask_image_path' => $maskPath,
                    'primary_default_color' => strtoupper(trim((string) $data['primary_default_color'])),
                    'secondary_default_color' => strtoupper(trim((string) $data['secondary_default_color'])),
                    'accent_default_color' => strtoupper(trim((string) $data['accent_default_color'])),
                    'customizable_channels' => array_key_exists('customizable_channels', $data)
                        ? $this->normalizeChannels($data['customizable_channels'])
                        : $pattern->customizable_channels,
                    'sort_order' => (int) ($data['sort_order'] ?? $pattern->sort_order),
                    'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $pattern->is_active,
                ]);

                if (isset($data['boat_model_ids']) && is_array($data['boat_model_ids'])) {
                    $entries = array_map(fn ($id) => ['boat_model_id' => (int) $id, 'boat_model_asset_id' => null], $data['boat_model_ids']);
                    $this->syncCompatibility($pattern->fresh(), $entries);
                }

                return $pattern->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
            });

            if ($newPreview !== null || $removePreview) {
                PublicMediaStorage::deleteIfManaged($oldPreview);
            }
            if ($newMask !== null || $removeMask) {
                PublicMediaStorage::deleteIfManaged($oldMask);
            }

            return $updated;
        } catch (\Throwable $e) {
            PublicMediaStorage::deleteIfManaged($newPreview);
            PublicMediaStorage::deleteIfManaged($newMask);
            throw $e;
        }
    }

    /**
     * Associate compatible boat models / specific GLB asset versions after validating UV compatibility.
     *
     * @param  list<array{boat_model_id: int, boat_model_asset_id: ?int}>  $entries
     */
    public function syncCompatibility(DesignPattern $pattern, array $entries): DesignPattern
    {
        $syncRows = [];

        foreach ($entries as $entry) {
            $boatModelId = (int) $entry['boat_model_id'];
            $assetId = isset($entry['boat_model_asset_id']) && $entry['boat_model_asset_id'] !== null
                ? (int) $entry['boat_model_asset_id']
                : null;

            $boat = BoatModel::query()->with('activeAsset')->findOrFail($boatModelId);

            if ($pattern->renderer_type === 'uv_mask') {
                $targetAsset = $assetId !== null
                    ? BoatModelAsset::query()->where('boat_model_id', $boatModelId)->findOrFail($assetId)
                    : $boat->activeAsset;

                if ($targetAsset === null) {
                    throw ValidationException::withMessages([
                        'compatibility' => ["Cannot assign UV mask pattern \"{$pattern->name}\" to \"{$boat->name}\" because it has no 3D GLB asset uploaded yet."],
                    ]);
                }

                $inspected = $this->assetService->ensureInspected($targetAsset);
                $hasUv = (bool) ($inspected->inspection_metadata['has_uv_map'] ?? false);

                if (! $hasUv) {
                    throw ValidationException::withMessages([
                        'compatibility' => [
                            "Boat model \"{$boat->name}\" (asset v{$inspected->asset_version}) lacks UV mapping (TEXCOORD_0) and cannot use UV texture pattern \"{$pattern->name}\".",
                        ],
                    ]);
                }
            }

            $syncRows[$boatModelId] = ['boat_model_asset_id' => $assetId];
        }

        $pattern->boatModels()->sync($syncRows);

        return $pattern->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
    }

    public function updateStatus(DesignPattern $pattern, bool $isActive): DesignPattern
    {
        $pattern->update(['is_active' => $isActive]);

        return $pattern->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
    }

    public function delete(DesignPattern $pattern): void
    {
        $isReferenced = CustomizationRequest::query()
            ->get(['id', 'configuration'])
            ->contains(fn (CustomizationRequest $req) => ($req->configuration['designPattern']['patternId'] ?? null) === $pattern->code);

        if ($isReferenced) {
            throw ValidationException::withMessages([
                'pattern' => [
                    "Cannot delete design pattern \"{$pattern->name}\" because submitted customization requests reference it. Deactivate it instead so historical designs remain intact.",
                ],
            ]);
        }

        $previewPath = $pattern->preview_image_path;
        $maskPath = $pattern->mask_image_path;

        DB::transaction(function () use ($pattern) {
            $pattern->delete();
        });

        PublicMediaStorage::deleteIfManaged($previewPath);
        PublicMediaStorage::deleteIfManaged($maskPath);
    }

    public function seedInitialTemplates(): int
    {
        $created = 0;

        foreach (self::INITIAL_TEMPLATES as $idx => $tpl) {
            if (DesignPattern::query()->where('code', $tpl['code'])->exists()) {
                continue;
            }

            DesignPattern::query()->create([
                'name' => $tpl['name'],
                'code' => $tpl['code'],
                'description' => $tpl['description'],
                'renderer_type' => 'procedural',
                'primary_default_color' => $tpl['primary'],
                'secondary_default_color' => $tpl['secondary'],
                'accent_default_color' => $tpl['accent'],
                'customizable_channels' => [
                    'primary' => $tpl['code'] !== 'plain',
                    'secondary' => ! in_array($tpl['code'], ['plain', 'wave', 'arrow'], true),
                    'accent' => in_array($tpl['code'], ['classic_stripe', 'shark', 'multi_colour'], true),
                ],
                'sort_order' => $idx + 1,
                'is_active' => true,
            ]);
            $created++;
        }

        return $created;
    }

    /**
     * @return array<string, bool>
     */
    private function normalizeChannels(mixed $raw): array
    {
        if (is_string($raw)) {
            $raw = json_decode($raw, true);
        }

        $arr = is_array($raw) ? $raw : [];

        return [
            'primary' => (bool) ($arr['primary'] ?? true),
            'secondary' => (bool) ($arr['secondary'] ?? true),
            'accent' => (bool) ($arr['accent'] ?? true),
        ];
    }
}
