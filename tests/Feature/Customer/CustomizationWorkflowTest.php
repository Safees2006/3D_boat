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
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Inertia\Testing\AssertableInertia as Assert;

function workflowPngBytes(): string
{
    $pngSignature = "\x89PNG\r\n\x1a\n";

    $chunk = function (string $type, string $data): string {
        return pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
    };

    $ihdr = pack('N2C5', 16, 16, 8, 2, 0, 0, 0);
    $idat = gzcompress(str_repeat("\x00".str_repeat("\x12\x6b\x9a", 16), 16));

    return $pngSignature
        .$chunk('IHDR', $ihdr)
        .$chunk('IDAT', $idat)
        .$chunk('IEND', '');
}

function workflowJpegBytes(): string
{
    return (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));
}

/**
 * @return array<string, mixed>
 */
function workflowValidConfiguration(
    string $slug,
    string $modelVersion = '1.0.0-prototype',
    ?string $logoAssetUuid = null,
): array {
    return [
        'schemaVersion' => 2,
        'boatModelSlug' => $slug,
        'modelVersion' => $modelVersion,
        'colors' => [
            'Hull_Main' => '#126B9A',
            'Hull_Bottom' => '#092D40',
            'Interior' => '#F4F7FA',
            'Bow' => '#FFFFFF',
            'Stern' => '#126B9A',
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
            'text' => 'Lanka Star',
            'fontFamily' => 'display',
            'fontSize' => 42,
            'fontWeight' => '700',
            'color' => '#FFFFFF',
            'outlineColor' => '#092D40',
            'positionX' => 52,
            'positionY' => 42,
            'rotation' => 0,
            'side' => 'both',
        ],
        'stickers' => [
            [
                'id' => 'stk-1',
                'stickerId' => 'fish-sailfish',
                'color' => '#F59E0B',
                'positionX' => 68,
                'positionY' => 48,
                'size' => 40,
                'rotation' => 0,
                'side' => 'both',
            ],
        ],
        'customLogo' => $logoAssetUuid === null ? null : [
            'assetId' => $logoAssetUuid,
            'fileName' => 'yard-emblem.png',
            'mimeType' => 'image/png',
            'fileSizeBytes' => strlen(workflowPngBytes()),
            'width' => 1,
            'height' => 1,
            'positionX' => 30,
            'positionY' => 50,
            'size' => 35,
            'rotation' => 0,
            'side' => 'both',
        ],
    ];
}

function createPublishedBoatWithAsset(string $slug = 'lanka-day-boat-19', ?string $modelNumber = null): array
{
    $category = BoatCategory::factory()->create(['name' => 'Day Boats', 'slug' => 'day-boats-'.uniqid()]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Lanka Day Boat 19',
        'slug' => $slug,
        'model_number' => $modelNumber ?? 'LDB-'.strtoupper(substr(md5($slug), 0, 6)),
    ]);
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0-prototype',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
    ]);

    return [$boat, $asset];
}

test('public customer customization workflow endpoints are disabled', function () {
    $this->get('/saved-designs')->assertNotFound();
    $this->postJson('/web/customization-drafts', [])->assertNotFound();
    $this->postJson('/web/customization-assets', [])->assertNotFound();
    $this->postJson('/web/customization-requests', [])->assertNotFound();
    $this->get('/customization-requests/BC-2026-000001/confirmation')->assertNotFound();
    $this->get('/customization-requests/BC-2026-000001/pdf')->assertNotFound();
    $this->get('/customization-assets/sample-uuid')->assertNotFound();
});

test('saved design restores original historical asset version and handles wrong boat or missing asset safely', function () {
    $admin = User::factory()->admin()->create();
    [$boat, $v1Asset] = createPublishedBoatWithAsset('versioned-boat');
    [$otherBoat] = createPublishedBoatWithAsset('other-boat');

    $design = BoatCustomizationDraft::factory()
        ->for($admin, 'user')
        ->for($boat, 'boatModel')
        ->for($v1Asset, 'boatModelAsset')
        ->create([
            'reference_number' => 'DES-2026-000001',
            'model_version' => '1.0.0-prototype',
            'access_token_hash' => null,
            'configuration' => workflowValidConfiguration($boat->slug, '1.0.0-prototype'),
        ]);

    // Publish a newer asset version and mark v1 inactive
    $v1Asset->update(['is_active' => false]);
    BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '2.0.0-hull-rev',
        'glb_path' => 'models/boats/fishing_boat_v2.glb',
        'is_active' => true,
    ]);

    // Restoring the saved design in Studio loads its exact 1.0.0-prototype asset version
    $this->actingAs($admin)
        ->get("/admin/studio?design={$design->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('restoreError', null)
            ->where('boatModel.modelVersion', '1.0.0-prototype')
            ->where('boatModel.modelUrl', '/models/boats/fishing_boat_prototype.glb')
        );

    // Restoring design against a different boat model shows a clear incompatibility error
    $this->actingAs($admin)
        ->get("/admin/studio?boat={$otherBoat->slug}&design={$design->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('restoredDesign', null)
            ->where('restoreError', fn ($error) => is_string($error) && str_contains($error, 'different boat model'))
        );

    // Unavailable asset path is reported gracefully
    $v1Asset->update(['glb_path' => '']);

    $this->actingAs($admin)
        ->get("/admin/studio?design={$design->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('boatModel.assetAvailable', false)
            ->where('restoreError', fn ($error) => is_string($error) && str_contains($error, 'unavailable'))
        );
});

test('studio save enforces strict customer and customization validation', function () {
    $admin = User::factory()->admin()->create();
    [$boat] = createPublishedBoatWithAsset('validation-boat');

    $badHex = workflowValidConfiguration($boat->slug);
    $badHex['colors']['Hull_Main'] = 'not-a-hex';
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => $badHex,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.colors.Hull_Main']);

    $badPattern = workflowValidConfiguration($boat->slug);
    $badPattern['designPattern']['patternId'] = 'invalid-pattern';
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => $badPattern,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.designPattern.patternId']);

    $badSticker = workflowValidConfiguration($boat->slug);
    $badSticker['stickers'][0]['stickerId'] = 'unknown-sticker';
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => $badSticker,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.stickers.0.stickerId']);

    $badLogo = workflowValidConfiguration($boat->slug);
    $badLogo['customLogo'] = [
        'assetId' => 'blob:https://example.com/123',
        'fileName' => 'logo.png',
    ];
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => $badLogo,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.customLogo.assetId']);
});
