<?php

namespace App\Policies;

use App\Models\Quotation;
use App\Models\User;
use App\Support\GuestAccessTokenStore;

class QuotationPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, Quotation $quotation): bool
    {
        return $user->isActiveAdmin() || $this->isCustomerOwner($user, $quotation);
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, Quotation $quotation): bool
    {
        return $user->isActiveAdmin();
    }

    public function send(User $user, Quotation $quotation): bool
    {
        return $user->isActiveAdmin();
    }

    public function revise(User $user, Quotation $quotation): bool
    {
        return $user->isActiveAdmin();
    }

    public function cancel(User $user, Quotation $quotation): bool
    {
        return $user->isActiveAdmin();
    }

    public function convertToOrder(User $user, Quotation $quotation): bool
    {
        return $user->isActiveAdmin();
    }

    public function viewCustomer(?User $user, Quotation $quotation, ?string $guestToken = null): bool
    {
        if ($user !== null) {
            if ($user->isActiveAdmin()) {
                return true;
            }
            if ($this->isCustomerOwner($user, $quotation)) {
                return true;
            }
        }

        return $guestToken !== null && GuestAccessTokenStore::matches($guestToken, $quotation->access_token_hash);
    }

    public function respondCustomer(?User $user, Quotation $quotation, ?string $guestToken = null): bool
    {
        if ($user !== null && $this->isCustomerOwner($user, $quotation)) {
            return true;
        }

        return $guestToken !== null && GuestAccessTokenStore::matches($guestToken, $quotation->access_token_hash);
    }

    private function isCustomerOwner(User $user, Quotation $quotation): bool
    {
        if ($quotation->user_id !== null && (int) $quotation->user_id === (int) $user->id) {
            return true;
        }

        return $quotation->customer !== null
            && $quotation->customer->user_id !== null
            && (int) $quotation->customer->user_id === (int) $user->id;
    }
}
