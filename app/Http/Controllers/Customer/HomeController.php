<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\BoatModel;
use App\Support\BoatPresenter;
use Inertia\Inertia;
use Inertia\Response;

class HomeController extends Controller
{
    /**
     * Render the public customer-facing home page.
     */
    public function __invoke(): Response
    {
        $featuredBoats = BoatModel::query()
            ->publiclyVisible()
            ->featured()
            ->with(['category', 'activeAsset'])
            ->ordered()
            ->limit(6)
            ->get();

        if ($featuredBoats->isEmpty()) {
            $featuredBoats = BoatModel::query()
                ->publiclyVisible()
                ->with(['category', 'activeAsset'])
                ->ordered()
                ->limit(3)
                ->get();
        }

        $primaryBoat = $featuredBoats->first();

        return Inertia::render('customer/home', [
            'featuredBoats' => $featuredBoats
                ->map(fn (BoatModel $boat) => BoatPresenter::card($boat))
                ->values()
                ->all(),
            'primaryConfiguratorSlug' => $primaryBoat?->slug,
        ]);
    }
}
