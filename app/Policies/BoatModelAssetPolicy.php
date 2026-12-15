<?php

namespace App\Policies;

use App\Models\BoatModelAsset;
use App\Models\User;

class BoatModelAssetPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, BoatModelAsset $asset): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, BoatModelAsset $asset): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, BoatModelAsset $asset): bool
    {
        return $user->isActiveAdmin();
    }
}
