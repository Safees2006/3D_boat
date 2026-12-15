<?php

namespace App\Services\Admin;

use App\Models\CustomizationRequest;
use App\Models\Sticker;
use App\Support\PublicMediaStorage;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminStickerService
{
    public const BUILT_IN_CATEGORIES = [
        'Fish',
        'Shark',
        'Dolphin',
        'Anchor',
        'Marine symbols',
        'Decorative graphics',
    ];

    public const BUILT_IN_STICKERS = [
        ['code' => 'fish-sailfish', 'name' => 'Sailfish Crest', 'category' => 'Fish'],
        ['code' => 'fish-tuna', 'name' => 'Yellowfin Tuna', 'category' => 'Fish'],
        ['code' => 'shark-great-white', 'name' => 'Ocean Shark', 'category' => 'Shark'],
        ['code' => 'shark-fin', 'name' => 'Dorsal Shark Fin', 'category' => 'Shark'],
        ['code' => 'dolphin-leap', 'name' => 'Leaping Dolphin', 'category' => 'Dolphin'],
        ['code' => 'dolphin-twin', 'name' => 'Twin Dolphins', 'category' => 'Dolphin'],
        ['code' => 'anchor-classic', 'name' => 'Classic Anchor', 'category' => 'Anchor'],
        ['code' => 'anchor-shield', 'name' => 'Mariner Anchor Crest', 'category' => 'Anchor'],
        ['code' => 'marine-compass', 'name' => 'Compass Rose', 'category' => 'Marine symbols'],
        ['code' => 'marine-wheel', 'name' => 'Helm Wheel', 'category' => 'Marine symbols'],
        ['code' => 'decorative-wave-ribbon', 'name' => 'Ocean Wave Ribbon', 'category' => 'Decorative graphics'],
        ['code' => 'decorative-star-crest', 'name' => 'Southern Star Emblem', 'category' => 'Decorative graphics'],
    ];

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $category = isset($filters['category']) ? trim((string) $filters['category']) : '';
        $status = (string) ($filters['status'] ?? '');
        $boatModelId = isset($filters['boat_model_id']) ? (int) $filters['boat_model_id'] : 0;

        return Sticker::query()
            ->with(['boatModels:id,name,model_number'])
            ->withCount('boatModels')
            ->when($category !== '', fn (Builder $q) => $q->where('category', $category))
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $q) => $q->where('is_active', false))
            ->when($boatModelId > 0, fn (Builder $q) => $q->whereHas('boatModels', fn (Builder $bq) => $bq->where('boat_models.id', $boatModelId)))
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('name', 'like', $like)
                        ->orWhere('code', 'like', $like)
                        ->orWhere('category', 'like', $like);
                });
            })
            ->ordered()
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, ?UploadedFile $image = null): Sticker
    {
        $imagePath = $image ? PublicMediaStorage::storeImage($image, 'stickers', 'image') : null;

        try {
            return DB::transaction(function () use ($data, $imagePath) {
                $sticker = Sticker::query()->create([
                    'name' => trim((string) $data['name']),
                    'code' => strtolower(trim((string) $data['code'])),
                    'category' => trim((string) $data['category']),
                    'image_path' => $imagePath,
                    'default_scale' => round((float) ($data['default_scale'] ?? 1.0), 2),
                    'default_rotation' => (int) ($data['default_rotation'] ?? 0),
                    'supports_color_customization' => (bool) ($data['supports_color_customization'] ?? false),
                    'sort_order' => (int) ($data['sort_order'] ?? 0),
                    'is_active' => (bool) ($data['is_active'] ?? true),
                ]);

                if (isset($data['boat_model_ids']) && is_array($data['boat_model_ids'])) {
                    $entries = array_map(fn ($id) => ['boat_model_id' => (int) $id, 'boat_model_asset_id' => null], $data['boat_model_ids']);
                    $this->syncCompatibility($sticker, $entries);
                }

                return $sticker->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
            });
        } catch (\Throwable $e) {
            PublicMediaStorage::deleteIfManaged($imagePath);
            throw $e;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(
        Sticker $sticker,
        array $data,
        ?UploadedFile $image = null,
        bool $removeImage = false,
    ): Sticker {
        $oldImagePath = $sticker->image_path;
        $newImagePath = $image ? PublicMediaStorage::storeImage($image, 'stickers', 'image') : null;

        try {
            $updated = DB::transaction(function () use ($sticker, $data, $newImagePath, $removeImage) {
                $imagePath = $newImagePath ?? ($removeImage ? null : $sticker->image_path);

                $sticker->update([
                    'name' => trim((string) $data['name']),
                    'code' => strtolower(trim((string) $data['code'])),
                    'category' => trim((string) $data['category']),
                    'image_path' => $imagePath,
                    'default_scale' => round((float) ($data['default_scale'] ?? $sticker->default_scale), 2),
                    'default_rotation' => (int) ($data['default_rotation'] ?? $sticker->default_rotation),
                    'supports_color_customization' => array_key_exists('supports_color_customization', $data)
                        ? (bool) $data['supports_color_customization']
                        : $sticker->supports_color_customization,
                    'sort_order' => (int) ($data['sort_order'] ?? $sticker->sort_order),
                    'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $sticker->is_active,
                ]);

                if (isset($data['boat_model_ids']) && is_array($data['boat_model_ids'])) {
                    $entries = array_map(fn ($id) => ['boat_model_id' => (int) $id, 'boat_model_asset_id' => null], $data['boat_model_ids']);
                    $this->syncCompatibility($sticker, $entries);
                }

                return $sticker->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
            });

            if ($newImagePath !== null || $removeImage) {
                PublicMediaStorage::deleteIfManaged($oldImagePath);
            }

            return $updated;
        } catch (\Throwable $e) {
            PublicMediaStorage::deleteIfManaged($newImagePath);
            throw $e;
        }
    }

    /**
     * @param  list<array{boat_model_id: int, boat_model_asset_id: ?int}>  $entries
     */
    public function syncCompatibility(Sticker $sticker, array $entries): Sticker
    {
        $syncRows = [];
        foreach ($entries as $entry) {
            $syncRows[(int) $entry['boat_model_id']] = [
                'boat_model_asset_id' => isset($entry['boat_model_asset_id']) ? (int) $entry['boat_model_asset_id'] : null,
            ];
        }

        $sticker->boatModels()->sync($syncRows);

        return $sticker->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
    }

    public function updateStatus(Sticker $sticker, bool $isActive): Sticker
    {
        $sticker->update(['is_active' => $isActive]);

        return $sticker->fresh(['boatModels:id,name,model_number'])->loadCount('boatModels');
    }

    public function delete(Sticker $sticker): void
    {
        $isReferenced = CustomizationRequest::query()
            ->get(['id', 'configuration'])
            ->contains(function (CustomizationRequest $req) use ($sticker) {
                foreach (($req->configuration['stickers'] ?? []) as $placed) {
                    if (($placed['stickerId'] ?? null) === $sticker->code) {
                        return true;
                    }
                }

                return false;
            });

        if ($isReferenced) {
            throw ValidationException::withMessages([
                'sticker' => [
                    "Cannot delete sticker \"{$sticker->name}\" because submitted customization requests reference it. Deactivate it instead so historical designs stay intact.",
                ],
            ]);
        }

        $imagePath = $sticker->image_path;

        DB::transaction(function () use ($sticker) {
            $sticker->delete();
        });

        PublicMediaStorage::deleteIfManaged($imagePath);
    }

    public function seedBuiltInStickers(): int
    {
        $created = 0;

        foreach (self::BUILT_IN_STICKERS as $idx => $item) {
            if (Sticker::query()->where('code', $item['code'])->exists()) {
                continue;
            }

            Sticker::query()->create([
                'name' => $item['name'],
                'code' => $item['code'],
                'category' => $item['category'],
                'default_scale' => 1.0,
                'default_rotation' => 0,
                'supports_color_customization' => true,
                'sort_order' => $idx + 1,
                'is_active' => true,
            ]);
            $created++;
        }

        return $created;
    }
}
