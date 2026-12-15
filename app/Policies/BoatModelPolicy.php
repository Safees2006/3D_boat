<?php

namespace App\Policies;

use App\Models\BoatModel;
use App\Models\User;

class BoatModelPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, BoatModel $boatModel): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, BoatModel $boatModel): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, BoatModel $boatModel): bool
    {
        return $user->isActiveAdmin();
    }
}
