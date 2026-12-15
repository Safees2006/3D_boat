<?php

namespace App\Services;

use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\CustomizationRequestAsset;
use App\Models\User;
use App\Support\BoatPresenter;
use App\Support\GuestAccessTokenStore;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class CustomizationDraftService
{
    public function __construct(
        private BoatCustomizationService $customizationService,
        private CustomizationAssetService $assetService,
    ) {}

    /**
     * Save a new customization draft for an authenticated customer or guest.
     *
     * @param  array<string, mixed>  $configuration
     * @param  list<string>  $guestTokens
     * @return array{draft: BoatCustomizationDraft, guestToken: ?string}
     */
    public function create(
        BoatModel $boatModel,
        array $configuration,
        ?string $title = null,
        ?User $user = null,
        array $guestTokens = [],
    ): array {
        $asset = $this->resolveAsset($boatModel, $configuration['modelVersion'] ?? null);

        ['normalized' => $normalized, 'logoAsset' => $logoAsset] =
            $this->customizationService->validateAndNormalize(
                $boatModel,
                $asset,
                $configuration,
                $user,
                $guestTokens,
            );

        $plainGuestToken = null;
        $tokenHash = null;

        if ($user === null) {
            $generated = GuestAccessTokenStore::generate();
            $plainGuestToken = $generated['plain'];
            $tokenHash = $generated['hash'];
        }

        $expiresAt = now()->addDays((int) config('boatcraft.draft_expiration_days', 30));

        $draft = DB::transaction(function () use ($boatModel, $asset, $title, $user, $normalized, $tokenHash, $expiresAt, $logoAsset): BoatCustomizationDraft {
            $draft = BoatCustomizationDraft::create([
                'user_id' => $user?->id,
                'customer_id' => $user?->customerProfile?->id,
                'boat_model_id' => $boatModel->id,
                'boat_model_asset_id' => $asset->id,
                'title' => $title !== null && trim($title) !== '' ? trim($title) : $boatModel->name.' Draft',
                'configuration' => $normalized,
                'schema_version' => 2,
                'model_version' => $asset->asset_version,
                'access_token_hash' => $tokenHash,
                'expires_at' => $expiresAt,
            ]);

            if ($logoAsset !== null) {
                $logoAsset->update([
                    'draft_id' => $draft->id,
                    'expires_at' => $expiresAt,
                ]);
            }

            return $draft;
        });

        $draft->load(['boatModel.category', 'boatModelAsset', 'assets']);

        return [
            'draft' => $draft,
            'guestToken' => $plainGuestToken,
        ];
    }

    /**
     * Update an existing customization draft in place.
     *
     * @param  array<string, mixed>  $configuration
     * @param  list<string>  $guestTokens
     */
    public function update(
        BoatCustomizationDraft $draft,
        array $configuration,
        ?string $title = null,
        ?User $user = null,
        array $guestTokens = [],
    ): BoatCustomizationDraft {
        $boatModel = $draft->boatModel()->publiclyVisible()->first();
        if ($boatModel === null) {
            throw ValidationException::withMessages([
                'boat_model_slug' => ['The boat model for this draft is no longer available.'],
            ]);
        }

        $asset = $this->resolveAsset($boatModel, $configuration['modelVersion'] ?? $draft->model_version);

        ['normalized' => $normalized, 'logoAsset' => $logoAsset] =
            $this->customizationService->validateAndNormalize(
                $boatModel,
                $asset,
                $configuration,
                $user,
                $guestTokens,
            );

        $expiresAt = now()->addDays((int) config('boatcraft.draft_expiration_days', 30));

        DB::transaction(function () use ($draft, $asset, $title, $normalized, $expiresAt, $logoAsset): void {
            $draft->update([
                'boat_model_asset_id' => $asset->id,
                'title' => $title !== null && trim($title) !== '' ? trim($title) : $draft->title,
                'configuration' => $normalized,
                'schema_version' => 2,
                'model_version' => $asset->asset_version,
                'expires_at' => $expiresAt,
            ]);

            if ($logoAsset !== null) {
                $logoAsset->update([
                    'draft_id' => $draft->id,
                    'expires_at' => $expiresAt,
                ]);
            }
        });

        return $draft->fresh(['boatModel.category', 'boatModelAsset', 'assets']);
    }

    /**
     * Build a restored configurator payload and surface clear compatibility errors
     * if the draft's boat model or 3D asset is no longer available.
     *
     * @return array<string, mixed>
     */
    public function buildRestorePayload(BoatCustomizationDraft $draft): array
    {
        $draft->loadMissing(['boatModel.category', 'boatModel.activeAsset', 'boatModelAsset', 'assets']);

        $boatModel = $draft->boatModel;
        $savedAsset = $draft->boatModelAsset;

        if ($boatModel === null || ! $boatModel->is_active || ! $boatModel->is_published || ($boatModel->category !== null && ! $boatModel->category->is_active)) {
            return [
                'compatible' => false,
                'error' => 'The boat model associated with this saved draft is no longer published.',
                'draft' => null,
            ];
        }

        if ($savedAsset === null || $savedAsset->glb_path === '') {
            return [
                'compatible' => false,
                'error' => 'The 3D asset version referenced by this saved draft is unavailable.',
                'draft' => null,
            ];
        }

        $logoAssetId = $draft->configuration['customLogo']['assetId'] ?? null;
        $logoPreviewUrl = null;
        if (is_string($logoAssetId) && $logoAssetId !== '') {
            $logoAsset = CustomizationRequestAsset::query()
                ->where('uuid', $logoAssetId)
                ->first();
            if ($logoAsset !== null) {
                $logoPreviewUrl = $this->assetService->temporarySignedUrl($logoAsset, 60);
            }
        }

        return [
            'compatible' => true,
            'error' => null,
            'boatModel' => [
                ...BoatPresenter::configuratorModel($boatModel),
                'modelVersion' => $savedAsset->asset_version,
                'modelUrl' => '/'.ltrim($savedAsset->glb_path, '/'),
                'assetAvailable' => true,
            ],
            'draft' => [
                'id' => $draft->id,
                'title' => $draft->title,
                'modelVersion' => $draft->model_version,
                'schemaVersion' => $draft->schema_version,
                'configuration' => $draft->configuration,
                'logoPreviewUrl' => $logoPreviewUrl,
                'updatedAt' => $draft->updated_at?->toIso8601String(),
            ],
        ];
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
