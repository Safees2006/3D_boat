<?php

namespace App\Policies;

use App\Models\BoatDefaultConfiguration;
use App\Models\User;

class BoatDefaultConfigurationPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, BoatDefaultConfiguration $config): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, BoatDefaultConfiguration $config): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, BoatDefaultConfiguration $config): bool
    {
        return $user->isActiveAdmin();
    }
}
