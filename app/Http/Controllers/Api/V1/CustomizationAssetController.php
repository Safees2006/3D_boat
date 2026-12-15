<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\CustomizationAssetType;
use App\Http\Requests\Customization\StoreCustomizationAssetRequest;
use App\Http\Resources\Api\V1\CustomizationRequestAssetResource;
use App\Services\CustomizationAssetService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\JsonResponse;

class CustomizationAssetController extends ApiController
{
    public function __construct(
        private CustomizationAssetService $assetService,
    ) {}

    /**
     * Securely upload a custom logo or generated 3D preview image to private storage.
     */
    public function store(StoreCustomizationAssetRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = auth('sanctum')->user() ?? $request->user();
        $assetType = CustomizationAssetType::from($validated['asset_type']);
        $existingToken = $request->header('X-Guest-Token');

        $result = $this->assetService->storeUploadedImage(
            $request->file('file'),
            $assetType,
            $user,
            $validated['preview_angle'] ?? null,
            is_string($existingToken) && $existingToken !== '' ? $existingToken : null,
        );

        $asset = $result['asset'];
        $guestToken = $result['guestToken'];

        if ($guestToken !== null) {
            GuestAccessTokenStore::rememberAssetToken($request, $asset->uuid, $guestToken);
        }

        $payload = [
            'asset' => (new CustomizationRequestAssetResource($asset))->resolve($request),
            'preview_url' => $this->assetService->temporarySignedUrl($asset, 60),
        ];

        if ($guestToken !== null && ! $request->hasSession()) {
            $payload['guest_token'] = $guestToken;
        } elseif ($guestToken !== null) {
            // Expose token in header for API clients even when web session is active
            return $this->created($payload, 'Customization asset uploaded.')
                ->header('X-Guest-Token', $guestToken);
        }

        return $this->created($payload, 'Customization asset uploaded.');
    }
}
