<?php

use App\Models\BoatCustomizationDraft;
use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function defAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

function validDefaultConfigPayload(BoatModel $boat, BoatModelAsset $asset): array
{
    return [
        'schemaVersion' => 2,
        'boatModelSlug' => $boat->slug,
        'modelVersion' => $asset->asset_version,
        'colors' => [
            'Hull_Main' => '#092D40',
            'Hull_Bottom' => '#172554',
            'Interior' => '#E2E8F0',
            'Bow' => '#FFFFFF',
            'Stern' => '#092D40',
            'Gunwale' => '#FFFFFF',
            'Rubber_Beading' => '#181C21',
            'Design_01' => '#0891B2',
            'Design_02' => '#FFFFFF',
            'Design_03' => '#F59E0B',
        ],
        'designPattern' => [
            'patternId' => 'wave',
            'primaryColor' => '#0891B2',
            'secondaryColor' => '#FFFFFF',
            'accentColor' => '#F59E0B',
        ],
        'boatName' => [
            'text' => '',
            'fontFamily' => 'sans',
            'fontSize' => 42,
            'fontWeight' => '700',
            'color' => '#FFFFFF',
            'outlineColor' => '#0F172A',
            'positionX' => 52,
            'positionY' => 42,
            'rotation' => 0,
            'side' => 'both',
        ],
        'stickers' => [],
        'customLogo' => null,
    ];
}

test('admin default configuration routes and apis block unauthorized callers', function () {
    $customer = User::factory()->create();
    $asset = BoatModelAsset::factory()->create();

    $this->get("/admin/default-configurations/{$asset->id}")->assertRedirect('/admin/login');
    $this->getJson('/api/admin/boat-default-configurations')->assertUnauthorized();

    $this->actingAs($customer)->get("/admin/default-configurations/{$asset->id}")->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/boat-default-configurations')->assertForbidden();
});

test('admin can save validated default configuration without modifying existing customer drafts or submitted requests', function () {
    $admin = defAdmin();
    $boat = BoatModel::factory()->create();
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
    ]);

    $customer = Customer::factory()->create();
    $draft = BoatCustomizationDraft::factory()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'configuration' => ['schemaVersion' => 2, 'colors' => ['Hull_Main' => '#DC2626']],
    ]);
    $submitted = CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'configuration' => ['schemaVersion' => 2, 'colors' => ['Hull_Main' => '#16A34A']],
    ]);

    $this->actingAs($admin)
        ->get("/admin/default-configurations/{$asset->id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/default-configurations/show')
            ->where('selectedAsset.id', $asset->id)
        );

    $this->actingAs($admin)
        ->put("/admin/default-configurations/{$asset->id}", [
            'default_camera_view' => 'left',
            'configuration' => validDefaultConfigPayload($boat, $asset),
        ])
        ->assertSessionHasNoErrors()
        ->assertRedirect();

    $saved = BoatDefaultConfiguration::query()->where('boat_model_asset_id', $asset->id)->firstOrFail();
    expect($saved->default_camera_view)->toBe('left');
    expect($saved->configuration['colors']['Hull_Main'])->toBe('#092D40');

    // Existing customer drafts and submitted requests remain completely untouched
    expect($draft->fresh()->configuration['colors']['Hull_Main'])->toBe('#DC2626');
    expect($submitted->fresh()->configuration['colors']['Hull_Main'])->toBe('#16A34A');
});

test('default configuration apis validate incompatible pattern and sticker rules', function () {
    $admin = defAdmin();
    Sanctum::actingAs($admin);

    $boat = BoatModel::factory()->create();
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create();

    DesignPattern::factory()->create(['code' => 'wave', 'is_active' => false]);
    Sticker::factory()->create(['code' => 'fish-sailfish', 'is_active' => false]);

    // Inactive pattern rejected
    $payload = validDefaultConfigPayload($boat, $asset);
    $this->putJson("/api/v1/admin/boat-default-configurations/{$asset->id}", [
        'default_camera_view' => 'perspective',
        'configuration' => $payload,
    ])->assertUnprocessable();

    // Activate pattern, place inactive sticker -> rejected
    DesignPattern::query()->where('code', 'wave')->update(['is_active' => true]);
    $payload['stickers'] = [[
        'id' => 's1',
        'stickerId' => 'fish-sailfish',
        'color' => '#FFFFFF',
        'positionX' => 50,
        'positionY' => 50,
        'size' => 25,
        'rotation' => 0,
        'side' => 'both',
    ]];
    $this->putJson("/api/admin/boat-default-configurations/{$asset->id}", [
        'default_camera_view' => 'perspective',
        'configuration' => $payload,
    ])->assertUnprocessable();

    // Remove inactive sticker -> succeeds cleanly
    $payload['stickers'] = [];
    $this->putJson("/api/admin/boat-default-configurations/{$asset->id}", [
        'default_camera_view' => 'right',
        'configuration' => $payload,
    ])->assertOk()
        ->assertJsonPath('data.default_configuration.default_camera_view', 'right');

    $this->getJson("/api/admin/boat-default-configurations/{$asset->id}")
        ->assertOk()
        ->assertJsonPath('data.is_customized', true);

    $this->deleteJson("/api/admin/boat-default-configurations/{$asset->id}")->assertOk();
    expect(BoatDefaultConfiguration::query()->where('boat_model_asset_id', $asset->id)->exists())->toBeFalse();
});
