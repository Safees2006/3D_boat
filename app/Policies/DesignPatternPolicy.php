<?php

namespace App\Policies;

use App\Models\DesignPattern;
use App\Models\User;

class DesignPatternPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, DesignPattern $pattern): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, DesignPattern $pattern): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, DesignPattern $pattern): bool
    {
        return $user->isActiveAdmin();
    }
}
