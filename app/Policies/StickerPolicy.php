<?php

namespace App\Policies;

use App\Models\Sticker;
use App\Models\User;

class StickerPolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, Sticker $sticker): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, Sticker $sticker): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, Sticker $sticker): bool
    {
        return $user->isActiveAdmin();
    }
}
