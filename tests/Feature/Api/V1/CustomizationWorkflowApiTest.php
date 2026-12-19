<?php

use App\Enums\CustomizationAssetType;
use App\Enums\CustomizationRequestStatus;
use App\Models\BoatCategory;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestAsset;
use App\Models\User;
use App\Services\CustomizationAssetService;
use App\Services\RequestReferenceGenerator;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function apiPngBytes(): string
{
    $pngSignature = "\x89PNG\r\n\x1a\n";

    $chunk = function (string $type, string $data): string {
        return pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
    };

    $ihdr = pack('N2C5', 16, 16, 8, 2, 0, 0, 0);
    $idat = gzcompress(str_repeat("\x00".str_repeat("\x08\x91\xb2", 16), 16));

    return $pngSignature
        .$chunk('IHDR', $ihdr)
        .$chunk('IDAT', $idat)
        .$chunk('IEND', '');
}

function apiJpegBytes(): string
{
    return (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));
}

/**
 * @return array<string, mixed>
 */
function apiSampleConfiguration(string $slug, string $modelVersion = '1.0.0-prototype'): array
{
    return [
        'schemaVersion' => 2,
        'boatModelSlug' => $slug,
        'modelVersion' => $modelVersion,
        'colors' => [
            'Hull_Main' => '#2563EB',
            'Hull_Bottom' => '#172554',
            'Interior' => '#4EACE5',
            'Bow' => '#FFFFFF',
            'Stern' => '#2563EB',
            'Gunwale' => '#FFFFFF',
            'Rubber_Beading' => '#181C21',
            'Design_01' => '#06B6D4',
            'Design_02' => '#FFFFFF',
            'Design_03' => '#DC2626',
        ],
        'designPattern' => [
            'patternId' => 'classic_stripe',
            'primaryColor' => '#06B6D4',
            'secondaryColor' => '#FFFFFF',
            'accentColor' => '#DC2626',
        ],
        'boatName' => [
            'text' => 'மீனவர் நண்பன்',
            'fontFamily' => 'tamil',
            'fontSize' => 40,
            'fontWeight' => '700',
            'color' => '#FFFFFF',
            'outlineColor' => '#092D40',
            'positionX' => 50,
            'positionY' => 44,
            'rotation' => 0,
            'side' => 'both',
        ],
        'stickers' => [],
        'customLogo' => null,
    ];
}

function seedApiBoat(string $slug = 'ceylon-offshore-21'): BoatModel
{
    $category = BoatCategory::factory()->create(['slug' => 'cat-'.uniqid()]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Ceylon Offshore 21',
        'slug' => $slug,
        'model_number' => 'CO-21',
    ]);
    BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0-prototype',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
    ]);

    return $boat;
}

test('public customer and mobile customization api endpoints are disabled', function () {
    $this->postJson('/api/customization-assets', [])->assertNotFound();
    $this->postJson('/api/customization-drafts', [])->assertNotFound();
    $this->postJson('/api/v1/customization-drafts', [])->assertNotFound();
    $this->getJson('/api/v1/customization-drafts/1')->assertNotFound();
    $this->postJson('/api/v1/customization-requests', [])->assertNotFound();
    $this->getJson('/api/customization-requests')->assertNotFound();
    $this->getJson('/api/customization-requests/BC-2026-000001')->assertNotFound();
});

test('studio logo upload rejects spoofed non-image uploads and stores valid png cleanly', function () {
    Storage::fake('local');
    $admin = User::factory()->admin()->create();

    $spoofed = UploadedFile::fake()->createWithContent('fake.png', 'this-is-plain-text-not-a-png');

    $this->actingAs($admin)->post('/admin/studio/logos', [
        'image' => $spoofed,
        'display_name' => 'Spoofed Emblem',
    ], ['Accept' => 'application/json'])
        ->assertUnprocessable();

    $validLogo = UploadedFile::fake()->createWithContent('fleet-logo.png', apiPngBytes());

    $response = $this->actingAs($admin)->post('/admin/studio/logos', [
        'image' => $validLogo,
        'display_name' => 'Fleet Logo',
    ], ['Accept' => 'application/json']);

    $response->assertCreated()
        ->assertJsonPath('data.mimeType', 'image/png')
        ->assertJsonPath('data.assetType', 'custom_logo');
});

test('request reference generator produces sequential concurrency-safe numbers and expired temp assets are pruned', function () {
    Storage::fake('local');

    $generator = app(RequestReferenceGenerator::class);
    $first = $generator->next(2026);
    $second = $generator->next(2026);
    $third = $generator->next(2026);

    expect($first)->toBe('BC-2026-000001');
    expect($second)->toBe('BC-2026-000002');
    expect($third)->toBe('BC-2026-000003');

    Storage::disk('local')->put('customization-assets/logos/expired.png', apiPngBytes());
    Storage::disk('local')->put('customization-assets/logos/active.png', apiPngBytes());

    $expiredAsset = CustomizationRequestAsset::factory()->create([
        'storage_path' => 'customization-assets/logos/expired.png',
        'draft_id' => null,
        'customization_request_id' => null,
        'expires_at' => now()->subHour(),
    ]);

    $activeAsset = CustomizationRequestAsset::factory()->create([
        'storage_path' => 'customization-assets/logos/active.png',
        'draft_id' => null,
        'customization_request_id' => null,
        'expires_at' => now()->addHours(12),
    ]);

    $pruned = app(CustomizationAssetService::class)->pruneExpiredTemporaryAssets();

    expect($pruned)->toBe(1);
    expect(CustomizationRequestAsset::find($expiredAsset->id))->toBeNull();
    expect(CustomizationRequestAsset::find($activeAsset->id))->not->toBeNull();
    Storage::disk('local')->assertMissing('customization-assets/logos/expired.png');
    Storage::disk('local')->assertExists('customization-assets/logos/active.png');
});
