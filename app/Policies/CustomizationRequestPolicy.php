<?php

namespace App\Policies;

use App\Models\CustomizationRequest;
use App\Models\User;
use App\Support\GuestAccessTokenStore;

class CustomizationRequestPolicy
{
    public function view(?User $user, CustomizationRequest $customizationRequest, ?string $guestToken = null): bool
    {
        if ($user !== null && $customizationRequest->user_id !== null && $user->id === $customizationRequest->user_id) {
            return true;
        }

        return GuestAccessTokenStore::matches($guestToken, $customizationRequest->access_token_hash);
    }
}
