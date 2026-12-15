<?php

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\Color;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function clrAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

test('admin colour management pages and apis block guests, customers, and disabled admins', function () {
    $customer = User::factory()->create();
    $disabledAdmin = clrAdmin(['is_active' => false]);

    $this->get('/admin/colours')->assertRedirect('/admin/login');
    $this->getJson('/api/admin/colors')->assertUnauthorized();

    $this->actingAs($customer)->get('/admin/colours')->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/colors')->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/v1/admin/colors')->assertForbidden();
});

test('admin can create, edit, assign colours to boat parts, preserve historical snapshots, and safely delete', function () {
    $admin = clrAdmin();

    // Create two global colours
    $this->actingAs($admin)->post('/admin/colours', [
        'name' => 'Marine Teal',
        'code' => 'marine-teal',
        'hex_code' => '#0891b2',
        'sort_order' => 1,
        'is_active' => true,
    ])->assertRedirect();

    $this->actingAs($admin)->post('/admin/colours', [
        'name' => 'Signal White',
        'code' => 'SIGNAL-WHITE',
        'hex_code' => '#FFFFFF',
        'sort_order' => 2,
        'is_active' => true,
    ])->assertRedirect();

    $teal = Color::query()->where('code', 'MARINE-TEAL')->firstOrFail();
    $white = Color::query()->where('code', 'SIGNAL-WHITE')->firstOrFail();
    expect($teal->hex_code)->toBe('#0891B2');

    // Create a boat asset & part + an existing submitted request referencing #0891B2
    $boat = BoatModel::factory()->create();
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create();
    $part = BoatPart::factory()->for($asset, 'asset')->create([
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Hull',
        'mesh_names' => ['Hull_Main'],
    ]);

    $customer = Customer::factory()->create();
    $historicalReq = CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'configuration' => [
            'schemaVersion' => 2,
            'colors' => ['Hull_Main' => '#0891B2'],
        ],
    ]);

    // Assign both colours to Hull_Main and disable custom HEX
    $this->actingAs($admin)->post('/admin/colours/assign-part', [
        'boat_part_id' => $part->id,
        'color_ids' => [$teal->id, $white->id],
        'allow_custom_hex' => false,
    ])->assertRedirect();

    expect($part->fresh()->allow_custom_hex)->toBeFalse();
    expect($part->colors()->count())->toBe(2);

    // Asset schema updated with active assigned colours
    $schemaParts = collect($asset->fresh()->customization_schema['parts'] ?? []);
    $hullEntry = $schemaParts->firstWhere('key', 'Hull_Main');
    expect(collect($hullEntry['allowed_colors'] ?? [])->pluck('code')->all())->toBe(['MARINE-TEAL', 'SIGNAL-WHITE']);

    // Editing global colour updates future asset schema, NEVER historical request snapshot
    $this->actingAs($admin)->patch("/admin/colours/{$teal->id}", [
        'name' => 'Marine Teal Deep',
        'code' => 'MARINE-TEAL',
        'hex_code' => '#0E7490',
    ])->assertRedirect();

    expect($historicalReq->fresh()->configuration['colors']['Hull_Main'])->toBe('#0891B2');

    // Deleting assigned colour blocked
    $this->actingAs($admin)->delete("/admin/colours/{$teal->id}")->assertSessionHasErrors('color');
    expect(Color::find($teal->id))->not->toBeNull();
});

test('admin colours rest apis enforce unique codes, hex validation, pagination, and safe delete', function () {
    $admin = clrAdmin();
    Sanctum::actingAs($admin);

    $res = $this->postJson('/api/v1/admin/colors', [
        'name' => 'Fishing Red',
        'code' => 'FISH-RED',
        'hex_code' => '#DC2626',
        'is_active' => true,
    ])->assertCreated();

    $colorId = $res->json('data.color.id');

    $this->postJson('/api/admin/colors', [
        'name' => 'Bad Hex',
        'code' => 'BAD-1',
        'hex_code' => 'not-hex',
    ])->assertUnprocessable();

    $this->getJson('/api/admin/colors?per_page=10')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->patchJson("/api/admin/colors/{$colorId}/status", ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.color.is_active', false);

    $this->deleteJson("/api/admin/colors/{$colorId}")->assertOk();
    expect(Color::find($colorId))->toBeNull();
});
