<?php

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function partAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

test('admin customizable parts pages and apis enforce single admin auth', function () {
    $customer = User::factory()->create();
    $disabledAdmin = partAdmin(['is_active' => false]);

    $this->get('/admin/customizable-parts')->assertRedirect('/admin/login');
    $this->getJson('/api/admin/boat-parts')->assertUnauthorized();

    $this->actingAs($customer)->get('/admin/customizable-parts')->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/boat-parts')->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/v1/admin/boat-parts')->assertForbidden();
});

test('admin can auto-detect glb prototype groups, create multi-mesh part mappings, and sync customization schema', function () {
    $admin = partAdmin();
    $boat = BoatModel::factory()->create();
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0-proto',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'inspection_metadata' => null,
        'customization_schema' => [],
    ]);

    // Auto-detect matching groups from real GLB file
    $this->actingAs($admin)
        ->post('/admin/customizable-parts/seed-defaults', [
            'boat_model_asset_id' => $asset->id,
        ])
        ->assertRedirect();

    $detectedParts = BoatPart::query()->where('boat_model_asset_id', $asset->id)->get();
    expect($detectedParts)->not->toBeEmpty();
    expect($detectedParts->pluck('part_key')->all())->toContain('Hull_Main');

    $asset->refresh();
    expect($asset->customization_schema['parts'] ?? [])->not->toBeEmpty();
    expect($asset->customization_schema['default_colors']['Hull_Main'] ?? null)->toBe('#2563EB');

    // View customizable parts workspace
    $this->actingAs($admin)
        ->get("/admin/customizable-parts?boat_model_asset_id={$asset->id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/customizable-parts/index')
            ->where('selectedAsset.id', $asset->id)
            ->has('parts.data')
        );

    // Create custom multi-mesh part mapping
    $this->actingAs($admin)
        ->post('/admin/customizable-parts', [
            'boat_model_asset_id' => $asset->id,
            'part_key' => 'Canopy_Frame',
            'display_name' => 'Canopy Frame',
            'mesh_names' => ['Canopy_Left', 'Canopy_Right'],
            'material_names' => ['Marine_Alloy'],
            'default_color' => '#0891B2',
            'allow_custom_hex' => false,
            'is_customizable' => true,
            'sort_order' => 11,
            'is_active' => true,
        ])
        ->assertRedirect();

    $customPart = BoatPart::query()
        ->where('boat_model_asset_id', $asset->id)
        ->where('part_key', 'Canopy_Frame')
        ->firstOrFail();

    expect($customPart->mesh_names)->toBe(['Canopy_Left', 'Canopy_Right']);
    expect($customPart->allow_custom_hex)->toBeFalse();
});

test('boat parts rest apis support crud, duplicate part key rejection, status toggles, and delete', function () {
    $admin = partAdmin();
    Sanctum::actingAs($admin);

    $asset = BoatModelAsset::factory()->create([
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
    ]);

    $created = $this->postJson('/api/v1/admin/boat-parts', [
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Cabin_Roof',
        'display_name' => 'Cabin Roof',
        'mesh_names' => ['Cabin_Top_L', 'Cabin_Top_R'],
        'default_color' => '#FFFFFF',
        'allow_custom_hex' => true,
        'is_customizable' => true,
        'sort_order' => 1,
        'is_active' => true,
    ])->assertCreated();

    $partId = $created->json('data.part.id');

    // Reject invalid hex & duplicate part_key
    $this->postJson('/api/admin/boat-parts', [
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Cabin_Roof',
        'display_name' => 'Duplicate',
        'mesh_names' => ['Mesh_X'],
        'default_color' => '#ZZZZZZ',
    ])->assertUnprocessable();

    $this->getJson("/api/admin/boat-parts?boat_model_asset_id={$asset->id}")
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->patchJson("/api/admin/boat-parts/{$partId}", [
        'part_key' => 'Cabin_Roof',
        'display_name' => 'Wheelhouse Roof',
        'mesh_names' => ['Cabin_Top_L', 'Cabin_Top_R'],
        'default_color' => '#126B9A',
        'allow_custom_hex' => false,
    ])->assertOk()
        ->assertJsonPath('data.part.display_name', 'Wheelhouse Roof')
        ->assertJsonPath('data.part.default_color', '#126B9A');

    $this->patchJson("/api/admin/boat-parts/{$partId}/status", ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.part.is_active', false);

    $this->deleteJson("/api/admin/boat-parts/{$partId}")->assertOk();
    expect(BoatPart::find($partId))->toBeNull();
});
