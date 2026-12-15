<?php

namespace App\Policies;

use App\Models\CustomizationRequestAsset;
use App\Models\User;
use App\Support\GuestAccessTokenStore;

class CustomizationRequestAssetPolicy
{
    /**
     * Determine whether the caller can view or attach the private customization asset.
     *
     * @param  list<string>  $guestTokens
     */
    public function view(?User $user, CustomizationRequestAsset $asset, array $guestTokens = []): bool
    {
        if ($user !== null && $asset->customization_request_id !== null && $user->isActiveAdmin()) {
            return true;
        }

        if ($user !== null && $asset->user_id !== null && $user->id === $asset->user_id) {
            return true;
        }

        if ($user !== null && $asset->customizationRequest !== null && $asset->customizationRequest->user_id === $user->id) {
            return true;
        }

        if ($user !== null && $asset->draft !== null && $asset->draft->user_id === $user->id) {
            return true;
        }

        foreach ($guestTokens as $token) {
            if (GuestAccessTokenStore::matches($token, $asset->access_token_hash)) {
                return true;
            }
            if ($asset->draft !== null && GuestAccessTokenStore::matches($token, $asset->draft->access_token_hash)) {
                return true;
            }
            if ($asset->customizationRequest !== null && GuestAccessTokenStore::matches($token, $asset->customizationRequest->access_token_hash)) {
                return true;
            }
        }

        return false;
    }
}
