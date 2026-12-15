<?php

namespace App\Policies;

use App\Models\BoatCategory;
use App\Models\User;

class BoatCategoryPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, BoatCategory $boatCategory): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, BoatCategory $boatCategory): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, BoatCategory $boatCategory): bool
    {
        return $user->isActiveAdmin();
    }
}
