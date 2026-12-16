<?php

namespace App\Policies;

use App\Models\Order;
use App\Models\User;
use App\Support\GuestAccessTokenStore;

class OrderPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, Order $order): bool
    {
        return $user->isActiveAdmin() || $this->isCustomerOwner($user, $order);
    }

    public function updateStatus(User $user, Order $order): bool
    {
        return $user->isActiveAdmin();
    }

    public function addNote(User $user, Order $order): bool
    {
        return $user->isActiveAdmin();
    }

    public function viewCustomer(?User $user, Order $order, ?string $guestToken = null): bool
    {
        if ($user !== null) {
            if ($user->isActiveAdmin()) {
                return true;
            }
            if ($this->isCustomerOwner($user, $order)) {
                return true;
            }
        }

        return $guestToken !== null && GuestAccessTokenStore::matches($guestToken, $order->access_token_hash);
    }

    private function isCustomerOwner(User $user, Order $order): bool
    {
        if ($order->user_id !== null && (int) $order->user_id === (int) $user->id) {
            return true;
        }

        return $order->customer !== null
            && $order->customer->user_id !== null
            && (int) $order->customer->user_id === (int) $user->id;
    }
}
