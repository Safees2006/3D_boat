<?php

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\Sticker;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function stSampleJpegBytes(): string
{
    return (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));
}

function stAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

test('admin sticker management pages and apis enforce single admin auth', function () {
    $customer = User::factory()->create();
    $disabledAdmin = stAdmin(['is_active' => false]);

    $this->get('/admin/stickers')->assertRedirect('/admin/login');
    $this->getJson('/api/admin/stickers')->assertUnauthorized();

    $this->actingAs($customer)->get('/admin/stickers')->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/stickers')->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/v1/admin/stickers')->assertForbidden();
});

test('admin can import built-in stickers, upload custom stickers, assign boats, and protect referenced stickers', function () {
    Storage::fake('public');
    $admin = stAdmin();
    $boat = BoatModel::factory()->create();
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create();

    // Import 12 built-in marine stickers
    $this->actingAs($admin)->post('/admin/stickers/seed-defaults')->assertRedirect();
    expect(Sticker::query()->count())->toBe(12);

    // Reject spoofed file
    $this->actingAs($admin)->post('/admin/stickers', [
        'name' => 'Bad Sticker',
        'code' => 'bad-sticker',
        'category' => 'Fish',
        'image' => UploadedFile::fake()->createWithContent('bad.png', 'not-an-image'),
    ])->assertSessionHasErrors('image');

    // Upload valid sticker image
    $this->actingAs($admin)->post('/admin/stickers', [
        'name' => 'Ceylon Swordfish',
        'code' => 'ceylon-swordfish',
        'category' => 'Fish',
        'image' => UploadedFile::fake()->createWithContent('swordfish.jpg', stSampleJpegBytes()),
        'default_scale' => 1.4,
        'default_rotation' => -10,
        'supports_color_customization' => false,
        'is_active' => true,
    ])->assertRedirect();

    $custom = Sticker::query()->where('code', 'ceylon-swordfish')->firstOrFail();
    expect($custom->image_path)->toStartWith('storage/stickers/');

    // Assign boat compatibility
    $this->actingAs($admin)->post("/admin/stickers/{$custom->id}/compatibility", [
        'entries' => [['boat_model_id' => $boat->id, 'boat_model_asset_id' => null]],
    ])->assertRedirect();
    expect($custom->boatModels()->count())->toBe(1);

    // Reference in customization request -> deletion blocked
    $customer = Customer::factory()->create();
    CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'configuration' => [
            'schemaVersion' => 2,
            'stickers' => [['id' => 's1', 'stickerId' => 'ceylon-swordfish']],
        ],
    ]);

    $this->actingAs($admin)->delete("/admin/stickers/{$custom->id}")->assertSessionHasErrors('sticker');
    expect(Sticker::find($custom->id))->not->toBeNull();
});

test('stickers rest apis support pagination, status toggle, compatibility, and delete', function () {
    Storage::fake('public');
    $admin = stAdmin();
    Sanctum::actingAs($admin);

    $boat = BoatModel::factory()->create();

    $created = $this->postJson('/api/v1/admin/stickers', [
        'name' => 'Harbour Compass',
        'code' => 'harbour-compass',
        'category' => 'Marine symbols',
        'image' => UploadedFile::fake()->createWithContent('comp.jpg', stSampleJpegBytes()),
        'default_scale' => 1.2,
        'is_active' => true,
    ])->assertCreated();

    $stickerId = $created->json('data.sticker.id');

    $this->getJson('/api/admin/stickers?category=Marine+symbols&per_page=10')
        ->assertOk()
        ->assertJsonCount(1, 'data');

    $this->postJson("/api/admin/stickers/{$stickerId}/compatibility", [
        'entries' => [['boat_model_id' => $boat->id]],
    ])->assertOk()->assertJsonPath('data.sticker.boat_models_count', 1);

    $this->patchJson("/api/admin/stickers/{$stickerId}/status", ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.sticker.is_active', false);

    $this->deleteJson("/api/admin/stickers/{$stickerId}")->assertOk();
    expect(Sticker::find($stickerId))->toBeNull();
});
