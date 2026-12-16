<?php

namespace App\Services\Admin;

use App\Models\BoatModel;
use App\Models\BoatModelImage;
use App\Support\PublicMediaStorage;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminBoatModelService
{
    public function __construct(
        private BoatPublishingValidator $publishingValidator,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $categoryId = isset($filters['boat_category_id']) ? (int) $filters['boat_category_id'] : 0;
        $status = (string) ($filters['status'] ?? '');
        $sortBy = (string) ($filters['sort_by'] ?? 'sort_order');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'asc')) === 'desc' ? 'desc' : 'asc';

        $allowedSorts = ['id', 'name', 'model_number', 'sort_order', 'created_at', 'customization_requests_count'];
        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'sort_order';
        }

        return BoatModel::query()
            ->with(['category:id,name,slug,is_active', 'activeAsset'])
            ->withCount(['assets', 'images', 'customizationRequests'])
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('name', 'like', $like)
                        ->orWhere('model_number', 'like', $like)
                        ->orWhere('slug', 'like', $like);
                });
            })
            ->when($categoryId > 0, fn (Builder $q) => $q->where('boat_category_id', $categoryId))
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $q) => $q->where('is_active', false))
            ->when($status === 'published', fn (Builder $q) => $q->where('is_published', true))
            ->when($status === 'draft', fn (Builder $q) => $q->where('is_published', false))
            ->when($status === 'featured', fn (Builder $q) => $q->where('is_featured', true))
            ->orderBy($sortBy, $sortDir)
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     * @param  array<int, UploadedFile>  $galleryFiles
     */
    public function create(
        array $data,
        ?UploadedFile $thumbnail = null,
        array $galleryFiles = [],
    ): BoatModel {
        $storedPaths = [];
        $thumbnailPath = null;

        if ($thumbnail !== null) {
            $thumbnailPath = PublicMediaStorage::storeImage($thumbnail, 'boat-models/thumbnails', 'thumbnail');
            $storedPaths[] = $thumbnailPath;
        }

        $galleryPaths = [];
        foreach ($galleryFiles as $index => $file) {
            if ($file instanceof UploadedFile) {
                $path = PublicMediaStorage::storeImage($file, 'boat-models/gallery', "images.{$index}");
                $storedPaths[] = $path;
                $galleryPaths[] = $path;
            }
        }

        try {
            return DB::transaction(function () use ($data, $thumbnailPath, $galleryPaths) {
                $name = trim((string) $data['name']);
                $isActive = (bool) ($data['is_active'] ?? true);
                $isPublished = (bool) ($data['is_published'] ?? false);

                $boat = BoatModel::query()->create([
                    'boat_category_id' => (int) $data['boat_category_id'],
                    'name' => $name,
                    'slug' => $this->generateUniqueSlug($name),
                    'model_number' => strtoupper(trim((string) $data['model_number'])),
                    'description' => $this->nullableTrimmed($data['description'] ?? null),
                    'length' => $this->nullableFloat($data['length'] ?? null),
                    'width' => $this->nullableFloat($data['width'] ?? null),
                    'height' => $this->nullableFloat($data['height'] ?? null),
                    'measurement_unit' => (string) ($data['measurement_unit'] ?? 'm'),
                    'material' => $this->nullableTrimmed($data['material'] ?? null),
                    'capacity' => $this->nullableTrimmed($data['capacity'] ?? null),
                    'engine_compatibility' => $this->nullableTrimmed($data['engine_compatibility'] ?? null),
                    'specifications' => $this->normalizeSpecifications($data['specifications'] ?? null),
                    'thumbnail_path' => $thumbnailPath,
                    'is_active' => $isActive,
                    'is_published' => false,
                    'is_featured' => (bool) ($data['is_featured'] ?? false),
                    'sort_order' => (int) ($data['sort_order'] ?? 0),
                ]);

                foreach ($galleryPaths as $idx => $path) {
                    $boat->images()->create([
                        'image_path' => $path,
                        'alt_text' => $boat->name,
                        'is_primary' => $idx === 0,
                        'sort_order' => $idx + 1,
                    ]);
                }

                if ($isPublished) {
                    $this->publishingValidator->ensurePublishable($boat);
                    $boat->update(['is_published' => true]);
                }

                return $boat->load(['category', 'images', 'activeAsset'])->loadCount(['assets', 'images', 'customizationRequests']);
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
        BoatModel $boat,
        array $data,
        ?UploadedFile $thumbnail = null,
        bool $removeThumbnail = false,
    ): BoatModel {
        $oldThumbnailPath = $boat->thumbnail_path;
        $newThumbnailPath = $thumbnail
            ? PublicMediaStorage::storeImage($thumbnail, 'boat-models/thumbnails', 'thumbnail')
            : null;

        try {
            $updated = DB::transaction(function () use ($boat, $data, $newThumbnailPath, $removeThumbnail) {
                $name = trim((string) $data['name']);
                $thumbnailPath = $boat->thumbnail_path;

                if ($newThumbnailPath !== null) {
                    $thumbnailPath = $newThumbnailPath;
                } elseif ($removeThumbnail) {
                    $thumbnailPath = null;
                }

                $isActive = array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $boat->is_active;
                $isPublished = array_key_exists('is_published', $data) ? (bool) $data['is_published'] : $boat->is_published;
                $nextPublished = $isActive ? $isPublished : false;

                $boat->update([
                    'boat_category_id' => (int) ($data['boat_category_id'] ?? $boat->boat_category_id),
                    'name' => $name,
                    'slug' => $this->generateUniqueSlug($name, $boat->id),
                    'model_number' => strtoupper(trim((string) ($data['model_number'] ?? $boat->model_number))),
                    'description' => array_key_exists('description', $data)
                        ? $this->nullableTrimmed($data['description'])
                        : $boat->description,
                    'length' => array_key_exists('length', $data) ? $this->nullableFloat($data['length']) : $boat->length,
                    'width' => array_key_exists('width', $data) ? $this->nullableFloat($data['width']) : $boat->width,
                    'height' => array_key_exists('height', $data) ? $this->nullableFloat($data['height']) : $boat->height,
                    'measurement_unit' => (string) ($data['measurement_unit'] ?? $boat->measurement_unit),
                    'material' => array_key_exists('material', $data)
                        ? $this->nullableTrimmed($data['material'])
                        : $boat->material,
                    'capacity' => array_key_exists('capacity', $data)
                        ? $this->nullableTrimmed($data['capacity'])
                        : $boat->capacity,
                    'engine_compatibility' => array_key_exists('engine_compatibility', $data)
                        ? $this->nullableTrimmed($data['engine_compatibility'])
                        : $boat->engine_compatibility,
                    'specifications' => array_key_exists('specifications', $data)
                        ? $this->normalizeSpecifications($data['specifications'])
                        : $boat->specifications,
                    'thumbnail_path' => $thumbnailPath,
                    'is_active' => $isActive,
                    'is_published' => $nextPublished,
                    'is_featured' => array_key_exists('is_featured', $data)
                        ? (bool) $data['is_featured']
                        : $boat->is_featured,
                    'sort_order' => (int) ($data['sort_order'] ?? $boat->sort_order),
                ]);

                if ($nextPublished) {
                    $this->publishingValidator->ensurePublishable($boat);
                }

                return $boat->fresh(['category', 'images', 'activeAsset'])->loadCount(['assets', 'images', 'customizationRequests']);
            });

            if ($newThumbnailPath !== null || $removeThumbnail) {
                PublicMediaStorage::deleteIfManaged($oldThumbnailPath);
            }

            return $updated;
        } catch (\Throwable $e) {
            PublicMediaStorage::deleteIfManaged($newThumbnailPath);
            throw $e;
        }
    }

    /**
     * @param  array<int, UploadedFile>  $files
     * @return list<BoatModelImage>
     */
    public function addImages(BoatModel $boat, array $files, ?string $altText = null): array
    {
        $storedPaths = [];
        foreach ($files as $idx => $file) {
            $storedPaths[] = PublicMediaStorage::storeImage($file, 'boat-models/gallery', "images.{$idx}");
        }

        try {
            return DB::transaction(function () use ($boat, $storedPaths, $altText) {
                $maxOrder = (int) $boat->images()->max('sort_order');
                $hasPrimary = $boat->images()->where('is_primary', true)->exists();
                $created = [];

                foreach ($storedPaths as $idx => $path) {
                    $created[] = $boat->images()->create([
                        'image_path' => $path,
                        'alt_text' => $this->nullableTrimmed($altText) ?? $boat->name,
                        'is_primary' => ! $hasPrimary && $idx === 0,
                        'sort_order' => $maxOrder + $idx + 1,
                    ]);
                }

                return $created;
            });
        } catch (\Throwable $e) {
            foreach ($storedPaths as $path) {
                PublicMediaStorage::deleteIfManaged($path);
            }
            throw $e;
        }
    }

    /**
     * @param  array<int, int>  $orderedIds
     */
    public function reorderImages(BoatModel $boat, array $orderedIds, ?int $primaryImageId = null): BoatModel
    {
        $existingIds = $boat->images()->pluck('id')->all();
        $validOrdered = array_values(array_filter($orderedIds, fn (int $id) => in_array($id, $existingIds, true)));

        if ($validOrdered === []) {
            throw ValidationException::withMessages([
                'image_ids' => ['No valid boat model image IDs were supplied.'],
            ]);
        }

        DB::transaction(function () use ($boat, $validOrdered, $existingIds, $primaryImageId) {
            $order = 1;
            foreach ($validOrdered as $id) {
                $boat->images()->where('id', $id)->update(['sort_order' => $order++]);
            }

            foreach ($existingIds as $remainingId) {
                if (! in_array($remainingId, $validOrdered, true)) {
                    $boat->images()->where('id', $remainingId)->update(['sort_order' => $order++]);
                }
            }

            if ($primaryImageId !== null && in_array($primaryImageId, $existingIds, true)) {
                $boat->images()->update(['is_primary' => false]);
                $boat->images()->where('id', $primaryImageId)->update(['is_primary' => true]);
            }
        });

        return $boat->fresh(['images']);
    }

    public function deleteImage(BoatModel $boat, BoatModelImage $image): void
    {
        if ((int) $image->boat_model_id !== (int) $boat->id) {
            abort(404);
        }

        $path = $image->image_path;
        $wasPrimary = $image->is_primary;

        DB::transaction(function () use ($boat, $image, $wasPrimary) {
            $image->delete();

            if ($wasPrimary) {
                $next = $boat->images()->orderBy('sort_order')->orderBy('id')->first();
                if ($next !== null) {
                    $next->update(['is_primary' => true]);
                }
            }
        });

        PublicMediaStorage::deleteIfManaged($path);
    }

    public function updateStatus(BoatModel $boat, bool $isActive): BoatModel
    {
        $boat->update([
            'is_active' => $isActive,
            'is_published' => $isActive ? $boat->is_published : false,
        ]);

        return $boat->fresh(['category', 'images', 'activeAsset'])->loadCount(['assets', 'images', 'customizationRequests']);
    }

    public function updatePublish(BoatModel $boat, bool $isPublished): BoatModel
    {
        if ($isPublished) {
            $this->publishingValidator->ensurePublishable($boat);
        }

        $boat->update(['is_published' => $isPublished]);

        return $boat->fresh(['category', 'images', 'activeAsset'])->loadCount(['assets', 'images', 'customizationRequests']);
    }

    public function delete(BoatModel $boat): void
    {
        $requestsCount = $boat->customizationRequests()->count();
        $draftsCount = $boat->customizationDrafts()->count();
        $quotationsCount = $boat->quotations()->count();
        $ordersCount = $boat->orders()->count();

        if ($requestsCount > 0 || $draftsCount > 0 || $quotationsCount > 0 || $ordersCount > 0) {
            throw ValidationException::withMessages([
                'boat_model' => [
                    "Cannot permanently delete \"{$boat->name}\" because it is referenced by historical requests, drafts, quotations, or orders. Deactivate or unpublish it instead.",
                ],
            ]);
        }

        $managedPaths = [$boat->thumbnail_path];
        foreach ($boat->images()->get() as $img) {
            $managedPaths[] = $img->image_path;
        }
        foreach ($boat->assets()->get() as $asset) {
            $managedPaths[] = $asset->glb_path;
        }

        DB::transaction(function () use ($boat) {
            $boat->delete();
        });

        foreach ($managedPaths as $path) {
            PublicMediaStorage::deleteIfManaged($path);
        }
    }

    public function generateUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'boat-model';
        }

        $candidate = $base;
        $counter = 2;

        while (
            BoatModel::query()
                ->where('slug', $candidate)
                ->when($ignoreId !== null, fn (Builder $q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $candidate = "{$base}-{$counter}";
            $counter++;
        }

        return $candidate;
    }

    private function nullableTrimmed(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim((string) $value);

        return $trimmed !== '' ? $trimmed : null;
    }

    private function nullableFloat(mixed $value): ?float
    {
        if ($value === null || $value === '') {
            return null;
        }

        return round((float) $value, 2);
    }

    /**
     * Normalize technical specifications from either associative map or JSON string.
     *
     * @return array<string, string>|null
     */
    private function normalizeSpecifications(mixed $raw): ?array
    {
        if ($raw === null || $raw === '' || $raw === []) {
            return null;
        }

        if (is_string($raw)) {
            $decoded = json_decode($raw, true);
            if (! is_array($decoded)) {
                return null;
            }
            $raw = $decoded;
        }

        if (! is_array($raw)) {
            return null;
        }

        $clean = [];
        foreach ($raw as $key => $val) {
            if (is_array($val) && isset($val['key'], $val['value'])) {
                $k = trim((string) $val['key']);
                $v = trim((string) $val['value']);
                if ($k !== '' && $v !== '') {
                    $clean[$k] = $v;
                }

                continue;
            }

            $k = trim((string) $key);
            $v = is_scalar($val) ? trim((string) $val) : '';
            if ($k !== '' && $v !== '') {
                $clean[$k] = $v;
            }
        }

        return $clean !== [] ? $clean : null;
    }
}
