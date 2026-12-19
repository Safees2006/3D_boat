<?php

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatModelImage;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

test('boat categories api requires admin auth and returns active categories with paginated envelope', function () {
    $this->getJson('/api/boat-categories')->assertUnauthorized();

    $customer = User::factory()->create();
    Sanctum::actingAs($customer);
    $this->getJson('/api/boat-categories')->assertForbidden();

    Sanctum::actingAs(User::factory()->admin()->create());

    $active = BoatCategory::factory()->create(['name' => 'Coastal FRP', 'sort_order' => 1]);
    BoatCategory::factory()->inactive()->create(['name' => 'Hidden Category']);

    BoatModel::factory()->for($active, 'category')->create();
    BoatModel::factory()->unpublished()->for($active, 'category')->create();

    $response = $this->getJson('/api/boat-categories');

    $response->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.name', 'Coastal FRP')
        ->assertJsonPath('data.0.boat_models_count', 1)
        ->assertJsonStructure([
            'success',
            'message',
            'data',
            'meta' => ['current_page', 'last_page', 'per_page', 'total'],
            'links' => ['first', 'last', 'prev', 'next'],
        ]);
});

test('boat models api paginates, filters, validates, and excludes hidden models', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $coastal = BoatCategory::factory()->create(['slug' => 'coastal']);
    $offshore = BoatCategory::factory()->create(['slug' => 'offshore']);

    $match = BoatModel::factory()->featured()->for($coastal, 'category')->create([
        'name' => 'Ceylon Open 18',
        'model_number' => 'CO-18',
        'length' => 5.3,
    ]);
    BoatModelAsset::factory()->for($match, 'boatModel')->create();

    BoatModel::factory()->for($offshore, 'category')->create([
        'name' => 'Offshore 30',
        'model_number' => 'OS-30',
        'length' => 9.1,
    ]);
    BoatModel::factory()->unpublished()->for($coastal, 'category')->create(['name' => 'Unpublished']);
    BoatModel::factory()->inactive()->for($coastal, 'category')->create(['name' => 'Inactive']);

    $response = $this->getJson('/api/boat-models?search=CO-18&category=coastal&size=small&featured=1');

    $response->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('data.0.slug', $match->slug)
        ->assertJsonPath('data.0.has_3d_model', true);

    expect($response->json('data.0.thumbnail_url'))->toStartWith('http');

    $this->getJson('/api/boat-models?size=invalid&per_page=500')
        ->assertUnprocessable()
        ->assertJsonPath('success', false)
        ->assertJsonStructure(['success', 'message', 'errors' => ['size', 'per_page']]);
});

test('boat model detail and customization options apis return mobile urls and hide unpublished models', function () {
    Sanctum::actingAs(User::factory()->admin()->create());

    $category = BoatCategory::factory()->create();
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'slug' => 'frp-day-boat',
        'model_number' => 'FDB-01',
    ]);
    BoatModelImage::factory()->for($boat, 'boatModel')->create([
        'image_path' => 'images/boats/fishing-boat-prototype-main.jpg',
        'is_primary' => true,
    ]);
    BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
    ]);

    $unpublished = BoatModel::factory()->unpublished()->for($category, 'category')->create([
        'slug' => 'hidden-model',
    ]);

    $detailResponse = $this->getJson('/api/boat-models/frp-day-boat');
    $detailResponse->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.slug', 'frp-day-boat')
        ->assertJsonCount(1, 'data.images');

    expect($detailResponse->json('data.active_asset.glb_url'))
        ->toStartWith('http')
        ->toEndWith('/models/boats/fishing_boat_prototype.glb');

    $optionsResponse = $this->getJson('/api/v1/boat-models/frp-day-boat/customization-options');
    $optionsResponse->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.asset_available', true)
        ->assertJsonPath('data.boat_model.model_number', 'FDB-01')
        ->assertJsonPath('data.features.boat_name', true);

    $this->getJson('/api/boat-models/hidden-model')->assertNotFound();
    $this->getJson('/api/boat-models/hidden-model/customization-options')->assertNotFound();
});
