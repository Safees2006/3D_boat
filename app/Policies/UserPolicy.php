<?php

namespace App\Policies;

use App\Models\User;

class UserPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, User $target): bool
    {
        return $user->isActiveAdmin() && $target->isAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, User $target): bool
    {
        return $user->isActiveAdmin() && $target->isAdmin();
    }

    public function updateStatus(User $user, User $target): bool
    {
        return $user->isActiveAdmin() && $target->isAdmin();
    }
}
