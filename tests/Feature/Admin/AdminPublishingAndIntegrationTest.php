<?php

use App\Models\BoatCategory;
use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\Color;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\DesignPattern;
use App\Models\Sticker;
use App\Models\User;
use Laravel\Sanctum\Sanctum;

function p79Admin(): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
    ]);
}

function p79SampleConfiguration(string $slug, string $version, array $overrides = []): array
{
    $base = [
        'schemaVersion' => 2,
        'boatModelSlug' => $slug,
        'modelVersion' => $version,
        'colors' => [
            'Hull_Main' => '#2563EB',
            'Hull_Bottom' => '#172554',
            'Interior' => '#4EACE5',
        ],
        'designPattern' => [
            'patternId' => 'classic_stripe',
            'primaryColor' => '#06B6D4',
            'secondaryColor' => '#FFFFFF',
            'accentColor' => '#DC2626',
        ],
        'boatName' => [
            'text' => 'Lanka Star',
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

    foreach ($overrides as $key => $val) {
        if ($key === 'colors' || $key === 'stickers') {
            $base[$key] = $val;
        } elseif (is_array($val) && isset($base[$key]) && is_array($base[$key])) {
            $base[$key] = array_replace_recursive($base[$key], $val);
        } else {
            $base[$key] = $val;
        }
    }

    return $base;
}

test('admin publish readiness check enforces complete boat, glb, part mapping, uv compatibility, and preview rules', function () {
    $admin = p79Admin();
    $customer = User::factory()->create();

    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->create([
        'boat_category_id' => $category->id,
        'name' => 'Negombo Coastal 22',
        'slug' => 'negombo-coastal-22',
        'model_number' => 'NC-22',
        'thumbnail_path' => null,
        'is_active' => true,
        'is_published' => false,
    ]);

    // Unauthorized access check
    Sanctum::actingAs($customer);
    $this->getJson("/api/admin/boat-models/{$boat->id}/publish-check")->assertForbidden();

    // Admin sees failing checklist items before GLB, parts, or thumbnail exist
    Sanctum::actingAs($admin);
    $this->getJson("/api/v1/admin/boat-models/{$boat->id}/publish-check")
        ->assertOk()
        ->assertJsonPath('data.checklist.is_ready', false);

    $this->patchJson("/api/admin/boat-models/{$boat->id}/publish", ['is_published' => true])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['is_published']);

    // Attach valid GLB asset + parts + preview thumbnail
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'inspection_metadata' => ['has_uv_map' => false],
        'customization_schema' => [
            'default_colors' => ['Hull_Main' => '#2563EB'],
            'parts' => [['key' => 'Hull_Main', 'label' => 'Main Body', 'meshes' => ['Hull_Main_Port']]],
        ],
        'is_active' => true,
    ]);

    BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Body',
        'mesh_names' => ['Hull_Main_Port'],
        'default_color' => '#2563EB',
        'is_active' => true,
    ]);

    $boat->update(['thumbnail_path' => 'images/boats/fishing-boat-prototype-main.jpg']);

    // Assign an incompatible UV mask pattern to block publishing until removed
    $uvPattern = DesignPattern::factory()->create([
        'code' => 'uv_only_band',
        'name' => 'UV Band',
        'renderer_type' => 'uv_mask',
        'mask_image_path' => 'images/boats/fishing-boat-prototype-side.jpg',
        'is_active' => true,
    ]);
    $boat->designPatterns()->attach($uvPattern->id, ['boat_model_asset_id' => $asset->id]);

    $this->patchJson("/api/admin/boat-models/{$boat->id}/publish", ['is_published' => true])
        ->assertUnprocessable()
        ->assertJsonValidationErrors(['is_published']);

    // Replace with compatible procedural pattern and publish
    $boat->designPatterns()->detach($uvPattern->id);
    $procedural = DesignPattern::factory()->create(['code' => 'classic_stripe', 'is_active' => true]);
    $boat->designPatterns()->attach($procedural->id, ['boat_model_asset_id' => $asset->id]);

    $this->getJson("/api/admin/boat-models/{$boat->id}/publish-check")
        ->assertOk()
        ->assertJsonPath('data.checklist.is_ready', true);

    $this->patchJson("/api/admin/boat-models/{$boat->id}/publish", ['is_published' => true])
        ->assertOk()
        ->assertJsonPath('data.boat_model.is_published', true);
});

