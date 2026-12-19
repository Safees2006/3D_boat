<?php

use App\Enums\OrderStatus;
use App\Enums\SavedDesignStatus;
use App\Models\BoatCategory;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequestAsset;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Sanctum\Sanctum;

function studioConfiguration(string $slug, string $version = '1.0.0', array $overrides = []): array
{
    $base = [
        'schemaVersion' => 2,
        'boatModelSlug' => $slug,
        'modelVersion' => $version,
        'colors' => [
            'Hull_Main' => '#126B9A',
            'Hull_Bottom' => '#092D40',
            'Interior' => '#F8FAFC',
            'Bow' => '#FFFFFF',
            'Stern' => '#126B9A',
            'Gunwale' => '#FFFFFF',
            'Rubber_Beading' => '#181C21',
            'Design_01' => '#06B6D4',
            'Design_02' => '#FFFFFF',
            'Design_03' => '#F59E0B',
        ],
        'designPattern' => [
            'patternId' => 'plain',
            'primaryColor' => '#06B6D4',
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

    return array_replace_recursive($base, $overrides);
}

function createStudioReadyBoat(): array
{
    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Sri Lanka 19ft Dayboat',
        'slug' => 'sri-lanka-19ft-dayboat',
        'model_number' => 'SL-19',
        'is_active' => true,
        'is_published' => true,
    ]);
    $asset = BoatModelAsset::factory()->for($boat)->create([
        'asset_version' => '1.0.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
    ]);

    // Even if a default configuration existed historically, Studio New Customization must start neutral plain
    BoatDefaultConfiguration::query()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'configuration' => studioConfiguration($boat->slug, '1.0.0', [
            'designPattern' => ['patternId' => 'wave'],
            'boatName' => ['text' => 'Old Default Boat'],
        ]),
        'default_camera_view' => 'left',
    ]);

    return [$boat, $asset];
}

function fakeJpegDataUri(): string
{
    // Minimal valid-length base64 payload matching data:image/jpeg;base64,... (>= 100 bytes decoded)
    $raw = "\xFF\xD8\xFF\xE0".str_repeat('A', 220)."\xFF\xD9";

    return 'data:image/jpeg;base64,'.base64_encode($raw);
}

function fakePngDataUri(): string
{
    $raw = "\x89PNG\r\n\x1a\n".str_repeat('B', 220);

    return 'data:image/png;base64,'.base64_encode($raw);
}

function fakePngUploadedFile(string $filename = 'logo.png'): UploadedFile
{
    $validPng = base64_decode(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        true
    );

    return UploadedFile::fake()->createWithContent($filename, $validPng !== false ? $validPng : '');
}

test('private yard portal redirects root and dashboard to admin login and disables public registration and customer portals', function () {
    $this->get('/')->assertRedirect('/admin/login');
    $this->get('/login')->assertRedirect('/admin/login');
    $this->get('/dashboard')->assertRedirect('/admin/login');

    $this->get('/register')->assertNotFound();
    $this->post('/register', [])->assertNotFound();
    $this->get('/boats')->assertNotFound();
    $this->get('/boat-configurator')->assertNotFound();
    $this->get('/saved-designs')->assertNotFound();
    $this->get('/mobile/webview-launch?code=abc')->assertNotFound();
    $this->postJson('/api/v1/auth/register', [])->assertNotFound();

    $customerUser = User::factory()->create(['role' => 'customer']);
    $this->actingAs($customerUser)->get('/admin/studio')->assertForbidden();
    $this->actingAs($customerUser)->get('/admin/saved-designs')->assertForbidden();
    $this->actingAs($customerUser)->get('/admin/logos')->assertForbidden();
    $this->actingAs($customerUser)->get('/admin/orders/create')->assertForbidden();
    $this->actingAs($customerUser)->get('/settings/profile')->assertForbidden();

    $admin = User::factory()->admin()->create();
    $this->actingAs($admin)->get('/')->assertRedirect('/admin/dashboard');
    $this->actingAs($admin)->get('/dashboard')->assertRedirect('/admin/dashboard');

    Sanctum::actingAs($customerUser);
    $this->getJson('/api/v1/boat-models')->assertForbidden();
});

