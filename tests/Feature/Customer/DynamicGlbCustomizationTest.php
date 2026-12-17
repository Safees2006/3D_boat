<?php

use App\Enums\CustomizationRequestStatus;
use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Models\User;
use App\Services\Admin\AdminBoatPartService;
use Illuminate\Http\UploadedFile;

test('auto-detect seeds all 10 customizable boat & design parts on v1.1.0-named GLB meshes', function () {
    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->create([
        'boat_category_id' => $category->id,
        'name' => 'Kalmunei Trawler 18',
        'slug' => 'kalmunei-trawler-18',
        'model_number' => 'KT-18',
        'is_active' => true,
        'is_published' => true,
    ]);

    $meshes = collect([
        ['name' => 'Main_Hull_Port', 'materials' => ['Hull_Blue']],
        ['name' => 'Main_Hull_Starboard', 'materials' => ['Hull_Blue']],
        ['name' => 'Transom_Blue', 'materials' => ['Hull_Blue']],
        ['name' => 'Lower_Hull_Port', 'materials' => ['Keel_Navy']],
        ['name' => 'Lower_Hull_Starboard', 'materials' => ['Keel_Navy']],
        ['name' => 'Transom_Lower', 'materials' => ['Keel_Navy']],
        ['name' => 'Interior_Wall_Port', 'materials' => ['Interior_White']],
        ['name' => 'Interior_Floor', 'materials' => ['Floor_OffWhite']],
        ['name' => 'Transom_Interior', 'materials' => ['Interior_White']],
        ['name' => 'Foredeck_White', 'materials' => ['Fiberglass_White']],
        ['name' => 'Transom_White', 'materials' => ['Fiberglass_White']],
        ['name' => 'Gunwale_Port', 'materials' => ['Fiberglass_White']],
        ['name' => 'White_Topside_Port', 'materials' => ['Fiberglass_White']],
        ['name' => 'Black_Perimeter_Rub_Rail', 'materials' => ['Rub_Rail_Black']],
        ['name' => 'Stern_Motor_Mount_Plate', 'materials' => ['Rub_Rail_Black']],
        ['name' => 'Accent_Cyan_Port', 'materials' => ['Stripe_Cyan']],
        ['name' => 'Accent_White_Port', 'materials' => ['Stripe_White']],
        ['name' => 'Accent_Red_Port', 'materials' => ['Stripe_Red']],
    ])->map(fn ($m, $idx) => [
        'index' => $idx,
        'name' => $m['name'],
        'meshName' => $m['name'],
        'nodeNames' => [$m['name']],
        'materials' => $m['materials'],
        'primitiveCount' => 1,
        'hasUv0' => false,
        'hasUv1' => false,
    ])->all();

    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.1.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'inspection_metadata' => [
            'gltf_version' => '2.0',
            'mesh_count' => count($meshes),
            'material_count' => 8,
            'has_uv_map' => false,
            'meshes' => $meshes,
        ],
        'is_active' => true,
    ]);

    $created = app(AdminBoatPartService::class)->seedDetectedGroups($asset);
    expect($created)->toBe(10);

    $parts = BoatPart::query()->where('boat_model_asset_id', $asset->id)->get()->keyBy('part_key');
    expect($parts->keys()->all())->toContain(
        'Hull_Main',
        'Hull_Bottom',
        'Interior',
        'Bow',
        'Stern',
        'Gunwale',
        'Rubber_Beading',
        'Design_01',
        'Design_02',
        'Design_03',
    );
    expect($parts['Hull_Main']->mesh_names)->toContain('Main_Hull_Port', 'Main_Hull_Starboard', 'Transom_Blue');
    expect($parts['Rubber_Beading']->mesh_names)->toContain('Black_Perimeter_Rub_Rail', 'Stern_Motor_Mount_Plate');
    expect($parts['Design_01']->mesh_names)->toContain('Accent_Cyan_Port');
});

