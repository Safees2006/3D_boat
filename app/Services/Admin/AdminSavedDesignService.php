<?php

namespace App\Services\Admin;

use App\Enums\CustomizationAssetType;
use App\Enums\SavedDesignStatus;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequestAsset;
use App\Models\User;
use App\Services\BoatConfiguratorOptionsService;
use App\Services\BoatCustomizationService;
use App\Services\RequestReferenceGenerator;
use App\Support\BoatPresenter;
use App\Support\PublicAssetUrl;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminSavedDesignService
{
    public function __construct(
        private BoatCustomizationService $customizationService,
        private BoatConfiguratorOptionsService $optionsService,
        private RequestReferenceGenerator $referenceGenerator,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = isset($filters['status']) && $filters['status'] !== '' ? (string) $filters['status'] : null;
        $customerId = isset($filters['customer_id']) && $filters['customer_id'] !== '' ? (int) $filters['customer_id'] : null;
        $boatModelId = isset($filters['boat_model_id']) && $filters['boat_model_id'] !== '' ? (int) $filters['boat_model_id'] : null;
        $sortBy = (string) ($filters['sort_by'] ?? 'updated_at');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = ['reference_number', 'title', 'status', 'created_at', 'updated_at'];
        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'updated_at';
        }

        return BoatCustomizationDraft::query()
            ->with([
                'customer:id,full_name,phone_number',
                'boatModel:id,name,slug,model_number,thumbnail_path',
                'boatModelAsset:id,asset_version',
                'previewImages',
                'creator:id,name',
            ])
            ->withCount('orders')
            ->where(function (Builder $q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->when($status !== null, function (Builder $q) use ($status) {
                $q->where('status', $status);
            }, function (Builder $q) {
                $q->where('status', '!=', SavedDesignStatus::Archived->value);
            })
            ->when($customerId !== null, fn (Builder $q) => $q->where('customer_id', $customerId))
            ->when($boatModelId !== null, fn (Builder $q) => $q->where('boat_model_id', $boatModelId))
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('reference_number', 'like', $like)
                        ->orWhere('title', 'like', $like)
                        ->orWhere('notes', 'like', $like)
                        ->orWhere('configuration', 'like', $like)
                        ->orWhereHas('customer', function (Builder $cq) use ($like) {
                            $cq->where('full_name', 'like', $like)->orWhere('phone_number', 'like', $like);
                        })
                        ->orWhereHas('boatModel', function (Builder $bq) use ($like) {
                            $bq->where('name', 'like', $like)->orWhere('model_number', 'like', $like);
                        });
                });
            })
            ->orderBy($sortBy, $sortDir)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Create or update a permanent Boat Yard Saved Design (`DES-YYYY-000001`).
     * Updating a saved design never modifies duplicated designs or historical orders.
     *
     * @param  array<string, mixed>  $data
     */
    public function save(
        User $actor,
        BoatModel $boatModel,
        array $data,
        ?BoatCustomizationDraft $existing = null,
    ): BoatCustomizationDraft {
        $configuration = is_array($data['configuration'] ?? null) ? $data['configuration'] : [];
        $asset = $this->resolveAsset(
            $boatModel,
            $configuration['modelVersion'] ?? $existing?->model_version,
        );

        ['normalized' => $normalized, 'logoAsset' => $logoAsset] =
            $this->customizationService->validateAndNormalize(
                $boatModel,
                $asset,
                $configuration,
                $actor,
                [],
            );

        $customerId = isset($data['customer_id']) && $data['customer_id'] !== '' ? (int) $data['customer_id'] : null;
        if ($customerId !== null && ! Customer::query()->whereKey($customerId)->exists()) {
            throw ValidationException::withMessages([
                'customer_id' => ['Selected customer record was not found.'],
            ]);
        }

        $requestedStatus = (string) ($data['status'] ?? ($existing?->status->value ?? SavedDesignStatus::Approved->value));
        $status = SavedDesignStatus::tryFrom($requestedStatus) ?? SavedDesignStatus::Approved;

        $title = isset($data['title']) && trim((string) $data['title']) !== ''
            ? trim((string) $data['title'])
            : (($normalized['boatName']['text'] ?? '') !== ''
                ? trim((string) $normalized['boatName']['text']).' — '.$boatModel->name
                : $boatModel->name.' Design');

        $notes = isset($data['notes']) && trim((string) $data['notes']) !== ''
            ? trim((string) $data['notes'])
            : null;

        $previewsInput = is_array($data['previews'] ?? null) ? $data['previews'] : [];

        $saved = DB::transaction(function () use (
            $actor,
            $boatModel,
            $asset,
            $existing,
            $customerId,
            $title,
            $status,
            $notes,
            $normalized,
            $logoAsset,
            $previewsInput,
        ): BoatCustomizationDraft {
            if ($existing === null) {
                $reference = $this->referenceGenerator->next(
                    null,
                    (string) config('boatcraft.saved_design_prefix', 'DES'),
                );

                $design = BoatCustomizationDraft::query()->create([
                    'reference_number' => $reference,
                    'user_id' => $actor->id,
                    'customer_id' => $customerId,
                    'boat_model_id' => $boatModel->id,
                    'boat_model_asset_id' => $asset->id,
                    'title' => $title,
                    'configuration' => $normalized,
                    'schema_version' => 2,
                    'model_version' => $asset->asset_version,
                    'status' => $status,
                    'notes' => $notes,
                    'created_by' => $actor->id,
                    'updated_by' => $actor->id,
                    'expires_at' => null,
                    'archived_at' => $status === SavedDesignStatus::Archived ? now() : null,
                ]);
            } else {
                $reference = $existing->reference_number ?: $this->referenceGenerator->next(
                    null,
                    (string) config('boatcraft.saved_design_prefix', 'DES'),
                );

                $existing->update([
                    'reference_number' => $reference,
                    'customer_id' => $customerId,
                    'boat_model_id' => $boatModel->id,
                    'boat_model_asset_id' => $asset->id,
                    'title' => $title,
                    'configuration' => $normalized,
                    'schema_version' => 2,
                    'model_version' => $asset->asset_version,
                    'status' => $status,
                    'notes' => $notes,
                    'updated_by' => $actor->id,
                    'expires_at' => null,
                    'archived_at' => $status === SavedDesignStatus::Archived ? ($existing->archived_at ?? now()) : null,
                ]);

                $design = $existing->fresh();
            }

            if ($logoAsset !== null) {
                $updates = ['expires_at' => null];
                if (! $logoAsset->is_library_logo && $logoAsset->draft_id === null) {
                    $updates['draft_id'] = $design->id;
                }
                $logoAsset->update($updates);
            }

            if ($previewsInput !== []) {
                $this->storePreviewImages($design, $previewsInput, $actor);
            }

            return $design;
        });

        return $saved->fresh([
            'customer',
            'boatModel.category',
            'boatModelAsset',
            'previewImages',
            'creator:id,name',
            'updater:id,name',
        ]);
    }

    public function duplicate(BoatCustomizationDraft $source, User $actor): BoatCustomizationDraft
    {
        $source->loadMissing(['boatModel', 'boatModelAsset', 'previewImages']);

        $reference = $this->referenceGenerator->next(
            null,
            (string) config('boatcraft.saved_design_prefix', 'DES'),
        );

        $copy = DB::transaction(function () use ($source, $actor, $reference): BoatCustomizationDraft {
            $clone = BoatCustomizationDraft::query()->create([
                'reference_number' => $reference,
                'user_id' => $actor->id,
                'customer_id' => $source->customer_id,
                'boat_model_id' => $source->boat_model_id,
                'boat_model_asset_id' => $source->boat_model_asset_id,
                'title' => ($source->title ?: 'Boat Design').' (Copy)',
                'configuration' => $source->configuration,
                'schema_version' => $source->schema_version,
                'model_version' => $source->model_version,
                'status' => SavedDesignStatus::Draft,
                'notes' => $source->notes,
                'created_by' => $actor->id,
                'updated_by' => $actor->id,
                'expires_at' => null,
            ]);

            $disk = (string) config('boatcraft.asset_storage_disk', 'local');
            foreach ($source->previewImages as $preview) {
                if ($preview->storage_path === '' || ! Storage::disk($preview->storage_disk ?: $disk)->exists($preview->storage_path)) {
                    continue;
                }

                $ext = pathinfo($preview->storage_path, PATHINFO_EXTENSION) ?: 'jpg';
                $uuid = (string) Str::uuid();
                $newPath = "customizations/designs/{$clone->reference_number}/previews/{$uuid}.{$ext}";
                $bytes = Storage::disk($preview->storage_disk ?: $disk)->get($preview->storage_path);
                if ($bytes === null || $bytes === '') {
                    continue;
                }

                Storage::disk($disk)->put($newPath, $bytes);
                CustomizationRequestAsset::query()->create([
                    'uuid' => $uuid,
                    'user_id' => $actor->id,
                    'uploaded_by' => $actor->id,
                    'draft_id' => $clone->id,
                    'asset_type' => CustomizationAssetType::PreviewImage->value,
                    'storage_disk' => $disk,
                    'storage_path' => $newPath,
                    'mime_type' => $preview->mime_type,
                    'file_size' => strlen($bytes),
                    'width' => $preview->width,
                    'height' => $preview->height,
                    'preview_angle' => $preview->preview_angle,
                    'expires_at' => null,
                ]);
            }

            return $clone;
        });

        return $copy->fresh(['customer', 'boatModel', 'boatModelAsset', 'previewImages', 'creator:id,name']);
    }

    public function archive(BoatCustomizationDraft $design, User $actor): BoatCustomizationDraft
    {
        $design->update([
            'status' => SavedDesignStatus::Archived,
            'archived_at' => now(),
            'updated_by' => $actor->id,
        ]);

        return $design->fresh();
    }

    public function restoreFromArchive(BoatCustomizationDraft $design, User $actor): BoatCustomizationDraft
    {
        $hasOrders = $design->orders()->exists();
        $design->update([
            'status' => $hasOrders ? SavedDesignStatus::Ordered : SavedDesignStatus::Approved,
            'archived_at' => null,
            'updated_by' => $actor->id,
        ]);

        return $design->fresh();
    }

    /**
     * Restore exact historical boat asset & configuration into the Admin Customization Studio.
     *
     * @return array<string, mixed>
     */
    public function buildStudioPayload(BoatCustomizationDraft $design): array
    {
        $design->loadMissing([
            'customer',
            'boatModel.category',
            'boatModel.activeAsset',
            'boatModelAsset',
            'previewImages',
        ]);

        $boatModel = $design->boatModel;
        $savedAsset = $design->boatModelAsset;

        if ($boatModel === null || $savedAsset === null || trim((string) $savedAsset->glb_path) === '') {
            $unavailableBoat = null;
            if ($boatModel !== null) {
                $unavailableBoat = BoatPresenter::configuratorModel($boatModel, $savedAsset);
                $unavailableBoat['assetAvailable'] = false;
                $unavailableBoat['modelUrl'] = null;
            }

            return [
                'compatible' => false,
                'error' => 'The 3D GLB asset version associated with this saved design is unavailable or no longer present on disk.',
                'boatModel' => $unavailableBoat,
                'design' => null,
            ];
        }

        $logoAssetId = $design->configuration['customLogo']['assetId'] ?? null;
        $logoPreviewUrl = null;
        if (is_string($logoAssetId) && $logoAssetId !== '') {
            $logoAsset = CustomizationRequestAsset::query()
                ->where('uuid', $logoAssetId)
                ->where('asset_type', CustomizationAssetType::CustomLogo->value)
                ->first();
            if ($logoAsset !== null) {
                $logoPreviewUrl = route('admin.logos.file', ['uuid' => $logoAsset->uuid], false);
            }
        }

        $boatPresenter = BoatPresenter::configuratorModel($boatModel, $savedAsset);
        $boatPresenter['plainConfiguration'] = $this->optionsService->resolvePlainStudioDefaults(
            $boatModel,
            $savedAsset,
            $boatPresenter['parts'] ?? [],
        );

        return [
            'compatible' => true,
            'error' => null,
            'boatModel' => $boatPresenter,
            'design' => [
                'id' => $design->id,
                'referenceNumber' => $design->reference_number ?? sprintf('DES-%06d', $design->id),
                'title' => $design->title,
                'status' => $design->status->value,
                'statusLabel' => $design->status->label(),
                'notes' => $design->notes,
                'customerId' => $design->customer_id,
                'modelVersion' => $design->model_version,
                'schemaVersion' => $design->schema_version,
                'configuration' => $design->configuration,
                'logoPreviewUrl' => $logoPreviewUrl,
                'updatedAt' => $design->updated_at?->toIso8601String(),
            ],
        ];
    }

    /**
     * Build complete detail payload for `/admin/saved-designs/{id}`.
     *
     * @return array<string, mixed>
     */
    public function detailPayload(BoatCustomizationDraft $design): array
    {
        $design->loadMissing([
            'customer',
            'boatModel.category',
            'boatModelAsset',
            'previewImages',
            'creator:id,name,email',
            'updater:id,name,email',
            'orders.customer:id,full_name',
        ]);

        $studioPayload = $this->buildStudioPayload($design);

        $previews = $design->previewImages->map(fn (CustomizationRequestAsset $asset) => [
            'id' => $asset->id,
            'uuid' => $asset->uuid,
            'angle' => $asset->preview_angle ?? 'perspective',
            'mimeType' => $asset->mime_type,
            'url' => route('admin.saved-designs.asset-preview', ['id' => $design->id, 'uuid' => $asset->uuid], false),
        ])->values()->all();

        $thumbnailUrl = $previews[0]['url']
            ?? ($design->preview_image_path ? PublicAssetUrl::web($design->preview_image_path) : PublicAssetUrl::web($design->boatModel?->thumbnail_path));

        return [
            'id' => $design->id,
            'referenceNumber' => $design->reference_number ?? sprintf('DES-%06d', $design->id),
            'title' => $design->title ?: ($design->boatModel?->name.' Design'),
            'status' => $design->status->value,
            'statusLabel' => $design->status->label(),
            'notes' => $design->notes,
            'modelVersion' => $design->model_version,
            'schemaVersion' => $design->schema_version,
            'configuration' => $design->configuration,
            'thumbnailUrl' => $thumbnailUrl,
            'previews' => $previews,
            'logoPreviewUrl' => $studioPayload['design']['logoPreviewUrl'] ?? null,
            'boatModel' => $studioPayload['boatModel'] ?? BoatPresenter::configuratorModel($design->boatModel, $design->boatModelAsset),
            'assetAvailable' => $studioPayload['compatible'],
            'assetError' => $studioPayload['error'],
            'customer' => $design->customer ? [
                'id' => $design->customer->id,
                'fullName' => $design->customer->full_name,
                'phoneNumber' => $design->customer->phone_number,
                'email' => $design->customer->email,
                'address' => $design->customer->address,
            ] : null,
            'createdByName' => $design->creator?->name ?? 'Admin',
            'updatedByName' => $design->updater?->name ?? $design->creator?->name ?? 'Admin',
            'createdAt' => $design->created_at?->toIso8601String(),
            'updatedAt' => $design->updated_at?->toIso8601String(),
            'archivedAt' => $design->archived_at?->toIso8601String(),
            'orders' => $design->orders->map(fn ($order) => [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'status' => $order->status->value,
                'statusLabel' => $order->status->label(),
                'currency' => $order->currency,
                'grandTotal' => (string) $order->grand_total,
                'advancePayment' => (string) ($order->advance_payment ?? '0.00'),
                'remainingBalance' => (string) ($order->remaining_balance ?? $order->grand_total),
                'orderDate' => $order->order_date?->toDateString(),
            ])->values()->all(),
        ];
    }

    /**
     * @param  array<string, string>  $previewsInput
     */
    private function storePreviewImages(BoatCustomizationDraft $design, array $previewsInput, User $actor): void
    {
        $disk = (string) config('boatcraft.asset_storage_disk', 'local');
        $allowedAngles = ['perspective', 'front', 'back', 'left', 'right', 'top'];
        $reference = $design->reference_number ?: sprintf('DES-%06d', $design->id);

        // Clean up previous preview assets for this design before saving updated renders
        foreach ($design->previewImages()->get() as $oldPreview) {
            if ($oldPreview->storage_path !== '' && Storage::disk($oldPreview->storage_disk ?: $disk)->exists($oldPreview->storage_path)) {
                Storage::disk($oldPreview->storage_disk ?: $disk)->delete($oldPreview->storage_path);
            }
            $oldPreview->delete();
        }

        foreach ($allowedAngles as $angle) {
            $rawDataUrl = $previewsInput[$angle] ?? null;
            if (! is_string($rawDataUrl) || $rawDataUrl === '') {
                continue;
            }

            if (! preg_match('/^data:image\/(jpeg|jpg|png);base64,(.+)$/', $rawDataUrl, $matches)) {
                continue;
            }

            $ext = $matches[1] === 'png' ? 'png' : 'jpg';
            $mime = $ext === 'png' ? 'image/png' : 'image/jpeg';
            $binary = base64_decode($matches[2], true);
            if ($binary === false || strlen($binary) < 100) {
                continue;
            }

            $uuid = (string) Str::uuid();
            $path = "customizations/designs/{$reference}/previews/{$uuid}.{$ext}";
            Storage::disk($disk)->put($path, $binary);

            CustomizationRequestAsset::query()->create([
                'uuid' => $uuid,
                'user_id' => $actor->id,
                'uploaded_by' => $actor->id,
                'draft_id' => $design->id,
                'asset_type' => CustomizationAssetType::PreviewImage->value,
                'storage_disk' => $disk,
                'storage_path' => $path,
                'mime_type' => $mime,
                'file_size' => strlen($binary),
                'preview_angle' => $angle,
                'expires_at' => null,
            ]);
        }
    }

    private function resolveAsset(BoatModel $boatModel, mixed $requestedVersion): BoatModelAsset
    {
        $assetQuery = $boatModel->assets();

        if (is_string($requestedVersion) && $requestedVersion !== '') {
            $matching = (clone $assetQuery)
                ->where('asset_version', $requestedVersion)
                ->first();
            if ($matching !== null) {
                return $matching;
            }
        }

        $active = $boatModel->activeAsset()->first();
        if ($active === null) {
            throw ValidationException::withMessages([
                'boat_model_slug' => ['This boat model does not have an active 3D asset available for customization.'],
            ]);
        }

        return $active;
    }
}
