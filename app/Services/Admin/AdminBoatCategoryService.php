<?php

namespace App\Services\Admin;

use App\Models\BoatCategory;
use App\Support\PublicMediaStorage;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminBoatCategoryService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = (string) ($filters['status'] ?? '');
        $sortBy = (string) ($filters['sort_by'] ?? 'sort_order');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'asc')) === 'desc' ? 'desc' : 'asc';

        $allowedSorts = ['id', 'name', 'sort_order', 'boat_models_count', 'created_at'];
        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'sort_order';
        }

        return BoatCategory::query()
            ->withCount('boatModels')
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('name', 'like', $like)
                        ->orWhere('slug', 'like', $like)
                        ->orWhere('description', 'like', $like);
                });
            })
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $q) => $q->where('is_active', false))
            ->orderBy($sortBy, $sortDir)
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, ?UploadedFile $image = null): BoatCategory
    {
        $storedImagePath = $image
            ? PublicMediaStorage::storeImage($image, 'boat-categories', 'image')
            : null;

        try {
            return DB::transaction(function () use ($data, $storedImagePath) {
                $name = trim((string) $data['name']);

                return BoatCategory::query()->create([
                    'name' => $name,
                    'slug' => $this->generateUniqueSlug($name),
                    'description' => isset($data['description']) && trim((string) $data['description']) !== ''
                        ? trim((string) $data['description'])
                        : null,
                    'image_path' => $storedImagePath,
                    'sort_order' => (int) ($data['sort_order'] ?? 0),
                    'is_active' => (bool) ($data['is_active'] ?? true),
                ]);
            });
        } catch (\Throwable $e) {
            PublicMediaStorage::deleteIfManaged($storedImagePath);
            throw $e;
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(
        BoatCategory $category,
        array $data,
        ?UploadedFile $image = null,
        bool $removeImage = false,
    ): BoatCategory {
        $oldImagePath = $category->image_path;
        $newImagePath = $image
            ? PublicMediaStorage::storeImage($image, 'boat-categories', 'image')
            : null;

        try {
            $updated = DB::transaction(function () use ($category, $data, $newImagePath, $removeImage) {
                $name = trim((string) $data['name']);
                $imagePath = $category->image_path;

                if ($newImagePath !== null) {
                    $imagePath = $newImagePath;
                } elseif ($removeImage) {
                    $imagePath = null;
                }

                $category->update([
                    'name' => $name,
                    'slug' => $this->generateUniqueSlug($name, $category->id),
                    'description' => isset($data['description']) && trim((string) $data['description']) !== ''
                        ? trim((string) $data['description'])
                        : null,
                    'image_path' => $imagePath,
                    'sort_order' => (int) ($data['sort_order'] ?? $category->sort_order),
                    'is_active' => array_key_exists('is_active', $data)
                        ? (bool) $data['is_active']
                        : $category->is_active,
                ]);

                return $category->fresh(['boatModels'])->loadCount('boatModels');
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

    public function updateStatus(BoatCategory $category, bool $isActive): BoatCategory
    {
        $category->update(['is_active' => $isActive]);

        return $category->fresh()->loadCount('boatModels');
    }

    public function delete(BoatCategory $category): void
    {
        $linkedModelsCount = $category->boatModels()->count();

        if ($linkedModelsCount > 0) {
            throw ValidationException::withMessages([
                'category' => [
                    "Cannot delete category \"{$category->name}\" because {$linkedModelsCount} boat model(s) still reference it. Deactivate it or reassign those models first.",
                ],
            ]);
        }

        $oldImagePath = $category->image_path;

        DB::transaction(function () use ($category) {
            $category->delete();
        });

        PublicMediaStorage::deleteIfManaged($oldImagePath);
    }

    public function generateUniqueSlug(string $name, ?int $ignoreId = null): string
    {
        $base = Str::slug($name);
        if ($base === '') {
            $base = 'boat-category';
        }

        $candidate = $base;
        $counter = 2;

        while (
            BoatCategory::query()
                ->where('slug', $candidate)
                ->when($ignoreId !== null, fn (Builder $q) => $q->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $candidate = "{$base}-{$counter}";
            $counter++;
        }

        return $candidate;
    }
}
