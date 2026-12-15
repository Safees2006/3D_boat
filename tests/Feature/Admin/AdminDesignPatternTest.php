<?php

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\DesignPattern;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function dpSampleJpegBytes(): string
{
    return (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));
}

function dpAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

function buildNoUvGlb(): string
{
    $gltf = [
        'asset' => ['version' => '2.0'],
        'meshes' => [['name' => 'NoUvHull', 'primitives' => [['attributes' => ['POSITION' => 0]]]]],
    ];
    $json = json_encode($gltf, JSON_UNESCAPED_SLASHES);
    $pad = (4 - (strlen($json) % 4)) % 4;
    $jsonPadded = $json.str_repeat(' ', $pad);

    return pack('VVVVV', 0x46546C67, 2, 20 + strlen($jsonPadded), strlen($jsonPadded), 0x4E4F534A).$jsonPadded;
}

test('admin design pattern pages and apis block guests, customers, and disabled admins', function () {
    $customer = User::factory()->create();
    $disabledAdmin = dpAdmin(['is_active' => false]);

    $this->get('/admin/design-patterns')->assertRedirect('/admin/login');
    $this->getJson('/api/admin/design-patterns')->assertUnauthorized();

    $this->actingAs($customer)->get('/admin/design-patterns')->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/design-patterns')->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/v1/admin/design-patterns')->assertForbidden();
});

test('admin can import built-in templates, create uv mask patterns, validate glb uv compatibility, and protect referenced patterns', function () {
    Storage::fake('public');
    $admin = dpAdmin();

    // Import 6 built-in templates
    $this->actingAs($admin)
        ->post('/admin/design-patterns/seed-templates')
        ->assertRedirect();

    expect(DesignPattern::query()->count())->toBe(6);

    // Create UV mask pattern with preview + mask images
    $this->actingAs($admin)
        ->post('/admin/design-patterns', [
            'name' => 'Coral Crest UV',
            'code' => 'coral_crest_uv',
            'renderer_type' => 'uv_mask',
            'preview_image' => UploadedFile::fake()->createWithContent('prev.jpg', dpSampleJpegBytes()),
            'mask_image' => UploadedFile::fake()->createWithContent('mask.jpg', dpSampleJpegBytes()),
            'primary_default_color' => '#0891B2',
            'secondary_default_color' => '#FFFFFF',
            'accent_default_color' => '#F59E0B',
            'is_active' => true,
        ])
        ->assertRedirect();

    $uvPattern = DesignPattern::query()->where('code', 'coral_crest_uv')->firstOrFail();
    expect($uvPattern->mask_image_path)->toStartWith('storage/design-patterns/masks/');

    // Boat without UV mapping cannot receive uv_mask pattern
    $noUvBoat = BoatModel::factory()->create(['name' => 'NoUV Vessel']);
    BoatModelAsset::factory()->for($noUvBoat, 'boatModel')->create([
        'glb_path' => 'storage/boat-models/assets/no-uv.glb',
        'is_active' => true,
        'inspection_metadata' => ['mesh_count' => 1, 'material_count' => 0, 'has_uv_map' => false, 'meshes' => []],
    ]);

    $this->actingAs($admin)
        ->post("/admin/design-patterns/{$uvPattern->id}/compatibility", [
            'entries' => [['boat_model_id' => $noUvBoat->id, 'boat_model_asset_id' => null]],
        ])
        ->assertSessionHasErrors('compatibility');

    // Boat with UV-mapped GLB succeeds cleanly
    $uvBoat = BoatModel::factory()->create(['name' => 'UV Vessel']);
    BoatModelAsset::factory()->for($uvBoat, 'boatModel')->create([
        'glb_path' => 'storage/boat-models/assets/uv-mapped-hull.glb',
        'is_active' => true,
        'inspection_metadata' => [
            'mesh_count' => 1,
            'material_count' => 1,
            'has_uv_map' => true,
            'uv_channels' => ['TEXCOORD_0'],
            'meshes' => [
                ['index' => 0, 'name' => 'Hull_Main', 'hasUv0' => true, 'hasUv1' => false, 'materials' => ['HullMat']],
            ],
        ],
    ]);

    $this->actingAs($admin)
        ->post("/admin/design-patterns/{$uvPattern->id}/compatibility", [
            'entries' => [['boat_model_id' => $uvBoat->id, 'boat_model_asset_id' => null]],
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    expect($uvPattern->boatModels()->count())->toBe(1);

    // Protect deleting referenced pattern
    $wave = DesignPattern::query()->where('code', 'wave')->firstOrFail();
    $customer = Customer::factory()->create();
    CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $uvBoat->id,
        'boat_model_asset_id' => $uvBoat->activeAsset->id,
        'configuration' => ['schemaVersion' => 2, 'designPattern' => ['patternId' => 'wave']],
    ]);

    $this->actingAs($admin)->delete("/admin/design-patterns/{$wave->id}")->assertSessionHasErrors('pattern');
    expect(DesignPattern::find($wave->id))->not->toBeNull();
});

test('design patterns rest apis enforce mask requirement, pagination, status toggle, and delete', function () {
    Storage::fake('public');
    $admin = dpAdmin();
    Sanctum::actingAs($admin);

    // uv_mask without mask_image returns 422
    $this->postJson('/api/v1/admin/design-patterns', [
        'name' => 'Missing Mask',
        'code' => 'missing_mask',
        'renderer_type' => 'uv_mask',
        'primary_default_color' => '#0891B2',
        'secondary_default_color' => '#FFFFFF',
        'accent_default_color' => '#F59E0B',
    ])->assertUnprocessable();

    $res = $this->postJson('/api/admin/design-patterns', [
        'name' => 'Horizon Band',
        'code' => 'horizon_band',
        'renderer_type' => 'procedural',
        'primary_default_color' => '#126B9A',
        'secondary_default_color' => '#FFFFFF',
        'accent_default_color' => '#F59E0B',
    ])->assertCreated();

    $patternId = $res->json('data.design_pattern.id');

    $this->getJson('/api/admin/design-patterns?per_page=10')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->patchJson("/api/admin/design-patterns/{$patternId}/status", ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.design_pattern.is_active', false);

    $this->deleteJson("/api/admin/design-patterns/{$patternId}")->assertOk();
    expect(DesignPattern::find($patternId))->toBeNull();
});
