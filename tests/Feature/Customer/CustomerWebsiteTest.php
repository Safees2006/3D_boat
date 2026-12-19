<?php

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('public customer website routes are disabled and root redirects to private admin portal', function () {
    $this->get('/')->assertRedirect('/admin/login');
    $this->get('/boats')->assertNotFound();
    $this->get('/about-us')->assertNotFound();
    $this->get('/contact-us')->assertNotFound();

    $admin = User::factory()->admin()->create();
    $this->actingAs($admin)->get('/')->assertRedirect('/admin/dashboard');
});

test('public boat details and public customize routes return 404 even for published models', function () {
    $category = BoatCategory::factory()->create();
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'slug' => 'coastal-prototype-18',
        'is_active' => true,
        'is_published' => true,
    ]);

    $this->get("/boats/{$boat->slug}")->assertNotFound();
    $this->get("/boats/{$boat->slug}/customize")->assertNotFound();
});

test('admin studio route loads boat glb asset or shows unavailable state when missing', function () {
    $admin = User::factory()->admin()->create();
    $category = BoatCategory::factory()->create(['is_active' => true]);

    $withAsset = BoatModel::factory()->for($category, 'category')->create([
        'slug' => 'ready-frp-boat',
        'model_number' => 'FRP-100',
        'is_active' => true,
    ]);
    BoatModelAsset::factory()->for($withAsset, 'boatModel')->create([
        'asset_version' => '2.1.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
    ]);

    $withoutAsset = BoatModel::factory()->for($category, 'category')->create([
        'slug' => 'no-glb-boat',
        'model_number' => 'FRP-200',
        'is_active' => true,
    ]);

    $this->actingAs($admin)
        ->get("/admin/studio?boat={$withAsset->slug}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('boatModel.slug', 'ready-frp-boat')
            ->where('boatModel.modelNumber', 'FRP-100')
            ->where('boatModel.modelVersion', '2.1.0')
            ->where('boatModel.assetAvailable', true)
            ->where('boatModel.modelUrl', '/models/boats/fishing_boat_prototype.glb')
        );

    $this->actingAs($admin)
        ->get("/admin/studio?boat={$withoutAsset->slug}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('boatModel.slug', 'no-glb-boat')
            ->where('boatModel.assetAvailable', false)
            ->where('boatModel.modelUrl', null)
        );
});
