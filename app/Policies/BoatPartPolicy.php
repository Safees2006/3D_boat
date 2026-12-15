<?php

namespace App\Policies;

use App\Models\BoatPart;
use App\Models\User;

class BoatPartPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, BoatPart $part): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, BoatPart $part): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, BoatPart $part): bool
    {
        return $user->isActiveAdmin();
    }
}
