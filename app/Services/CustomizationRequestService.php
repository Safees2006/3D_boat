<?php

namespace App\Services;

use App\Enums\CustomizationAssetType;
use App\Enums\CustomizationRequestStatus;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestActivityLog;
use App\Models\CustomizationRequestAsset;
use App\Models\CustomizationRequestStatusHistory;
use App\Models\User;
use App\Notifications\NewCustomizationRequestNotification;
use App\Policies\CustomizationRequestAssetPolicy;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class CustomizationRequestService
{
    public function __construct(
        private BoatCustomizationService $customizationService,
        private CustomizationAssetService $assetService,
        private RequestReferenceGenerator $referenceGenerator,
        private CustomizationRequestAssetPolicy $assetPolicy,
    ) {}

    /**
     * Submit an immutable customization request inside an atomic database transaction.
     *
     * @param  array<string, mixed>  $customerInput
     * @param  array<string, mixed>  $configuration
     * @param  list<string>  $previewAssetUuids
     * @param  array<string, UploadedFile>  $uploadedPreviewFiles
     * @param  list<string>  $guestTokens
     * @return array{request: CustomizationRequest, guestToken: ?string, deduplicated: bool}
     */
    public function submit(
        BoatModel $boatModel,
        array $customerInput,
        array $configuration,
        ?User $user = null,
        ?string $idempotencyKey = null,
        ?BoatCustomizationDraft $sourceDraft = null,
        array $previewAssetUuids = [],
        array $uploadedPreviewFiles = [],
        array $guestTokens = [],
    ): array {
        // Idempotency guard: return existing matching request if already submitted
        if ($idempotencyKey !== null && trim($idempotencyKey) !== '') {
            $existing = CustomizationRequest::query()
                ->with(['customer', 'boatModel.category', 'boatModelAsset', 'assets', 'statusHistories'])
                ->where('idempotency_key', trim($idempotencyKey))
                ->first();

            if ($existing !== null) {
                $isAuthorized = ($user !== null && $existing->user_id === $user->id)
                    || collect($guestTokens)->contains(fn (string $t) => GuestAccessTokenStore::matches($t, $existing->access_token_hash));

                if (! $isAuthorized) {
                    throw ValidationException::withMessages([
                        'idempotency_key' => ['Duplicate submission key conflicts with another request.'],
                    ]);
                }

                return [
                    'request' => $existing,
                    'guestToken' => null,
                    'deduplicated' => true,
                ];
            }
        }

        $asset = $this->resolveAsset($boatModel, $configuration['modelVersion'] ?? null);

        ['normalized' => $normalizedConfig, 'logoAsset' => $logoAsset] =
            $this->customizationService->validateAndNormalize(
                $boatModel,
                $asset,
                $configuration,
                $user,
                $guestTokens,
            );

        $existingPreviewAssets = $this->resolvePreviewAssets($previewAssetUuids, $user, $guestTokens);

        $newlyStoredAssets = [];
        $storedFilesForCleanup = [];

        $plainGuestToken = null;
        $tokenHash = null;
        if ($user === null) {
            $generated = GuestAccessTokenStore::generate();
            $plainGuestToken = $generated['plain'];
            $tokenHash = $generated['hash'];
        }

        try {
            foreach ($uploadedPreviewFiles as $angle => $file) {
                $stored = $this->assetService->storeUploadedImage(
                    $file,
                    CustomizationAssetType::PreviewImage,
                    $user,
                    is_string($angle) ? $angle : 'perspective',
                    $plainGuestToken,
                );
                $newlyStoredAssets[] = $stored['asset'];
                $storedFilesForCleanup[] = [
                    'disk' => $stored['asset']->storage_disk,
                    'path' => $stored['asset']->storage_path,
                ];
            }

            $customizationRequest = DB::transaction(function () use (
                $boatModel,
                $asset,
                $customerInput,
                $normalizedConfig,
                $user,
                $idempotencyKey,
                $sourceDraft,
                $tokenHash,
                $logoAsset,
                $existingPreviewAssets,
                $newlyStoredAssets,
            ): CustomizationRequest {
                $customer = $this->resolveCustomerRecord($customerInput, $user);
                $referenceNumber = $this->referenceGenerator->next();
                $now = now();

                $customerSnapshot = [
                    'full_name' => trim((string) $customerInput['full_name']),
                    'phone_number' => trim((string) $customerInput['phone_number']),
                    'email' => isset($customerInput['email']) && trim((string) $customerInput['email']) !== ''
                        ? trim((string) $customerInput['email'])
                        : null,
                    'address' => isset($customerInput['address']) && trim((string) $customerInput['address']) !== ''
                        ? trim((string) $customerInput['address'])
                        : null,
                ];

                $boatSnapshot = [
                    'id' => $boatModel->id,
                    'name' => $boatModel->name,
                    'slug' => $boatModel->slug,
                    'model_number' => $boatModel->model_number,
                    'category' => $boatModel->category?->name,
                    'dimensions' => [
                        'length' => $boatModel->length,
                        'width' => $boatModel->width,
                        'height' => $boatModel->height,
                        'unit' => $boatModel->measurement_unit,
                    ],
                    'material' => $boatModel->material,
                    'asset_version' => $asset->asset_version,
                ];

                $requestRecord = CustomizationRequest::create([
                    'reference_number' => $referenceNumber,
                    'idempotency_key' => $idempotencyKey !== null && trim($idempotencyKey) !== ''
                        ? trim($idempotencyKey)
                        : null,
                    'user_id' => $user?->id,
                    'customer_id' => $customer->id,
                    'boat_model_id' => $boatModel->id,
                    'boat_model_asset_id' => $asset->id,
                    'source_draft_id' => $sourceDraft?->id,
                    'model_version' => $asset->asset_version,
                    'schema_version' => 2,
                    'configuration' => $normalizedConfig,
                    'customer_snapshot' => $customerSnapshot,
                    'boat_snapshot' => $boatSnapshot,
                    'additional_requirements' => isset($customerInput['additional_requirements']) && trim((string) $customerInput['additional_requirements']) !== ''
                        ? trim((string) $customerInput['additional_requirements'])
                        : null,
                    'status' => CustomizationRequestStatus::Submitted,
                    'confirmed_at' => $now,
                    'submitted_at' => $now,
                    'access_token_hash' => $tokenHash,
                ]);

                // Permanently bind custom logo and generated preview images (clear temporary expiration)
                $assetsToAttach = array_filter([
                    $logoAsset,
                    ...$existingPreviewAssets,
                    ...$newlyStoredAssets,
                ]);

                foreach ($assetsToAttach as $assetModel) {
                    $assetModel->update([
                        'customization_request_id' => $requestRecord->id,
                        'expires_at' => null,
                    ]);
                }

                CustomizationRequestStatusHistory::create([
                    'customization_request_id' => $requestRecord->id,
                    'previous_status' => null,
                    'new_status' => CustomizationRequestStatus::Submitted,
                    'changed_by_user_id' => $user?->id,
                    'remarks' => 'Customization request submitted by customer.',
                    'created_at' => $now,
                ]);

                CustomizationRequestActivityLog::create([
                    'customization_request_id' => $requestRecord->id,
                    'actor_user_id' => $user?->id,
                    'event_type' => 'request_submitted',
                    'description' => "Customization request {$referenceNumber} submitted by {$customerSnapshot['full_name']}.",
                    'metadata' => [
                        'reference_number' => $referenceNumber,
                        'boat_model_id' => $boatModel->id,
                        'model_version' => $asset->asset_version,
                    ],
                    'created_at' => $now,
                ]);

                return $requestRecord;
            });
        } catch (\Throwable $e) {
            $this->assetService->deleteStoredFiles($storedFilesForCleanup);
            throw $e;
        }

        $customizationRequest->load(['customer', 'boatModel.category', 'boatModelAsset', 'assets', 'statusHistories']);

        $adminRecipients = User::query()
            ->activeAdmins()
            ->get();

        if ($adminRecipients->isNotEmpty()) {
            Notification::send($adminRecipients, new NewCustomizationRequestNotification($customizationRequest));
        }

        return [
            'request' => $customizationRequest,
            'guestToken' => $plainGuestToken,
            'deduplicated' => false,
        ];
    }

    /**
     * Associate authenticated user's customer record or create a new guest
     * customer record without auto-registering or merging unverified accounts.
     *
     * @param  array<string, mixed>  $customerInput
     */
    private function resolveCustomerRecord(array $customerInput, ?User $user): Customer
    {
        $payload = [
            'full_name' => trim((string) $customerInput['full_name']),
            'phone_number' => trim((string) $customerInput['phone_number']),
            'email' => isset($customerInput['email']) && trim((string) $customerInput['email']) !== ''
                ? trim((string) $customerInput['email'])
                : null,
            'address' => isset($customerInput['address']) && trim((string) $customerInput['address']) !== ''
                ? trim((string) $customerInput['address'])
                : null,
        ];

        if ($user !== null) {
            $existing = Customer::query()->where('user_id', $user->id)->first();
            if ($existing !== null) {
                $existing->update($payload);

                return $existing;
            }

            return Customer::create([
                'user_id' => $user->id,
                ...$payload,
            ]);
        }

        return Customer::create([
            'user_id' => null,
            ...$payload,
        ]);
    }

    private function resolveAsset(BoatModel $boatModel, mixed $requestedVersion): BoatModelAsset
    {
        if (is_string($requestedVersion) && $requestedVersion !== '') {
            $matching = $boatModel->assets()
                ->where('asset_version', $requestedVersion)
                ->first();
            if ($matching !== null) {
                return $matching;
            }
        }

        $active = $boatModel->activeAsset()->first();
        if ($active === null) {
            throw ValidationException::withMessages([
                'boat_model_slug' => ['This boat model does not have an active 3D asset available for submission.'],
            ]);
        }

        return $active;
    }

    /**
     * @param  list<string>  $uuids
     * @param  list<string>  $guestTokens
     * @return list<CustomizationRequestAsset>
     */
    private function resolvePreviewAssets(array $uuids, ?User $user, array $guestTokens): array
    {
        if ($uuids === []) {
            return [];
        }

        $assets = CustomizationRequestAsset::query()
            ->with(['draft', 'customizationRequest'])
            ->whereIn('uuid', $uuids)
            ->where('asset_type', CustomizationAssetType::PreviewImage)
            ->get();

        if ($assets->count() !== count(array_unique($uuids))) {
            throw ValidationException::withMessages([
                'preview_asset_ids' => ['One or more referenced 3D preview images do not exist.'],
            ]);
        }

        foreach ($assets as $asset) {
            if (! $this->assetPolicy->view($user, $asset, $guestTokens)) {
                throw ValidationException::withMessages([
                    'preview_asset_ids' => ['You do not have permission to attach one or more referenced preview images.'],
                ]);
            }
        }

        return $assets->all();
    }
}
