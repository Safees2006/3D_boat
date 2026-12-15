<?php

use Inertia\Testing\AssertableInertia as Assert;

test('boat configurator page renders with fishing boat prototype metadata', function () {
    $response = $this->get('/boat-configurator');

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boat-configurator')
            ->where('boatModel.slug', 'fishing-boat-prototype')
            ->where('boatModel.modelVersion', '1.0.0-prototype')
            ->where('boatModel.modelUrl', '/models/boats/fishing_boat_prototype.glb')
            ->has('boatModel.defaultColors', 10)
            ->has('boatModel.defaultColors.Hull_Main')
            ->has('boatModel.defaultColors.Hull_Bottom')
            ->has('boatModel.defaultColors.Interior')
            ->has('boatModel.defaultColors.Bow')
            ->has('boatModel.defaultColors.Stern')
            ->has('boatModel.defaultColors.Gunwale')
            ->has('boatModel.defaultColors.Rubber_Beading')
            ->has('boatModel.defaultColors.Design_01')
            ->has('boatModel.defaultColors.Design_02')
            ->has('boatModel.defaultColors.Design_03')
        );
});
