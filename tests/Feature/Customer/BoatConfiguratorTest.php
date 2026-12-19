<?php

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('public boat configurator route is disabled and admin studio renders plain fishing boat glb', function () {
    $this->get('/boat-configurator')->assertNotFound();
    $this->get('/admin/studio')->assertRedirect('/admin/login');

    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Traditional Sri Lankan FRP Fishing Boat',
        'slug' => 'fishing-boat-prototype',
        'is_active' => true,
        'is_published' => true,
    ]);
    BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0-prototype',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
    ]);

    $admin = User::factory()->admin()->create();

    $response = $this->actingAs($admin)->get('/admin/studio?fresh=1');

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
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
