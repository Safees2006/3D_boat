<?php

namespace App\Policies;

use App\Models\BoatPricingRule;
use App\Models\User;

class BoatPricingRulePolicy
{
    public function viewAny(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function view(User $user, BoatPricingRule $boatPricingRule): bool
    {
        return $user->isActiveAdmin();
    }

    public function create(User $user): bool
    {
        return $user->isActiveAdmin();
    }

    public function update(User $user, BoatPricingRule $boatPricingRule): bool
    {
        return $user->isActiveAdmin();
    }

    public function delete(User $user, BoatPricingRule $boatPricingRule): bool
    {
        return $user->isActiveAdmin();
    }
}
