<?php

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function bmSampleJpegBytes(): string
{
    return (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));
}

function bmAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

test('admin boat models pages and apis block customers, disabled admins, and guests', function () {
    $customer = User::factory()->create();
    $disabledAdmin = bmAdmin(['is_active' => false]);

    $this->get('/admin/boat-models')->assertRedirect('/admin/login');
    $this->getJson('/api/admin/boat-models')->assertUnauthorized();

    $this->actingAs($customer)->get('/admin/boat-models')->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/boat-models')->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/v1/admin/boat-models')->assertForbidden();
});

test('admin can create, inspect, update, manage gallery images, publish, and safely protect referenced boat models via web', function () {
    Storage::fake('public');
    $admin = bmAdmin();
    $category = BoatCategory::factory()->create(['name' => 'Offshore Hulls', 'is_active' => true]);

    $this->actingAs($admin)
        ->post('/admin/boat-models', [
            'boat_category_id' => $category->id,
            'name' => 'Galle Explorer 24',
            'model_number' => 'bc-ge-24',
            'description' => 'Traditional 24ft FRP deep-sea fishing hull.',
            'length' => 7.3,
            'width' => 2.4,
            'height' => 1.3,
            'measurement_unit' => 'm',
            'material' => 'FRP',
            'capacity' => '4 Crew / 1,500 kg',
            'engine_compatibility' => '40-75 HP Outboard',
            'specifications' => json_encode(['Fuel Tank' => '200 L', 'Hull Type' => 'Deep-V FRP']),
            'thumbnail' => UploadedFile::fake()->createWithContent('thumb.jpg', bmSampleJpegBytes()),
            'images' => [
                UploadedFile::fake()->createWithContent('gal1.jpg', bmSampleJpegBytes()),
                UploadedFile::fake()->createWithContent('gal2.jpg', bmSampleJpegBytes()),
            ],
            'is_active' => true,
            'is_published' => false,
            'is_featured' => true,
            'sort_order' => 1,
        ])
        ->assertRedirect();

    $boat = BoatModel::query()->where('model_number', 'BC-GE-24')->firstOrFail();
    expect($boat->slug)->toBe('galle-explorer-24');
    expect($boat->capacity)->toBe('4 Crew / 1,500 kg');
    expect($boat->engine_compatibility)->toBe('40-75 HP Outboard');
    expect($boat->specifications)->toMatchArray(['Fuel Tank' => '200 L']);
    expect($boat->thumbnail_path)->toStartWith('storage/boat-models/thumbnails/');
    expect($boat->images()->count())->toBe(2);

    // Attach active GLB asset + parts so boat meets Phase 07.9 publishing checklist
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
        'customization_schema' => [
            'default_colors' => ['Hull_Main' => '#2563EB'],
            'parts' => [['key' => 'Hull_Main', 'label' => 'Main Body', 'meshes' => ['Hull_Main_Port']]],
        ],
    ]);
    BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Body',
        'mesh_names' => ['Hull_Main_Port', 'Hull_Main_Starboard'],
        'default_color' => '#2563EB',
        'is_active' => true,
    ]);
    $this->actingAs($admin)
        ->patch("/admin/boat-models/{$boat->id}/publish", ['is_published' => true])
        ->assertRedirect();
    expect($boat->fresh()->is_published)->toBeTrue();

    // Inspect listing & show pages
    $this->actingAs($admin)
        ->get("/admin/boat-models?search=BC-GE-24&boat_category_id={$category->id}&status=published")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/boat-models/index')
            ->has('boatModels.data', 1)
        );

    $this->actingAs($admin)
        ->get("/admin/boat-models/{$boat->id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/boat-models/show')
            ->where('boat.modelNumber', 'BC-GE-24')
            ->where('publishChecklist.is_ready', true)
            ->has('boat.images', 2)
        );

    // Reorder images & change primary
    $imgs = $boat->images()->get();
    $secondImg = $imgs[1];
    $firstImg = $imgs[0];

    $this->actingAs($admin)
        ->patch("/admin/boat-models/{$boat->id}/images/reorder", [
            'image_ids' => [$secondImg->id, $firstImg->id],
            'primary_image_id' => $secondImg->id,
        ])
        ->assertRedirect();

    expect($secondImg->fresh()->is_primary)->toBeTrue();
    expect($secondImg->fresh()->sort_order)->toBe(1);

    // Deleting primary promotes remaining image
    $this->actingAs($admin)
        ->delete("/admin/boat-models/{$boat->id}/images/{$secondImg->id}")
        ->assertRedirect();
    expect($boat->images()->count())->toBe(1);
    expect($firstImg->fresh()->is_primary)->toBeTrue();

    // Prevent deleting if referenced by customization request
    $customer = Customer::factory()->create();
    CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
    ]);

    $this->actingAs($admin)
        ->delete("/admin/boat-models/{$boat->id}")
        ->assertSessionHasErrors('boat_model');
    expect(BoatModel::query()->find($boat->id))->not->toBeNull();
});