test('full customization workflow supports dynamic parts, design colours, multilingual names, stickers, logos, drafts, and admin review', function () {
    $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'is_active' => true]);
    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->create([
        'boat_category_id' => $category->id,
        'name' => 'Galle Multi-Day 18',
        'slug' => 'galle-multi-day-18',
        'model_number' => 'GM-18',
        'thumbnail_path' => 'images/boats/fishing-boat-prototype-main.jpg',
        'is_active' => true,
        'is_published' => true,
    ]);

    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.1.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'scale' => 1.0,
        'orientation' => ['rotationX' => 0, 'rotationY' => 10, 'rotationZ' => 0],
        'is_active' => true,
    ]);

    // Map structural parts without explicit Design_01..03 BoatPart rows (like partial admin mappings)
    BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Body',
        'mesh_names' => ['Main_Hull_Port', 'Main_Hull_Starboard'],
        'default_color' => '#2563EB',
        'is_active' => true,
    ]);
    BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Bottom',
        'display_name' => 'Bottom Hull',
        'mesh_names' => ['Lower_Hull_Port', 'Lower_Hull_Starboard'],
        'default_color' => '#172554',
        'is_active' => true,
    ]);
    BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Interior',
        'display_name' => 'Interior',
        'mesh_names' => ['Interior_Wall_Port', 'Interior_Wall_Starboard'],
        'default_color' => '#4EACE5',
        'is_active' => true,
    ]);
    app(AdminBoatPartService::class)->syncAssetCustomizationSchema($asset);

    DesignPattern::factory()->create(['code' => 'wave', 'name' => 'Wave Design', 'is_active' => true]);
    Sticker::factory()->create(['code' => 'fish-sailfish', 'name' => 'Sailfish Crest', 'is_active' => true]);
    Sticker::factory()->create(['code' => 'anchor-classic', 'name' => 'Classic Anchor', 'is_active' => true]);

    // 1. Upload private logo asset (valid 16x16 PNG without relying on PHP GD)
    $pngChunk = fn (string $type, string $data): string => pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
    $pngBytes = "\x89PNG\r\n\x1a\n"
        .$pngChunk('IHDR', pack('N2C5', 16, 16, 8, 2, 0, 0, 0))
        .$pngChunk('IDAT', gzcompress(str_repeat("\x00".str_repeat("\x12\x6b\x9a", 16), 16)))
        .$pngChunk('IEND', '');
    $logoFile = UploadedFile::fake()->createWithContent('fleet-crest.png', $pngBytes);
    $assetRes = $this->postJson('/api/customization-assets', [
        'file' => $logoFile,
        'asset_type' => 'custom_logo',
    ])->assertCreated();
    $logoUuid = $assetRes->json('data.asset.uuid');
    $guestToken = $assetRes->json('data.guest_token');

    $config = [
        'schemaVersion' => 2,
        'boatModelSlug' => $boat->slug,
        'modelVersion' => '1.1.0',
        'colors' => [
            'Hull_Main' => '#DC2626',
            'Hull_Bottom' => '#0F172A',
            'Interior' => '#F1F5F9',
            'Design_01' => '#EAB308',
            'Design_02' => '#FFFFFF',
            'Design_03' => '#06B6D4',
        ],
        'designPattern' => [
            'patternId' => 'wave',
            'primaryColor' => '#EAB308',
            'secondaryColor' => '#FFFFFF',
            'accentColor' => '#06B6D4',
        ],
        'boatName' => [
            'text' => 'සමුද්‍ර රැජින',
            'fontFamily' => 'sinhala',
            'fontSize' => 44,
            'fontWeight' => '700',
            'color' => '#FFFFFF',
            'outlineColor' => '#0F172A',
            'positionX' => 56,
            'positionY' => 48,
            'rotation' => 5,
            'side' => 'both',
        ],
        'stickers' => [
            ['id' => 'stk-1', 'stickerId' => 'fish-sailfish', 'color' => '#FFFFFF', 'positionX' => 30, 'positionY' => 48, 'size' => 45, 'rotation' => 0, 'side' => 'both'],
            ['id' => 'stk-2', 'stickerId' => 'anchor-classic', 'color' => '#EAB308', 'positionX' => 75, 'positionY' => 52, 'size' => 38, 'rotation' => -10, 'side' => 'left'],
        ],
        'customLogo' => [
            'assetId' => $logoUuid,
            'fileName' => 'fleet-crest.png',
            'mimeType' => 'image/png',
            'fileSizeBytes' => 1024,
            'width' => 256,
            'height' => 256,
            'positionX' => 20,
            'positionY' => 55,
            'size' => 42,
            'rotation' => 0,
            'side' => 'both',
        ],
    ];

    // 2. Save & restore draft
    $draftRes = $this->withHeaders(['X-Guest-Token' => $guestToken])
        ->postJson('/api/customization-drafts', [
            'boat_model_slug' => $boat->slug,
            'title' => 'Sinhala Wave Design',
            'configuration' => $config,
        ])
        ->assertCreated();

    $draftId = $draftRes->json('data.draft.id');
    $draftToken = $draftRes->json('data.guest_token');

    $this->withHeaders(['X-Guest-Token' => $draftToken])
        ->getJson("/api/customization-drafts/{$draftId}")
        ->assertOk()
        ->assertJsonPath('data.draft.configuration.colors.Hull_Main', '#DC2626')
        ->assertJsonPath('data.draft.configuration.boatName.text', 'සමුද්‍ර රැජින')
        ->assertJsonCount(2, 'data.draft.configuration.stickers');

    // 3. Submit request & inspect in Admin (verifying parts & historical orientation are included)
    $submitRes = $this->withHeaders(['X-Guest-Token' => $draftToken])
        ->postJson('/api/customization-requests', [
            'boat_model_slug' => $boat->slug,
            'source_draft_id' => $draftId,
            'confirmed' => true,
            'customer' => [
                'full_name' => 'Kamal Perera',
                'phone_number' => '+94771234567',
            ],
            'configuration' => $config,
        ])
        ->assertCreated();

    $reference = $submitRes->json('data.request.reference_number');

    $this->actingAs($admin)
        ->get("/admin/customization-requests/{$reference}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->where('requestDetail.modelVersion', '1.1.0')
            ->where('requestDetail.configuratorModel.assetOrientation.rotationY', 10)
            ->has('requestDetail.configuratorModel.parts', 3)
            ->where('requestDetail.configuration.designPattern.patternId', 'wave')
            ->where('requestDetail.configuration.boatName.text', 'සමුද්‍ර රැජින')
            ->has('requestDetail.configuration.stickers', 2)
        );
});
