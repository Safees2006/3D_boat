<?php

use App\Models\BoatCategory;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestAsset;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Models\User;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function createPublishedBoatWithActiveAsset(): array
{
    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Negombo Coastal 21',
        'slug' => 'negombo-coastal-21',
        'model_number' => 'NC-21',
        'is_active' => true,
        'is_published' => true,
    ]);
    $asset = BoatModelAsset::factory()->for($boat)->create([
        'asset_version' => '1.0.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
    ]);
    BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Hull',
        'mesh_names' => ['Hull_Main_Port', 'Hull_Main_Starboard'],
        'default_color' => '#126B9A',
        'is_customizable' => true,
        'is_active' => true,
    ]);

    return [$boat, $asset];
}

test('customer mobile authentication, webview launch, and customer notification endpoints are disabled', function () {
    [$boat] = createPublishedBoatWithActiveAsset();

    $this->postJson('/api/v1/auth/register', [])->assertNotFound();
    $this->postJson('/api/v1/auth/login', [])->assertNotFound();
    $this->getJson('/api/v1/auth/me')->assertNotFound();
    $this->postJson('/api/v1/mobile/webview-session', [])->assertNotFound();
    $this->get('/mobile/webview-launch?code=abc')->assertNotFound();
    $this->get("/mobile/boats/{$boat->slug}/customize")->assertNotFound();
    $this->getJson('/api/v1/notifications')->assertNotFound();
    $this->getJson('/api/v1/quotations')->assertNotFound();
    $this->getJson('/api/v1/orders')->assertNotFound();
});

test('prune expired command deletes expired drafts and unattached temporary assets while protecting yard saved designs and library logos', function () {
    Storage::fake('local');
    [$boat, $asset] = createPublishedBoatWithActiveAsset();
    $admin = User::factory()->admin()->create();
    $customer = Customer::factory()->create();

    $expiredDraft = BoatCustomizationDraft::factory()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'expires_at' => now()->subDays(2),
    ]);
    $activeDraft = BoatCustomizationDraft::factory()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'expires_at' => now()->addDays(10),
    ]);
    $permanentSavedDesign = BoatCustomizationDraft::factory()->create([
        'user_id' => $admin->id,
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'reference_number' => 'DES-2026-000123',
        'expires_at' => null,
    ]);

    Storage::disk('local')->put('customizations/temp/old-logo.png', 'old');
    Storage::disk('local')->put('customizations/requests/kept-logo.png', 'kept');
    Storage::disk('local')->put('customizations/library/yard-logo.png', 'library');

    $expiredTempAsset = CustomizationRequestAsset::factory()->create([
        'storage_disk' => 'local',
        'storage_path' => 'customizations/temp/old-logo.png',
        'draft_id' => null,
        'customization_request_id' => null,
        'is_library_logo' => false,
        'expires_at' => now()->subHours(5),
    ]);

    $libraryLogo = CustomizationRequestAsset::factory()->create([
        'storage_disk' => 'local',
        'storage_path' => 'customizations/library/yard-logo.png',
        'draft_id' => null,
        'customization_request_id' => null,
        'is_library_logo' => true,
        'expires_at' => null,
    ]);

    $req = CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
    ]);
    $attachedAsset = CustomizationRequestAsset::factory()->create([
        'storage_disk' => 'local',
        'storage_path' => 'customizations/requests/kept-logo.png',
        'customization_request_id' => $req->id,
        'expires_at' => now()->subHours(5),
    ]);

    $this->artisan('boatcraft:prune-expired')->assertSuccessful();

    expect(BoatCustomizationDraft::query()->find($expiredDraft->id))->toBeNull()
        ->and(BoatCustomizationDraft::query()->find($activeDraft->id))->not->toBeNull()
        ->and(BoatCustomizationDraft::query()->find($permanentSavedDesign->id))->not->toBeNull()
        ->and(CustomizationRequestAsset::query()->find($expiredTempAsset->id))->toBeNull()
        ->and(CustomizationRequestAsset::query()->find($libraryLogo->id))->not->toBeNull()
        ->and(CustomizationRequestAsset::query()->find($attachedAsset->id))->not->toBeNull();

    Storage::disk('local')->assertMissing('customizations/temp/old-logo.png');
    Storage::disk('local')->assertExists('customizations/requests/kept-logo.png');
    Storage::disk('local')->assertExists('customizations/library/yard-logo.png');
});

test('internal admin catalogue customization options resolve pattern and sticker image urls cleanly', function () {
    Sanctum::actingAs(User::factory()->admin()->create());
    [$boat, $asset] = createPublishedBoatWithActiveAsset();

    DesignPattern::query()->create([
        'name' => 'Coastline Wave',
        'code' => 'wave_custom',
        'description' => 'Coastal wave',
        'preview_image_path' => 'storage/patterns/wave-preview.png',
        'renderer_type' => 'procedural',
        'primary_default_color' => '#0891B2',
        'secondary_default_color' => '#FFFFFF',
        'accent_default_color' => '#F59E0B',
        'customizable_channels' => ['primary', 'secondary', 'accent'],
        'sort_order' => 1,
        'is_active' => true,
    ]);

    Sticker::query()->create([
        'name' => 'Marlin Emblem',
        'code' => 'marlin_emblem',
        'category' => 'fish',
        'image_path' => 'storage/stickers/marlin.svg',
        'default_scale' => 1.0,
        'default_rotation' => 0,
        'supports_color_customization' => true,
        'sort_order' => 1,
        'is_active' => true,
    ]);

    $response = $this->getJson("/api/v1/boat-models/{$boat->slug}/customization-options");
    $response->assertOk()
        ->assertJsonPath('data.asset.glb_url', url('/models/boats/fishing_boat_prototype.glb'))
        ->assertJsonPath('data.design_patterns.0.preview_image_url', url('/storage/patterns/wave-preview.png'))
        ->assertJsonPath('data.stickers.0.image_url', url('/storage/stickers/marlin.svg'));
});
