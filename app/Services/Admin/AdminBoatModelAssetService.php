<?php

namespace App\Services\Admin;

use App\Models\BoatModelAsset;
use App\Models\User;
use App\Services\GlbInspector;
use App\Support\PublicMediaStorage;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminBoatModelAssetService
{
    public function __construct(
        private GlbInspector $glbInspector,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $boatModelId = isset($filters['boat_model_id']) ? (int) $filters['boat_model_id'] : 0;
        $status = (string) ($filters['status'] ?? '');

        return BoatModelAsset::query()
            ->with([
                'boatModel:id,name,slug,model_number,is_published',
                'uploader:id,name,email',
            ])
            ->withCount(['customizationRequests', 'customizationDrafts'])
            ->when($boatModelId > 0, fn (Builder $q) => $q->where('boat_model_id', $boatModelId))
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'archived', fn (Builder $q) => $q->where('is_active', false))
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('asset_version', 'like', $like)
                        ->orWhere('notes', 'like', $like)
                        ->orWhereHas('boatModel', function (Builder $boatQuery) use ($like) {
                            $boatQuery->where('name', 'like', $like)
                                ->orWhere('model_number', 'like', $like);
                        });
                });
            })
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Validate and store a brand new versioned GLB asset (never overwriting existing versions).
     *
     * @param  array<string, mixed>  $data
     */
    public function upload(User $admin, array $data, UploadedFile $glbFile): BoatModelAsset
    {
        $boatModelId = (int) $data['boat_model_id'];
        $version = trim((string) $data['asset_version']);

        if (
            BoatModelAsset::query()
                ->where('boat_model_id', $boatModelId)
                ->where('asset_version', $version)
                ->exists()
        ) {
            throw ValidationException::withMessages([
                'asset_version' => ["Asset version \"{$version}\" already exists for this boat model. Each GLB upload must use a new version identifier."],
            ]);
        }

        $extension = strtolower($glbFile->getClientOriginalExtension());
        if ($extension !== 'glb') {
            throw ValidationException::withMessages([
                'glb_file' => ['Only binary glTF (.glb) files are permitted.'],
            ]);
        }

        $realPath = $glbFile->getRealPath();
        $bytes = $realPath ? @file_get_contents($realPath) : false;
        if ($bytes === false || $bytes === '') {
            throw ValidationException::withMessages([
                'glb_file' => ['Unable to read uploaded GLB file.'],
            ]);
        }

        $inspection = $this->glbInspector->inspectBytes($bytes, 'glb_file');

        $safeFilename = Str::uuid()->toString().'.glb';
        $relativeDiskPath = "boat-models/assets/{$safeFilename}";
        Storage::disk('public')->put($relativeDiskPath, $bytes);
        $storedPath = "storage/{$relativeDiskPath}";

        $activateNow = (bool) ($data['activate_immediately'] ?? false);

        $orientation = [
            'rotationX' => (float) ($data['rotation_x'] ?? 0),
            'rotationY' => (float) ($data['rotation_y'] ?? 0),
            'rotationZ' => (float) ($data['rotation_z'] ?? 0),
        ];
        $scale = round((float) ($data['scale'] ?? 1.0), 4);

        try {
            return DB::transaction(function () use (
                $admin,
                $boatModelId,
                $version,
                $storedPath,
                $inspection,
                $orientation,
                $scale,
                $activateNow,
                $data,
            ) {
                if ($activateNow) {
                    BoatModelAsset::query()
                        ->where('boat_model_id', $boatModelId)
                        ->update(['is_active' => false]);
                }

                $asset = BoatModelAsset::query()->create([
                    'boat_model_id' => $boatModelId,
                    'uploaded_by' => $admin->id,
                    'asset_version' => $version,
                    'glb_path' => $storedPath,
                    'file_size' => (int) ($inspection['file_size'] ?? 0),
                    'orientation' => $orientation,
                    'scale' => $scale,
                    'inspection_metadata' => $inspection,
                    'customization_schema' => [],
                    'is_active' => $activateNow,
                    'notes' => isset($data['notes']) && trim((string) $data['notes']) !== ''
                        ? trim((string) $data['notes'])
                        : null,
                ]);

                return $asset->load(['boatModel', 'uploader'])->loadCount(['customizationRequests', 'customizationDrafts']);
            });
        } catch (\Throwable $e) {
            PublicMediaStorage::deleteIfManaged($storedPath);
            throw $e;
        }
    }

    /**
     * Populate inspection metadata lazily if inspecting an earlier seeded asset that lacks cached GLB metadata.
     */
    public function ensureInspected(BoatModelAsset $asset): BoatModelAsset
    {
        if (is_array($asset->inspection_metadata) && isset($asset->inspection_metadata['meshes'])) {
            return $asset;
        }

        $bytes = $this->readAssetBytes($asset->glb_path);
        if ($bytes === null) {
            return $asset;
        }

        try {
            $inspection = $this->glbInspector->inspectBytes($bytes);
            $asset->forceFill([
                'inspection_metadata' => $inspection,
                'file_size' => $asset->file_size ?? ($inspection['file_size'] ?? strlen($bytes)),
            ])->save();
        } catch (ValidationException) {
            // Leave unpopulated if prototype asset check fails cleanly
        }

        return $asset->fresh();
    }

    /**
     * Update non-destructive presentation metadata (orientation, scale, notes) on an asset version.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateSettings(BoatModelAsset $asset, array $data): BoatModelAsset
    {
        $existingOrientation = $asset->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0];

        $orientation = [
            'rotationX' => array_key_exists('rotation_x', $data) ? (float) $data['rotation_x'] : (float) ($existingOrientation['rotationX'] ?? 0),
            'rotationY' => array_key_exists('rotation_y', $data) ? (float) $data['rotation_y'] : (float) ($existingOrientation['rotationY'] ?? 0),
            'rotationZ' => array_key_exists('rotation_z', $data) ? (float) $data['rotation_z'] : (float) ($existingOrientation['rotationZ'] ?? 0),
        ];

        $asset->update([
            'orientation' => $orientation,
            'scale' => array_key_exists('scale', $data) ? round((float) $data['scale'], 4) : $asset->scale,
            'notes' => array_key_exists('notes', $data)
                ? (trim((string) ($data['notes'] ?? '')) !== '' ? trim((string) $data['notes']) : null)
                : $asset->notes,
        ]);

        return $asset->fresh(['boatModel', 'uploader'])->loadCount(['customizationRequests', 'customizationDrafts']);
    }

    public function activate(BoatModelAsset $asset): BoatModelAsset
    {
        $bytes = $this->readAssetBytes($asset->glb_path);
        if ($bytes === null) {
            throw ValidationException::withMessages([
                'asset' => ['Cannot activate this 3D asset version because the underlying GLB file could not be located on storage.'],
            ]);
        }

        $inspection = $this->glbInspector->inspectBytes($bytes, 'asset');

        return DB::transaction(function () use ($asset, $inspection) {
            BoatModelAsset::query()
                ->where('boat_model_id', $asset->boat_model_id)
                ->where('id', '!=', $asset->id)
                ->update(['is_active' => false]);

            $asset->update([
                'is_active' => true,
                'inspection_metadata' => $asset->inspection_metadata ?? $inspection,
                'file_size' => $asset->file_size ?? ($inspection['file_size'] ?? null),
            ]);

            return $asset->fresh(['boatModel', 'uploader'])->loadCount(['customizationRequests', 'customizationDrafts']);
        });
    }

    public function delete(BoatModelAsset $asset): void
    {
        $requestsCount = $asset->customizationRequests()->count();
        $draftsCount = $asset->customizationDrafts()->count();
        $quotationsCount = \App\Models\Quotation::query()->where('boat_model_asset_id', $asset->id)->count()
            + \App\Models\QuotationRevision::query()->where('boat_model_asset_id', $asset->id)->count();
        $ordersCount = \App\Models\Order::query()->where('boat_model_asset_id', $asset->id)->count();

        if ($requestsCount > 0 || $draftsCount > 0 || $quotationsCount > 0 || $ordersCount > 0) {
            throw ValidationException::withMessages([
                'asset' => [
                    "Cannot delete 3D asset v{$asset->asset_version} because it is referenced by historical requests, drafts, quotations, or orders. Historical asset versions must be preserved.",
                ],
            ]);
        }

        if ($asset->is_active && $asset->boatModel()->where('is_published', true)->exists()) {
            throw ValidationException::withMessages([
                'asset' => ['Cannot delete the active 3D asset of a published boat model. Switch active versions or unpublish the boat model first.'],
            ]);
        }

        $glbPath = $asset->glb_path;

        DB::transaction(function () use ($asset) {
            $asset->delete();
        });

        PublicMediaStorage::deleteIfManaged($glbPath);
    }

    private function readAssetBytes(?string $glbPath): ?string
    {
        if ($glbPath === null || $glbPath === '') {
            return null;
        }

        $normalized = ltrim($glbPath, '/');
        if (str_starts_with($normalized, 'storage/')) {
            $relative = substr($normalized, strlen('storage/'));
            if (Storage::disk('public')->exists($relative)) {
                return Storage::disk('public')->get($relative);
            }

            return null;
        }

        $publicPath = public_path($normalized);
        if (is_file($publicPath)) {
            $contents = @file_get_contents($publicPath);

            return $contents !== false ? $contents : null;
        }

        return null;
    }
}