test('independent customer a and customer b yard studio workflow preserves saved designs, exports, immutable orders, and original glb', function () {
    Storage::fake('local');
    $admin = User::factory()->admin()->create(['name' => 'Yard Operator']);
    [$boat, $asset] = createStudioReadyBoat();

    $originalGlbHash = file_exists(public_path('models/boats/fishing_boat_prototype.glb'))
        ? sha1_file(public_path('models/boats/fishing_boat_prototype.glb'))
        : null;

    // 1. Admin opens New Customization (?fresh=1) -> starts strictly plain with no previous customer name/pattern/stickers/logo
    $this->actingAs($admin)
        ->get('/admin/studio?fresh=1')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('restoredDesign', null)
            ->where('initialCustomerId', null)
            ->where('boatModel.defaultConfiguration.designPattern.patternId', 'plain')
            ->where('boatModel.defaultConfiguration.boatName.text', '')
            ->where('boatModel.defaultConfiguration.stickers', [])
            ->where('boatModel.defaultConfiguration.customLogo', null)
        );

    // 2. Admin creates Customer A inline from Studio (JSON response)
    $customerAResponse = $this->actingAs($admin)
        ->postJson('/admin/customers', [
            'full_name' => 'Nimal Perera',
            'phone_number' => '+94 77 123 4567',
            'email' => 'nimal@example.lk',
            'address' => 'Negombo Harbour Road',
            'notes' => 'Prefers glossy marine gelcoat',
        ])
        ->assertCreated();

    $customerAId = (int) $customerAResponse->json('data.id');
    expect($customerAId)->toBeGreaterThan(0);

    // 3. Admin uploads custom logo in Studio
    $logoFile = fakePngUploadedFile('nimal-fleet.png');
    $logoUpload = $this->actingAs($admin)
        ->post('/admin/studio/logos', [
            'display_name' => 'Nimal Fleet Crest',
            'image' => $logoFile,
        ])
        ->assertCreated();

    $logoUuid = (string) $logoUpload->json('data.uuid');
    expect($logoUuid)->not->toBe('');

    // 4. Customer A: apply colours, wave pattern, boat name, sticker, custom logo -> save DES-...
    $configA = studioConfiguration($boat->slug, '1.0.0', [
        'colors' => [
            'Hull_Main' => '#092D40',
            'Hull_Bottom' => '#DC2626',
            'Interior' => '#E2E8F0',
        ],
        'designPattern' => [
            'patternId' => 'wave',
            'primaryColor' => '#0891B2',
            'secondaryColor' => '#FFFFFF',
            'accentColor' => '#F59E0B',
        ],
        'boatName' => [
            'text' => 'Nimal Star',
            'fontFamily' => 'serif',
            'color' => '#F59E0B',
            'side' => 'both',
        ],
        'stickers' => [[
            'id' => 'stk-1',
            'stickerId' => 'fish-sailfish',
            'color' => '#FFFFFF',
            'positionX' => 55,
            'positionY' => 44,
            'size' => 42,
            'rotation' => 5,
            'side' => 'both',
        ]],
        'customLogo' => [
            'assetId' => $logoUuid,
            'fileName' => 'nimal-fleet.png',
            'mimeType' => 'image/png',
            'fileSizeBytes' => 2048,
            'width' => 200,
            'height' => 120,
            'positionX' => 30,
            'positionY' => 52,
            'size' => 40,
            'rotation' => 0,
            'side' => 'both',
        ],
    ]);

    $saveAResponse = $this->actingAs($admin)
        ->postJson('/admin/studio/save', [
            'boat_model_slug' => $boat->slug,
            'customer_id' => $customerAId,
            'title' => 'Nimal Coastal Edition',
            'status' => 'approved',
            'notes' => 'Ready for keel layup',
            'configuration' => $configA,
            'previews' => [
                'perspective' => fakeJpegDataUri(),
                'left' => fakeJpegDataUri(),
                'right' => fakeJpegDataUri(),
            ],
        ])
        ->assertCreated();

    $designAId = (int) $saveAResponse->json('data.id');
    $designARef = (string) $saveAResponse->json('data.referenceNumber');
    expect($designARef)->toStartWith('DES-');

    $designA = BoatCustomizationDraft::query()->findOrFail($designAId);
    expect($designA->expires_at)->toBeNull()
        ->and($designA->status)->toBe(SavedDesignStatus::Approved)
        ->and($designA->created_by)->toBe($admin->id);

    // 5. Verify PDF, JSON, and ZIP package downloads (with customized GLB verification)
    $pdfRes = $this->actingAs($admin)->get("/admin/saved-designs/{$designAId}/export/pdf")->assertOk();
    expect($pdfRes->headers->get('Content-Type'))->toContain('application/pdf');
    expect(substr($pdfRes->getContent(), 0, 4))->toBe('%PDF');

    $jsonRes = $this->actingAs($admin)->get("/admin/saved-designs/{$designAId}/export/json")->assertOk();
    expect($jsonRes->json('referenceNumber'))->toBe($designARef)
        ->and($jsonRes->json('configuration.boatName.text'))->toBe('Nimal Star');

    $customizedGlbFile = UploadedFile::fake()->createWithContent(
        'customized-boat.glb',
        "glTF\x02\x00\x00\x00\x20\x00\x00\x00".str_repeat("\x00", 20),
    );
    $zipRes = $this->actingAs($admin)->post("/admin/saved-designs/{$designAId}/export/zip", [
        'png_views' => ['perspective' => fakePngDataUri()],
        'jpeg_views' => ['left' => fakeJpegDataUri()],
        'customized_glb' => $customizedGlbFile,
    ])->assertOk();

    $zipPath = $zipRes->getFile()->getPathname();
    $zip = new ZipArchive;
    expect($zip->open($zipPath))->toBeTrue();
    expect($zip->locateName('design-specification.pdf'))->not->toBeFalse()
        ->and($zip->locateName('design-configuration.json'))->not->toBeFalse()
        ->and($zip->locateName('views/perspective.png'))->not->toBeFalse()
        ->and($zip->locateName('views/left.jpg'))->not->toBeFalse()
        ->and($zip->locateName("model/{$designARef}-customized.glb"))->not->toBeFalse()
        ->and($zip->locateName('assets/custom-logo.png'))->not->toBeFalse();
    $zip->close();

    // 6. Create Order directly from Customer A's Approved Saved Design
    $this->actingAs($admin)
        ->post('/admin/orders', [
            'design_id' => $designAId,
            'customer_id' => $customerAId,
            'order_date' => '2026-12-19',
            'estimated_completion_date' => '2027-02-15',
            'currency' => 'LKR',
            'price' => '2500000.00',
            'advance_payment' => '750000.00',
            'customer_notes' => 'Deliver at Negombo jetty',
        ])
        ->assertRedirect();

    $orderA = Order::query()->where('boat_customization_draft_id', $designAId)->firstOrFail();
    expect($orderA->order_number)->toStartWith('ORD-')
        ->and($orderA->design_reference)->toBe($designARef)
        ->and((string) $orderA->grand_total)->toBe('2500000.00')
        ->and((string) $orderA->advance_payment)->toBe('750000.00')
        ->and((string) $orderA->remaining_balance)->toBe('1750000.00')
        ->and($orderA->configuration['boatName']['text'])->toBe('Nimal Star')
        ->and($designA->fresh()->status)->toBe(SavedDesignStatus::Ordered);

    // Updating advance payment recalculates remaining_balance safely
    $this->actingAs($admin)
        ->patch("/admin/orders/{$orderA->id}/payment", [
            'price' => '2500000.00',
            'advance_payment' => '1000000.00',
        ])
        ->assertRedirect();
    expect((string) $orderA->fresh()->remaining_balance)->toBe('1500000.00');

    // 7. Customer B starts New Customization (?fresh=1) -> boat MUST be plain with zero Customer A state
    $this->actingAs($admin)
        ->get('/admin/studio?fresh=1')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/studio/index')
            ->where('restoredDesign', null)
            ->where('initialCustomerId', null)
            ->where('boatModel.defaultConfiguration.designPattern.patternId', 'plain')
            ->where('boatModel.defaultConfiguration.boatName.text', '')
            ->where('boatModel.defaultConfiguration.stickers', [])
            ->where('boatModel.defaultConfiguration.customLogo', null)
        );

    $customerB = Customer::factory()->create(['full_name' => 'Kamal Fernando', 'phone_number' => '+94 71 777 8899']);
    $configB = studioConfiguration($boat->slug, '1.0.0', [
        'colors' => ['Hull_Main' => '#F59E0B', 'Interior' => '#FFFFFF'],
        'designPattern' => ['patternId' => 'shark'],
        'boatName' => ['text' => 'கடல்'],
    ]);

    $saveBResponse = $this->actingAs($admin)
        ->postJson('/admin/studio/save', [
            'boat_model_slug' => $boat->slug,
            'customer_id' => $customerB->id,
            'title' => 'Kamal Shark Edition',
            'status' => 'draft',
            'configuration' => $configB,
        ])
        ->assertCreated();

    $designBId = (int) $saveBResponse->json('data.id');
    expect($designBId)->not->toBe($designAId);

    // 8. Reopen Customer A's Saved Design -> exact appearance preserved; duplicating/editing does NOT alter Order A
    $this->actingAs($admin)
        ->get("/admin/studio?design={$designAId}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('restoredDesign.referenceNumber', $designARef)
            ->where('restoredDesign.customerId', $customerAId)
            ->where('restoredDesign.configuration.colors.Hull_Main', '#092D40')
            ->where('restoredDesign.configuration.designPattern.patternId', 'wave')
            ->where('restoredDesign.configuration.boatName.text', 'Nimal Star')
            ->where('restoredDesign.configuration.stickers.0.stickerId', 'fish-sailfish')
            ->where('restoredDesign.configuration.customLogo.assetId', $logoUuid)
        );

    // Duplicate design A cleanly
    $this->actingAs($admin)
        ->post("/admin/saved-designs/{$designAId}/duplicate")
        ->assertRedirect();
    expect(BoatCustomizationDraft::query()->count())->toBe(3);

    // Confirm Customer A's order snapshot stays immutable even if saved design A metadata/config changes
    $editedConfigA = studioConfiguration($boat->slug, '1.0.0', [
        'colors' => ['Hull_Main' => '#111827'],
        'boatName' => ['text' => 'Renamed Design'],
    ]);
    $this->actingAs($admin)
        ->postJson('/admin/studio/save', [
            'design_id' => $designAId,
            'boat_model_slug' => $boat->slug,
            'customer_id' => $customerAId,
            'configuration' => $editedConfigA,
        ])
        ->assertCreated();

    expect($orderA->fresh()->configuration['boatName']['text'])->toBe('Nimal Star')
        ->and($orderA->fresh()->configuration['colors']['Hull_Main'])->toBe('#092D40');

    // Original GLB file was never modified
    if ($originalGlbHash !== null) {
        expect(sha1_file(public_path('models/boats/fishing_boat_prototype.glb')))->toBe($originalGlbHash);
    }

    // 9. Dashboard reflects live customers, saved designs, and orders stats
    $this->actingAs($admin)
        ->get('/admin/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('dashboard.stats.total_customers', 2)
            ->where('dashboard.stats.total_saved_designs', 3)
            ->where('dashboard.stats.total_orders', 1)
            ->where('dashboard.stats.pending_orders', 1)
        );
});

