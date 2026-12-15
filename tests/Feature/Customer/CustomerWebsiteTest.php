<?php

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatModelImage;
use Inertia\Testing\AssertableInertia as Assert;

test('customer home page renders featured active and published boats only', function () {
    $category = BoatCategory::factory()->create(['name' => 'Coastal FRP']);
    $featured = BoatModel::factory()->featured()->for($category, 'category')->create([
        'name' => 'Coastal Cruiser 18',
        'slug' => 'coastal-cruiser-18',
    ]);
    BoatModel::factory()->featured()->unpublished()->for($category, 'category')->create([
        'name' => 'Hidden Draft Boat',
    ]);
    BoatModel::factory()->featured()->inactive()->for($category, 'category')->create([
        'name' => 'Inactive Boat',
    ]);

    $response = $this->get('/');

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/home')
            ->has('featuredBoats', 1)
            ->where('featuredBoats.0.slug', $featured->slug)
            ->where('primaryConfiguratorSlug', $featured->slug)
        );
});

test('boat catalogue filters out unpublished, inactive, and inactive-category models', function () {
    $activeCat = BoatCategory::factory()->create(['slug' => 'coastal-frp']);
    $inactiveCat = BoatCategory::factory()->inactive()->create(['slug' => 'archived-cat']);

    $visible = BoatModel::factory()->for($activeCat, 'category')->create([
        'name' => 'Lanka Day Boat',
        'model_number' => 'LDB-18',
        'length' => 5.2,
    ]);
    BoatModel::factory()->unpublished()->for($activeCat, 'category')->create(['name' => 'Draft Boat']);
    BoatModel::factory()->inactive()->for($activeCat, 'category')->create(['name' => 'Retired Boat']);
    BoatModel::factory()->for($inactiveCat, 'category')->create(['name' => 'Hidden Category Boat']);

    $response = $this->get('/boats');

    $response->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boats/index')
            ->has('boats.data', 1)
            ->where('boats.data.0.id', $visible->id)
        );
});

test('boat catalogue supports search, category filter, size filter, and pagination', function () {
    $coastal = BoatCategory::factory()->create(['slug' => 'coastal']);
    $offshore = BoatCategory::factory()->create(['slug' => 'offshore']);

    $smallBoat = BoatModel::factory()->for($coastal, 'category')->create([
        'name' => 'Coastal Skiff 17',
        'model_number' => 'CS-17',
        'length' => 5.1,
    ]);
    BoatModel::factory()->for($offshore, 'category')->create([
        'name' => 'Deep Sea 28',
        'model_number' => 'DS-28',
        'length' => 8.5,
    ]);

    $this->get('/boats?search=CS-17&category=coastal&size=small')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boats/index')
            ->has('boats.data', 1)
            ->where('boats.data.0.id', $smallBoat->id)
        );

    BoatModel::factory()->count(9)->for($coastal, 'category')->create(['length' => 6.0]);

    $this->get('/boats?page=2')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('boats.current_page', 2)
            ->has('boats.data', 2)
        );
});

test('boat details page renders verified specs, gallery, and hides unpublished boats', function () {
    $category = BoatCategory::factory()->create();
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'slug' => 'coastal-prototype-18',
        'length' => 5.30,
        'width' => 2.09,
        'height' => 1.44,
    ]);
    BoatModelImage::factory()->for($boat, 'boatModel')->create(['is_primary' => true]);
    BoatModelAsset::factory()->for($boat, 'boatModel')->create();

    $unpublished = BoatModel::factory()->unpublished()->for($category, 'category')->create([
        'slug' => 'secret-draft',
    ]);

    $this->get("/boats/{$boat->slug}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boats/show')
            ->where('boat.slug', $boat->slug)
            ->where('boat.activeAsset.hasGlb', true)
            ->has('boat.images', 1)
        );

    $this->get("/boats/{$unpublished->slug}")->assertNotFound();
});

test('dynamic customization route loads boat glb asset or shows unavailable state when missing', function () {
    $category = BoatCategory::factory()->create();

    $withAsset = BoatModel::factory()->for($category, 'category')->create([
        'slug' => 'ready-frp-boat',
        'model_number' => 'FRP-100',
    ]);
    BoatModelAsset::factory()->for($withAsset, 'boatModel')->create([
        'asset_version' => '2.1.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
    ]);

    $withoutAsset = BoatModel::factory()->for($category, 'category')->create([
        'slug' => 'no-glb-boat',
        'model_number' => 'FRP-200',
    ]);

    $this->get("/boats/{$withAsset->slug}/customize")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boat-configurator')
            ->where('boatModel.slug', 'ready-frp-boat')
            ->where('boatModel.modelNumber', 'FRP-100')
            ->where('boatModel.modelVersion', '2.1.0')
            ->where('boatModel.assetAvailable', true)
            ->where('boatModel.modelUrl', '/models/boats/fishing_boat_prototype.glb')
        );

    $this->get("/boats/{$withoutAsset->slug}/customize")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boat-configurator')
            ->where('boatModel.slug', 'no-glb-boat')
            ->where('boatModel.assetAvailable', false)
            ->where('boatModel.modelUrl', null)
        );
});