test('admin boat models rest apis enforce uniqueness, publishing guards, pagination, and safe delete', function () {
    Storage::fake('public');
    $admin = bmAdmin();
    Sanctum::actingAs($admin);

    $inactiveCat = BoatCategory::factory()->inactive()->create();
    $activeCat = BoatCategory::factory()->create(['is_active' => true]);

    $created = $this->postJson('/api/v1/admin/boat-models', [
        'boat_category_id' => $inactiveCat->id,
        'name' => 'Trinco Lagoon 18',
        'model_number' => 'TL-18',
        'measurement_unit' => 'ft',
        'is_active' => true,
        'is_published' => false,
    ])->assertCreated();

    $boatId = $created->json('data.boat_model.id');

    // Duplicate model number rejected
    $this->postJson('/api/admin/boat-models', [
        'boat_category_id' => $activeCat->id,
        'name' => 'Trinco Lagoon Copy',
        'model_number' => 'TL-18',
    ])->assertUnprocessable();

    // Cannot publish while category is inactive or 3D asset & preview media are missing
    $this->patchJson("/api/admin/boat-models/{$boatId}/publish", [
        'is_published' => true,
    ])->assertUnprocessable();

    // Move to active category, upload image, and attach active GLB asset
    $this->patchJson("/api/admin/boat-models/{$boatId}", [
        'boat_category_id' => $activeCat->id,
        'name' => 'Trinco Lagoon 18 Pro',
        'model_number' => 'TL-18',
        'measurement_unit' => 'ft',
        'is_active' => true,
    ])->assertOk()->assertJsonPath('data.boat_model.slug', 'trinco-lagoon-18-pro');

    // Still unprocessable without GLB asset & preview image
    $this->patchJson("/api/admin/boat-models/{$boatId}/publish", [
        'is_published' => true,
    ])->assertUnprocessable();

    // Gallery upload + asset creation unlocks publishing
    $imgRes = $this->postJson("/api/admin/boat-models/{$boatId}/images", [
        'images' => [UploadedFile::fake()->createWithContent('side.jpg', bmSampleJpegBytes())],
    ])->assertCreated();
    expect($imgRes->json('data.boat_model.images'))->toHaveCount(1);

    $tlBoat = BoatModel::query()->findOrFail($boatId);
    $tlAsset = BoatModelAsset::factory()->for($tlBoat, 'boatModel')->create([
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
        'customization_schema' => [
            'default_colors' => ['Hull_Main' => '#2563EB'],
            'parts' => [['key' => 'Hull_Main', 'label' => 'Main Body', 'meshes' => ['Hull_Main_Port']]],
        ],
    ]);
    BoatPart::factory()->create([
        'boat_model_asset_id' => $tlAsset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Body',
        'mesh_names' => ['Hull_Main_Port'],
        'default_color' => '#2563EB',
        'is_active' => true,
    ]);

    $this->patchJson("/api/admin/boat-models/{$boatId}/publish", [
        'is_published' => true,
    ])->assertOk()->assertJsonPath('data.boat_model.is_published', true);

    // Public catalogue exposes published boat
    $this->getJson('/api/boat-models?search=TL-18')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $imgId = $imgRes->json('data.boat_model.images.0.id');
    $this->deleteJson("/api/admin/boat-models/{$boatId}/images/{$imgId}")->assertOk();

    // Safe delete unreferenced model
    $this->deleteJson("/api/admin/boat-models/{$boatId}")->assertOk();
    expect(BoatModel::query()->find($boatId))->toBeNull();
});
