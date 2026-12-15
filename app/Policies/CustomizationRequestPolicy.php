<?php

namespace App\Policies;

use App\Models\CustomizationRequest;
use App\Models\User;
use App\Support\GuestAccessTokenStore;

class CustomizationRequestPolicy
{
    public function view(?User $user, CustomizationRequest $customizationRequest, ?string $guestToken = null): bool
    {
        if ($user !== null && $user->isActiveAdmin()) {
            return true;
        }

        if ($user !== null && $customizationRequest->user_id !== null && $user->id === $customizationRequest->user_id) {
            return true;
        }

        return GuestAccessTokenStore::matches($guestToken, $customizationRequest->access_token_hash);
    }

    public function updateStatus(User $user, CustomizationRequest $customizationRequest): bool
    {
        return $user->isActiveAdmin();
    }

    public function assign(User $user, CustomizationRequest $customizationRequest): bool
    {
        return $user->isActiveAdmin();
    }

    public function addNote(User $user, CustomizationRequest $customizationRequest): bool
    {
        return $user->isActiveAdmin();
    }

    public function export(User $user): bool
    {
        return $user->isActiveAdmin();
    }
}