test('published boat exposes dynamic parts, approved swatches, patterns, stickers, and defaults across web and mobile apis', function () {
    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->create([
        'boat_category_id' => $category->id,
        'name' => 'Matara Dynamic 19',
        'slug' => 'matara-dynamic-19',
        'model_number' => 'MD-19',
        'thumbnail_path' => 'images/boats/fishing-boat-prototype-main.jpg',
        'is_active' => true,
        'is_published' => true,
    ]);

    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '2.0.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'scale' => 1.15,
        'orientation' => ['x' => 0, 'y' => 15, 'z' => 0],
        'is_active' => true,
    ]);

    $approvedBlue = Color::factory()->create(['code' => 'YARD-BLUE', 'name' => 'Yard Blue', 'hex_code' => '#126B9A', 'is_active' => true]);
    $inactiveColor = Color::factory()->create(['code' => 'OLD-PINK', 'hex_code' => '#EC4899', 'is_active' => false]);

    $hullPart = BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Outer Hull Gelcoat',
        'mesh_names' => ['Hull_Main_Port', 'Hull_Main_Starboard'],
        'default_color' => '#126B9A',
        'allow_custom_hex' => false,
        'is_active' => true,
    ]);
    $hullPart->colors()->sync([$approvedBlue->id, $inactiveColor->id]);

    $interiorPart = BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Interior',
        'display_name' => 'Inner Deck',
        'mesh_names' => ['Interior_Port'],
        'default_color' => '#4EACE5',
        'allow_custom_hex' => true,
        'is_active' => true,
    ]);

    $activePattern = DesignPattern::factory()->create(['code' => 'wave', 'name' => 'Wave Design', 'is_active' => true]);
    $inactivePattern = DesignPattern::factory()->create(['code' => 'shark', 'name' => 'Shark Design', 'is_active' => false]);
    $boat->designPatterns()->attach($activePattern->id, ['boat_model_asset_id' => $asset->id]);
    $boat->designPatterns()->attach($inactivePattern->id, ['boat_model_asset_id' => $asset->id]);

    $activeSticker = Sticker::factory()->create(['code' => 'fish-sailfish', 'name' => 'Sailfish Crest', 'is_active' => true]);
    $inactiveSticker = Sticker::factory()->create(['code' => 'shark-fin', 'name' => 'Disabled Fin', 'is_active' => false]);
    $boat->stickers()->attach($activeSticker->id, ['boat_model_asset_id' => $asset->id]);
    $boat->stickers()->attach($inactiveSticker->id, ['boat_model_asset_id' => $asset->id]);

    BoatDefaultConfiguration::query()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'default_camera_view' => 'left',
        'configuration' => p79SampleConfiguration($boat->slug, '2.0.0', [
            'colors' => ['Hull_Main' => '#126B9A', 'Interior' => '#4EACE5'],
            'designPattern' => ['patternId' => 'wave'],
            'boatName' => ['text' => 'Yard Spec'],
        ]),
    ]);

    // Public customer configurator & unauthenticated APIs are disabled
    $this->get("/boats/{$boat->slug}/customize")->assertNotFound();
    $this->getJson("/api/v1/boat-models/{$boat->slug}/customization-options")->assertUnauthorized();

    // Yard Studio loads dynamic options, strict neutral plain defaults, parts, swatches, patterns, and stickers
    $admin = p79Admin();
    $this->actingAs($admin)
        ->get("/admin/studio?boat={$boat->slug}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/studio/index')
            ->where('boatModel.defaultCameraView', 'perspective')
            ->where('boatModel.defaultConfiguration.designPattern.patternId', 'plain')
            ->where('boatModel.defaultConfiguration.boatName.text', '')
            ->where('boatModel.parts.0.allowCustomHex', false)
            ->has('boatModel.parts.0.allowedColors', 1)
            ->where('boatModel.supportedPatterns', ['wave'])
            ->has('boatModel.stickers', 1)
        );

    // Authenticated Internal Admin REST APIs expose identical dynamic catalog, patterns, and stickers
    Sanctum::actingAs($admin);
    $this->getJson("/api/v1/boat-models/{$boat->slug}/customization-options")
        ->assertOk()
        ->assertJsonPath('data.default_camera_view', 'left')
        ->assertJsonPath('data.parts.0.allowedColors.0.hex', '#126B9A')
        ->assertJsonCount(1, 'data.design_patterns')
        ->assertJsonCount(1, 'data.stickers');

    $this->getJson("/api/boat-models/{$boat->slug}/default-configuration")
        ->assertOk()
        ->assertJsonPath('data.default_camera_view', 'left')
        ->assertJsonPath('data.default_configuration.colors.Hull_Main', '#126B9A');

    $this->getJson("/api/boat-models/{$boat->slug}/design-patterns")
        ->assertOk()
        ->assertJsonCount(1, 'data.design_patterns')
        ->assertJsonPath('data.design_patterns.0.code', 'wave');

    $this->getJson("/api/boat-models/{$boat->slug}/stickers")
        ->assertOk()
        ->assertJsonCount(1, 'data.stickers')
        ->assertJsonPath('data.stickers.0.code', 'fish-sailfish');
});

