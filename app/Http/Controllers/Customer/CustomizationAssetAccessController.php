<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\CustomizationRequestAsset;
use App\Policies\CustomizationRequestAssetPolicy;
use App\Services\CustomizationAssetService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomizationAssetAccessController extends Controller
{
    public function __construct(
        private CustomizationAssetService $assetService,
        private CustomizationRequestAssetPolicy $assetPolicy,
    ) {}

    /**
     * Stream a private customization asset to an authorized customer or guest.
     */
    public function show(Request $request, string $uuid): StreamedResponse
    {
        $asset = CustomizationRequestAsset::query()
            ->with(['draft', 'customizationRequest'])
            ->where('uuid', $uuid)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $guestTokens = GuestAccessTokenStore::collectTokens($request);

        abort_unless(
            $this->assetPolicy->view($user, $asset, $guestTokens),
            403,
            'You are not authorized to access this asset.',
        );

        return $this->assetService->streamResponse($asset);
    }

    /**
     * Stream a private customization asset via a temporary cryptographically signed URL.
     */
    public function signed(string $uuid): StreamedResponse
    {
        $asset = CustomizationRequestAsset::query()
            ->where('uuid', $uuid)
            ->firstOrFail();

        return $this->assetService->streamResponse($asset);
    }
}
