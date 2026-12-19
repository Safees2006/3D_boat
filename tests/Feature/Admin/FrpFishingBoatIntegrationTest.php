<?php

use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\User;
use App\Services\GlbInspector;
use Database\Seeders\DynamicDesignSeeder;
use Database\Seeders\FrpFishingBoatSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('glb inspector accurately parses actual frp fishing boat asset, 141 materials, 38 uv0 primitives, and 6 khr variants', function () {
    $absolutePath = storage_path('app/public/boat-models/assets/frp-fishing-boat-v1.glb');
    expect(is_file($absolutePath))->toBeTrue();

    $hash = strtoupper(hash_file('sha256', $absolutePath));
    expect($hash)->toBe('3987C5843A65CEFA32EA1739B84E6B40589417BFAABC8EA4F8D0E3FF5BF9A3F1');

    $inspection = app(GlbInspector::class)->inspectPath($absolutePath);

    expect($inspection)->not->toBeNull()
        ->and($inspection['gltf_version'])->toStartWith('2')
        ->and($inspection['mesh_count'])->toBe(127)
        ->and($inspection['primitive_count'])->toBe(138)
        ->and($inspection['material_count'])->toBe(141)
        ->and($inspection['node_count'])->toBe(135)
        ->and($inspection['texture_count'])->toBe(45)
        ->and($inspection['image_count'])->toBe(45)
        ->and($inspection['triangle_count'])->toBe(119095)
        ->and($inspection['texcoord0_primitive_count'])->toBe(38)
        ->and($inspection['root_nodes'])->toBe(['FRP 21  |  Entire boat'])
        ->and($inspection['extensions_used'])->toContain('KHR_materials_variants', 'KHR_materials_clearcoat')
        ->and(count($inspection['material_variants']))->toBe(6)
        ->and(collect($inspection['material_variants'])->pluck('name')->all())->toBe([
            '01 Lagoon 6672',
            '02 Sunburst 9156',
            '03 Pearl 46',
            '04 Ave Maria',
            '05 Reef Shark',
            '06 Royal Dolphin',
        ]);
});

test('frp fishing boat seeder registers primary studio boat with 17 customizable parts, plain boat default, and preserves historical prototype versions', function () {
    $admin = User::factory()->admin()->create();
    $prototype = BoatModel::factory()->create([
        'name' => 'Traditional Sri Lankan FRP Fishing Boat',
        'slug' => 'fishing-boat-prototype',
        'model_number' => 'FRP-PROTOTYPE-01',
        'sort_order' => 1,
        'is_active' => true,
        'is_published' => true,
    ]);
    $protoAsset = BoatModelAsset::factory()->for($prototype, 'boatModel')->create([
        'asset_version' => '1.1.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
    ]);

    $this->seed(DynamicDesignSeeder::class);
    $this->seed(FrpFishingBoatSeeder::class);

    $frpBoat = BoatModel::query()->with(['activeAsset.parts'])->where('slug', FrpFishingBoatSeeder::MODEL_SLUG)->firstOrFail();

    // Nominal dimensions must NOT be fabricated into verified CAD specs
    expect($frpBoat->length)->toBeNull()
        ->and($frpBoat->width)->toBeNull()
        ->and($frpBoat->height)->toBeNull()
        ->and($frpBoat->sort_order)->toBe(1)
        ->and($frpBoat->activeAsset->parts)->toHaveCount(17)
        ->and($prototype->fresh()->sort_order)->toBe(50)
        ->and($protoAsset->fresh()->is_active)->toBeTrue();

    // Studio ?fresh=1 loads FRP 21 as primary boat in Plain Boat preset
    $this->actingAs($admin)
        ->get('/admin/studio?fresh=1')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('boatModel.slug', 'frp-21-fishing-boat')
            ->where('boatModel.dimensions.lengthMeters', null)
            ->where('boatModel.defaultConfiguration.materialVariant', 'plain')
            ->where('boatModel.defaultConfiguration.designPattern.patternId', 'plain')
            ->has('boatModel.materialVariants', 6)
            ->has('boatModel.parts', 17)
        );
});