test('customization validation enforces dynamic color restrictions, patterns, stickers, and preserves submitted history', function () {
    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->create([
        'boat_category_id' => $category->id,
        'name' => 'Beruwala Tuna 26',
        'slug' => 'beruwala-tuna-26',
        'model_number' => 'BT-26',
        'thumbnail_path' => 'images/boats/fishing-boat-prototype-main.jpg',
        'is_active' => true,
        'is_published' => true,
    ]);

    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
    ]);

    $approvedColor = Color::factory()->create(['code' => 'HARBOR-NAVY', 'hex_code' => '#172554', 'is_active' => true]);
    $hullPart = BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Body',
        'mesh_names' => ['Hull_Main_Port'],
        'default_color' => '#172554',
        'allow_custom_hex' => false,
        'is_active' => true,
    ]);
    $hullPart->colors()->sync([$approvedColor->id]);

    $wave = DesignPattern::factory()->create(['code' => 'wave', 'is_active' => true]);
    $boat->designPatterns()->attach($wave->id, ['boat_model_asset_id' => $asset->id]);

    $sailfish = Sticker::factory()->create(['code' => 'fish-sailfish', 'is_active' => true]);
    $boat->stickers()->attach($sailfish->id, ['boat_model_asset_id' => $asset->id]);

    $admin = p79Admin();
    $this->postJson('/api/customization-drafts', [])->assertNotFound();

    // 1. Disallowed HEX when allow_custom_hex = false fails validation
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => p79SampleConfiguration($boat->slug, '1.0.0', [
            'colors' => ['Hull_Main' => '#FF00FF'],
            'designPattern' => ['patternId' => 'wave'],
        ]),
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.colors.Hull_Main']);

    // 2. Unassigned pattern fails validation
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => p79SampleConfiguration($boat->slug, '1.0.0', [
            'colors' => ['Hull_Main' => '#172554'],
            'designPattern' => ['patternId' => 'arrow'],
        ]),
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.designPattern.patternId']);

    // 3. Unassigned sticker fails validation
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => p79SampleConfiguration($boat->slug, '1.0.0', [
            'colors' => ['Hull_Main' => '#172554'],
            'designPattern' => ['patternId' => 'wave'],
            'stickers' => [
                [
                    'id' => 'stk-1',
                    'stickerId' => 'anchor-classic',
                    'color' => '#FFFFFF',
                    'positionX' => 50,
                    'positionY' => 50,
                    'size' => 40,
                    'rotation' => 0,
                    'side' => 'both',
                ],
            ],
        ]),
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.stickers.0.stickerId']);

    // 4. Valid design saves cleanly and existing historical request snapshot stays immutable after admin changes default/colors
    $this->actingAs($admin)->postJson('/admin/studio/save', [
        'boat_model_slug' => $boat->slug,
        'configuration' => p79SampleConfiguration($boat->slug, '1.0.0', [
            'colors' => ['Hull_Main' => '#172554'],
            'designPattern' => ['patternId' => 'wave'],
            'stickers' => [
                [
                    'id' => 'stk-1',
                    'stickerId' => 'fish-sailfish',
                    'color' => '#FFFFFF',
                    'positionX' => 50,
                    'positionY' => 50,
                    'size' => 40,
                    'rotation' => 0,
                    'side' => 'both',
                ],
            ],
        ]),
    ])->assertCreated();

    $customer = Customer::factory()->create();
    $requestRecord = CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'configuration' => p79SampleConfiguration($boat->slug, '1.0.0', [
            'colors' => ['Hull_Main' => '#172554'],
        ]),
    ]);

    // Admin updates approved colour hex & boat default config
    $approvedColor->update(['hex_code' => '#0891B2']);
    BoatDefaultConfiguration::query()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'default_camera_view' => 'right',
        'configuration' => p79SampleConfiguration($boat->slug, '1.0.0', [
            'colors' => ['Hull_Main' => '#0891B2'],
        ]),
    ]);

    expect($requestRecord->fresh()->configuration['colors']['Hull_Main'])->toBe('#172554');
});
