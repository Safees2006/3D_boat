<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\BoatModel;
use App\Support\BoatPresenter;
use Inertia\Inertia;
use Inertia\Response;

class BoatConfiguratorController extends Controller
{
    /**
     * Development configurator route loading the seeded prototype or fallback metadata.
     */
    public function __invoke(): Response
    {
        $boat = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'activeAsset'])
            ->where('slug', 'fishing-boat-prototype')
            ->first();

        if ($boat) {
            return Inertia::render('customer/boat-configurator', [
                'boatModel' => BoatPresenter::configuratorModel($boat),
            ]);
        }

        return Inertia::render('customer/boat-configurator', [
            'boatModel' => [
                'slug' => 'fishing-boat-prototype',
                'modelVersion' => '1.0.0-prototype',
                'name' => 'Traditional Sri Lankan FRP Fishing Boat',
                'modelNumber' => 'FRP-PROTOTYPE-01',
                'category' => 'Traditional FRP Fishing Boat (Prototype)',
                'modelUrl' => '/models/boats/fishing_boat_prototype.glb',
                'assetAvailable' => true,
                'dimensions' => [
                    'lengthMeters' => 5.3,
                    'beamMeters' => 2.09,
                    'heightMeters' => 1.44,
                ],
                'defaultColors' => [
                    'Hull_Main' => '#2563EB',
                    'Hull_Bottom' => '#172554',
                    'Interior' => '#4EACE5',
                    'Bow' => '#FFFFFF',
                    'Stern' => '#2563EB',
                    'Gunwale' => '#FFFFFF',
                    'Rubber_Beading' => '#181C21',
                    'Design_01' => '#06B6D4',
                    'Design_02' => '#FFFFFF',
                    'Design_03' => '#DC2626',
                ],
                'supportedPatterns' => [
                    'plain',
                    'classic_stripe',
                    'wave',
                    'arrow',
                    'shark',
                    'multi_colour',
                ],
                'parts' => [],
                'features' => [
                    'design_patterns' => true,
                    'boat_name' => true,
                    'stickers' => true,
                    'custom_logo' => true,
                ],
            ],
        ]);
    }
}