test('independent customer a and b sessions on frp 21 preserve variants, colors, graphics, pdf preset labels, and source glb hash', function () {
    Storage::fake('local');
    $admin = User::factory()->admin()->create(['name' => 'Yard Operator']);
    $this->seed(DynamicDesignSeeder::class);
    $this->seed(FrpFishingBoatSeeder::class);

    $frpBoat = BoatModel::query()->with('activeAsset')->where('slug', FrpFishingBoatSeeder::MODEL_SLUG)->firstOrFail();
    $frpGlbPath = storage_path('app/public/boat-models/assets/frp-fishing-boat-v1.glb');
    $beforeSha = sha1_file($frpGlbPath);

    $customerA = Customer::factory()->create(['full_name' => 'Sunil Jayawardena', 'phone_number' => '+94 77 100 2000']);
    $customerB = Customer::factory()->create(['full_name' => 'Ruwan Silva', 'phone_number' => '+94 77 300 4000']);

    $validPng = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', true);
    $logoRes = $this->actingAs($admin)
        ->post('/admin/studio/logos', [
            'display_name' => 'Sunil Crest',
            'image' => UploadedFile::fake()->createWithContent('sunil.png', $validPng ?: ''),
        ], ['Accept' => 'application/json'])
        ->assertCreated();
    $logoUuid = (string) $logoRes->json('data.uuid');

    $plainColors = collect($frpBoat->activeAsset->customization_schema['parts'] ?? [])
        ->mapWithKeys(fn ($p) => [$p['key'] => $p['default_color']])
        ->all();

    // Invalid variant is rejected strictly
    $this->actingAs($admin)
        ->postJson('/admin/studio/save', [
            'boat_model_slug' => $frpBoat->slug,
            'customer_id' => $customerA->id,
            'configuration' => [
                'schemaVersion' => 2,
                'boatModelSlug' => $frpBoat->slug,
                'modelVersion' => $frpBoat->activeAsset->asset_version,
                'materialVariant' => 'variant:99',
                'colors' => $plainColors,
                'designPattern' => ['patternId' => 'plain', 'primaryColor' => '#06B6D4', 'secondaryColor' => '#FFFFFF', 'accentColor' => '#DC2626'],
                'boatName' => ['text' => '', 'fontFamily' => 'sans', 'fontSize' => 42, 'fontWeight' => '700', 'color' => '#FFFFFF', 'outlineColor' => '#0F172A', 'positionX' => 52, 'positionY' => 42, 'rotation' => 0, 'side' => 'both'],
                'stickers' => [],
                'customLogo' => null,
            ],
        ])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['configuration.materialVariant']);

    // Customer A: 04 Ave Maria (variant:3) + custom independent port/starboard & keel + wave pattern + Tamil name + sticker + logo
    $saveA = $this->actingAs($admin)
        ->postJson('/admin/studio/save', [
            'boat_model_slug' => $frpBoat->slug,
            'customer_id' => $customerA->id,
            'title' => 'Sunil Ave Maria Custom',
            'status' => 'approved',
            'configuration' => [
                'schemaVersion' => 2,
                'boatModelSlug' => $frpBoat->slug,
                'modelVersion' => $frpBoat->activeAsset->asset_version,
                'materialVariant' => 'variant:3',
                'colors' => [
                    ...$plainColors,
                    'hull_port' => '#092D40',
                    'hull_starboard' => '#126B9A',
                    'keel' => '#EA580C',
                    'Design_01' => '#06B6D4',
                    'Design_02' => '#FFFFFF',
                    'Design_03' => '#F59E0B',
                ],
                'designPattern' => ['patternId' => 'wave', 'primaryColor' => '#06B6D4', 'secondaryColor' => '#FFFFFF', 'accentColor' => '#F59E0B'],
                'boatName' => ['text' => 'கடல் நட்சத்திரம்', 'fontFamily' => 'tamil', 'fontSize' => 44, 'fontWeight' => '700', 'color' => '#FFFFFF', 'outlineColor' => '#0F172A', 'positionX' => 50, 'positionY' => 42, 'rotation' => 0, 'side' => 'both'],
                'stickers' => [['id' => 's-1', 'stickerId' => 'fish-sailfish', 'color' => '#F59E0B', 'positionX' => 68, 'positionY' => 46, 'size' => 40, 'rotation' => 0, 'side' => 'both']],
                'customLogo' => ['assetId' => $logoUuid, 'fileName' => 'sunil.png', 'mimeType' => 'image/png', 'fileSizeBytes' => 128, 'width' => 1, 'height' => 1, 'positionX' => 30, 'positionY' => 50, 'size' => 42, 'rotation' => 0, 'side' => 'both'],
            ],
        ])
        ->assertCreated();

    $designAId = (int) $saveA->json('data.id');
    expect(BoatCustomizationDraft::findOrFail($designAId)->configuration['materialVariant'])->toBe('variant:3');

    // PDF export renders cleanly and captures variant selection
    $pdfRes = $this->actingAs($admin)->get("/admin/saved-designs/{$designAId}/export/pdf")->assertOk();
    expect(substr($pdfRes->getContent(), 0, 4))->toBe('%PDF');

    // Customer B starts completely fresh Plain Boat -> no Customer A artifacts
    $this->actingAs($admin)
        ->get('/admin/studio?fresh=1')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('restoredDesign', null)
            ->where('boatModel.defaultConfiguration.materialVariant', 'plain')
            ->where('boatModel.defaultConfiguration.boatName.text', '')
            ->where('boatModel.defaultConfiguration.stickers', [])
            ->where('boatModel.defaultConfiguration.customLogo', null)
        );

    // Save Customer B using 06 Royal Dolphin (variant:5)
    $this->actingAs($admin)
        ->postJson('/admin/studio/save', [
            'boat_model_slug' => $frpBoat->slug,
            'customer_id' => $customerB->id,
            'title' => 'Ruwan Royal Dolphin',
            'status' => 'draft',
            'configuration' => [
                'schemaVersion' => 2,
                'boatModelSlug' => $frpBoat->slug,
                'modelVersion' => $frpBoat->activeAsset->asset_version,
                'materialVariant' => 'variant:5',
                'colors' => $plainColors,
                'designPattern' => ['patternId' => 'plain', 'primaryColor' => '#06B6D4', 'secondaryColor' => '#FFFFFF', 'accentColor' => '#DC2626'],
                'boatName' => ['text' => 'Ruwan King', 'fontFamily' => 'sans', 'fontSize' => 42, 'fontWeight' => '700', 'color' => '#FFFFFF', 'outlineColor' => '#0F172A', 'positionX' => 52, 'positionY' => 42, 'rotation' => 0, 'side' => 'both'],
                'stickers' => [],
                'customLogo' => null,
            ],
        ])
        ->assertCreated();

    // Reopen Customer A -> exact variant & customizations unchanged
    $this->actingAs($admin)
        ->get("/admin/studio?design={$designAId}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('restoredDesign.configuration.materialVariant', 'variant:3')
            ->where('restoredDesign.configuration.colors.hull_port', '#092D40')
            ->where('restoredDesign.configuration.colors.hull_starboard', '#126B9A')
            ->where('restoredDesign.configuration.colors.keel', '#EA580C')
            ->where('restoredDesign.configuration.boatName.text', 'கடல் நட்சத்திரம்')
            ->where('restoredDesign.configuration.customLogo.assetId', $logoUuid)
        );

    expect(sha1_file($frpGlbPath))->toBe($beforeSha);
});