test('logos management, customer deletion guards, and saved design archiving protect historical records', function () {
    Storage::fake('local');
    $admin = User::factory()->admin()->create();
    [$boat] = createStudioReadyBoat();

    // Upload a library logo and another unused logo
    $usedFile = fakePngUploadedFile('used.png');
    $usedUpload = $this->actingAs($admin)
        ->postJson('/admin/logos', [
            'display_name' => 'Yard Flag',
            'image' => $usedFile,
        ])
        ->assertCreated();
    $usedLogoId = (int) $usedUpload->json('data.id');
    $usedLogoUuid = (string) $usedUpload->json('data.uuid');

    $unusedFile = fakePngUploadedFile('unused.png');
    $this->actingAs($admin)
        ->postJson('/admin/logos', [
            'display_name' => 'Temp Emblem',
            'image' => $unusedFile,
        ])
        ->assertCreated();
    $unusedLogo = CustomizationRequestAsset::query()->where('display_name', 'Temp Emblem')->firstOrFail();

    // Attach used logo to a saved design + customer
    $customer = Customer::factory()->create(['full_name' => 'Saman Silva', 'phone_number' => '+94 77 444 5555']);
    $this->actingAs($admin)
        ->postJson('/admin/studio/save', [
            'boat_model_slug' => $boat->slug,
            'customer_id' => $customer->id,
            'configuration' => studioConfiguration($boat->slug, '1.0.0', [
                'customLogo' => [
                    'assetId' => $usedLogoUuid,
                    'fileName' => 'used.png',
                    'mimeType' => 'image/png',
                    'fileSizeBytes' => 1024,
                    'width' => 128,
                    'height' => 128,
                    'positionX' => 35,
                    'positionY' => 50,
                    'size' => 45,
                    'rotation' => 0,
                    'side' => 'both',
                ],
            ]),
        ])
        ->assertCreated();

    $design = BoatCustomizationDraft::query()->firstOrFail();

    // Referenced logo & customer cannot be deleted destructively; unused logo & unlinked customer can be deleted cleanly
    $this->actingAs($admin)->delete("/admin/logos/{$usedLogoId}")->assertSessionHasErrors('logo');
    $this->actingAs($admin)->delete("/admin/logos/{$unusedLogo->id}")->assertRedirect();
    expect(CustomizationRequestAsset::query()->find($unusedLogo->id))->toBeNull();

    $this->actingAs($admin)->delete("/admin/customers/{$customer->id}")->assertSessionHasErrors('customer');
    $unlinkedCustomer = Customer::factory()->create(['full_name' => 'Walk In', 'phone_number' => '+94 71 000 0001']);
    $this->actingAs($admin)->delete("/admin/customers/{$unlinkedCustomer->id}")->assertRedirect();
    expect(Customer::query()->find($unlinkedCustomer->id))->toBeNull();

    // Archive and restore saved design non-destructively
    $this->actingAs($admin)->post("/admin/saved-designs/{$design->id}/archive")->assertRedirect();
    expect($design->fresh()->status)->toBe(SavedDesignStatus::Archived);

    $this->actingAs($admin)->post("/admin/saved-designs/{$design->id}/restore")->assertRedirect();
    expect($design->fresh()->status)->toBe(SavedDesignStatus::Approved);

    // Logo file streams securely to Admin
    $this->actingAs($admin)->get("/admin/logos/{$usedLogoUuid}/file")->assertOk();
});
