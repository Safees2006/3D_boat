<?php

namespace App\Policies;

use App\Models\BoatCustomizationDraft;
use App\Models\User;
use App\Support\GuestAccessTokenStore;

class BoatCustomizationDraftPolicy
{
    public function view(?User $user, BoatCustomizationDraft $draft, ?string $guestToken = null): bool
    {
        return $this->ownsDraft($user, $draft, $guestToken);
    }

    public function update(?User $user, BoatCustomizationDraft $draft, ?string $guestToken = null): bool
    {
        return $this->ownsDraft($user, $draft, $guestToken);
    }

    public function delete(?User $user, BoatCustomizationDraft $draft, ?string $guestToken = null): bool
    {
        return $this->ownsDraft($user, $draft, $guestToken);
    }

    private function ownsDraft(?User $user, BoatCustomizationDraft $draft, ?string $guestToken): bool
    {
        if ($user !== null && $user->isActiveAdmin()) {
            return true;
        }

        if ($user !== null && $draft->user_id !== null && $user->id === $draft->user_id) {
            return true;
        }

        return GuestAccessTokenStore::matches($guestToken, $draft->access_token_hash);
    }
}
