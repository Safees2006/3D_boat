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

test('guest can save, update, view in saved designs, and restore a customization draft', function () {
    Storage::fake('local');
    [$boat] = createPublishedBoatWithAsset('guest-draft-boat');

    $config = workflowValidConfiguration($boat->slug);

    $createResponse = $this->postJson('/web/customization-drafts', [
        'boat_model_slug' => $boat->slug,
        'title' => 'Blue Lagoon Concept',
        'configuration' => $config,
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.draft.title', 'Blue Lagoon Concept');

    $draftId = $createResponse->json('data.draft.id');
    $draft = BoatCustomizationDraft::query()->findOrFail($draftId);

    expect($draft->access_token_hash)->not->toBeNull();
    expect(BoatCustomizationDraft::count())->toBe(1);

    // Update the existing draft in place
    $config['boatName']['text'] = 'සමුද්‍ර රැජින';
    $config['boatName']['fontFamily'] = 'sinhala';
    $config['colors']['Hull_Main'] = '#0891B2';

    $updateResponse = $this->putJson("/web/customization-drafts/{$draftId}", [
        'title' => 'Blue Lagoon v2',
        'configuration' => $config,
    ]);

    $updateResponse->assertOk()
        ->assertJsonPath('data.draft.id', $draftId)
        ->assertJsonPath('data.draft.title', 'Blue Lagoon v2')
        ->assertJsonPath('data.draft.configuration.colors.Hull_Main', '#0891B2');

    expect(BoatCustomizationDraft::count())->toBe(1);

    // Saved designs page lists the draft for the same guest session
    $this->get('/saved-designs')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/saved-designs')
            ->has('drafts', 1)
            ->where('drafts.0.id', $draftId)
            ->where('drafts.0.title', 'Blue Lagoon v2')
            ->where('drafts.0.boatNameText', 'සමුද්‍ර රැජින')
        );

    // Restoring draft on configurator loads exact configuration and GLB model
    $this->get("/boats/{$boat->slug}/customize?draft={$draftId}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boat-configurator')
            ->where('draftError', null)
            ->where('restoredDraft.id', $draftId)
            ->where('restoredDraft.configuration.colors.Hull_Main', '#0891B2')
            ->where('restoredDraft.configuration.boatName.text', 'සමුද්‍ර රැජින')
            ->where('boatModel.modelVersion', '1.0.0-prototype')
        );

    // Flush session (different guest) -> cannot open or update another guest's draft
    $this->flushSession();

    $this->get("/boats/{$boat->slug}/customize?draft={$draftId}")->assertForbidden();
    $this->putJson("/web/customization-drafts/{$draftId}", ['configuration' => $config])->assertForbidden();
});

test('authenticated draft restores original historical asset version and handles wrong boat or missing asset safely', function () {
    [$boat, $v1Asset] = createPublishedBoatWithAsset('versioned-boat');
    [$otherBoat] = createPublishedBoatWithAsset('other-boat');

    $owner = User::factory()->create();
    $otherUser = User::factory()->create();

    $draft = BoatCustomizationDraft::factory()
        ->for($owner, 'user')
        ->for($boat, 'boatModel')
        ->for($v1Asset, 'boatModelAsset')
        ->create([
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

    // Restoring the draft for the same boat loads the draft's exact 1.0.0-prototype asset version
    $this->actingAs($owner)
        ->get("/boats/{$boat->slug}/customize?draft={$draft->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boat-configurator')
            ->where('draftError', null)
            ->where('boatModel.modelVersion', '1.0.0-prototype')
            ->where('boatModel.modelUrl', '/models/boats/fishing_boat_prototype.glb')
        );

    // Restoring draft against a different boat model shows a clear incompatibility error
    $this->actingAs($owner)
        ->get("/boats/{$otherBoat->slug}/customize?draft={$draft->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boat-configurator')
            ->where('restoredDraft', null)
            ->where('draftError', fn ($error) => is_string($error) && str_contains($error, 'different boat model'))
        );

    // Unavailable asset path is reported gracefully
    $v1Asset->update(['glb_path' => '']);

    $this->actingAs($owner)
        ->get("/boats/{$boat->slug}/customize?draft={$draft->id}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/boat-configurator')
            ->where('boatModel.assetAvailable', false)
            ->where('draftError', fn ($error) => is_string($error) && str_contains($error, 'unavailable'))
        );

    // Other authenticated user cannot access or delete owner's draft
    $this->actingAs($otherUser)
        ->get("/boats/{$boat->slug}/customize?draft={$draft->id}")
        ->assertForbidden();

    $this->actingAs($otherUser)
        ->deleteJson("/web/customization-drafts/{$draft->id}")
        ->assertForbidden();
});

test('guest can upload private logo, review, submit request idempotently, view confirmation, and download pdf summary', function () {
    Storage::fake('local');
    [$boat] = createPublishedBoatWithAsset('submission-boat');

    $this->get("/boats/{$boat->slug}/customize/review")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/customization-review')
            ->where('boatModel.slug', $boat->slug)
        );

    $logoFile = UploadedFile::fake()->createWithContent('yard-emblem.png', workflowPngBytes());

    $uploadResponse = $this->post('/web/customization-assets', [
        'file' => $logoFile,
        'asset_type' => CustomizationAssetType::CustomLogo->value,
    ], ['Accept' => 'application/json']);

    $uploadResponse->assertCreated()
        ->assertJsonPath('success', true);

    $logoUuid = $uploadResponse->json('data.asset.uuid');
    $signedUrl = $uploadResponse->json('data.preview_url');
    $logoAsset = CustomizationRequestAsset::query()->where('uuid', $logoUuid)->firstOrFail();

    Storage::disk('local')->assertExists($logoAsset->storage_path);
    expect($logoAsset->storage_path)->not->toContain('yard-emblem.png');

    // Authorized session and signed URL can stream the private asset
    $this->get("/customization-assets/{$logoUuid}")->assertOk();
    $this->get($signedUrl)->assertOk();

    // Tampered signed URL fails signature check
    $this->get("/customization-assets/{$logoUuid}/signed?signature=tampered")->assertForbidden();

    $config = workflowValidConfiguration($boat->slug, '1.0.0-prototype', $logoUuid);
    $previewFile = UploadedFile::fake()->createWithContent('perspective.jpg', workflowJpegBytes());
    $idempotencyKey = 'submit-req-key-001';

    $submitPayload = [
        'boat_model_slug' => $boat->slug,
        'idempotency_key' => $idempotencyKey,
        'customer' => [
            'full_name' => 'Kamal Perera',
            'phone_number' => '+94 77 123 4567',
            'email' => 'kamal@example.lk',
            'address' => 'No. 14 Harbour Road, Galle',
        ],
        'additional_requirements' => 'Reinforce starboard gunwale for net hauler.',
        'confirmed' => true,
        'configuration' => $config,
        'previews' => [
            'perspective' => $previewFile,
        ],
    ];

    $submitResponse = $this->post('/web/customization-requests', $submitPayload, ['Accept' => 'application/json']);
    $submitResponse->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('message', 'Customization request submitted successfully.')
        ->assertJsonPath('data.request.status', CustomizationRequestStatus::Submitted->value);

    $reference = $submitResponse->json('data.request.reference_number');
    $expectedPrefix = 'BC-'.now()->year.'-000001';
    expect($reference)->toBe($expectedPrefix);

    $record = CustomizationRequest::query()
        ->with(['customer', 'assets', 'statusHistories'])
        ->where('reference_number', $reference)
        ->firstOrFail();

    // Guest submission must NOT create a User login account
    expect(User::count())->toBe(0);
    expect($record->user_id)->toBeNull();
    expect($record->customer->full_name)->toBe('Kamal Perera');
    expect($record->status)->toBe(CustomizationRequestStatus::Submitted);
    expect($record->statusHistories)->toHaveCount(1);
    expect($record->assets)->toHaveCount(2); // 1 custom logo + 1 perspective preview

    // Re-submitting with identical idempotency key returns the existing request without duplicates
    $retryResponse = $this->post('/web/customization-requests', $submitPayload, ['Accept' => 'application/json']);
    $retryResponse->assertOk()
        ->assertJsonPath('message', 'Existing customization request returned.')
        ->assertJsonPath('data.request.reference_number', $reference);

    expect(CustomizationRequest::count())->toBe(1);

    // Owner guest can view confirmation page & download PDF summary
    $this->get("/customization-requests/{$reference}/confirmation")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/customization-request-confirmation')
            ->where('requestSummary.referenceNumber', $reference)
            ->where('requestSummary.status', 'submitted')
            ->where('requestSummary.boatSnapshot.name', 'Lanka Day Boat 19')
        );

    $pdfResponse = $this->get("/customization-requests/{$reference}/pdf");
    $pdfResponse->assertOk();
    expect($pdfResponse->headers->get('content-type'))->toContain('application/pdf');
    expect($pdfResponse->getContent())->toStartWith('%PDF-');

    // Different guest session cannot access private asset, confirmation page, or PDF summary
    $this->flushSession();

    $this->get("/customization-assets/{$logoUuid}")->assertForbidden();
    $this->get("/customization-requests/{$reference}/confirmation")->assertForbidden();
    $this->get("/customization-requests/{$reference}/pdf")->assertForbidden();
});

test('request submission enforces strict customer, confirmation, and customization validation', function () {
    [$boat] = createPublishedBoatWithAsset('validation-boat');

    $badConfig = workflowValidConfiguration($boat->slug);
    $badConfig['colors']['Hull_Main'] = 'not-a-hex';
    $badConfig['designPattern']['patternId'] = 'invalid-pattern';
    $badConfig['stickers'][0]['stickerId'] = 'unknown-sticker';
    $badConfig['customLogo'] = [
        'assetId' => 'blob:https://example.com/123',
        'fileName' => 'logo.png',
    ];

    $response = $this->postJson('/web/customization-requests', [
        'boat_model_slug' => $boat->slug,
        'customer' => [
            'full_name' => 'A',
            'phone_number' => 'not-a-phone',
            'email' => 'bad-email',
        ],
        'confirmed' => false,
        'configuration' => $badConfig,
    ]);

    $response->assertUnprocessable()
        ->assertJsonValidationErrors([
            'customer.full_name',
            'customer.phone_number',
            'customer.email',
            'confirmed',
        ]);

    // Valid customer payload still rejects tampered customization options
    $validCustomer = [
        'full_name' => 'Nimal Silva',
        'phone_number' => '0771234567',
    ];

    $badHex = workflowValidConfiguration($boat->slug);
    $badHex['colors']['Hull_Main'] = 'not-a-hex';
    $this->postJson('/web/customization-requests', [
        'boat_model_slug' => $boat->slug,
        'customer' => $validCustomer,
        'confirmed' => true,
        'configuration' => $badHex,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.colors.Hull_Main']);

    $badPattern = workflowValidConfiguration($boat->slug);
    $badPattern['designPattern']['patternId'] = 'invalid-pattern';
    $this->postJson('/web/customization-requests', [
        'boat_model_slug' => $boat->slug,
        'customer' => $validCustomer,
        'confirmed' => true,
        'configuration' => $badPattern,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.designPattern.patternId']);

    $badSticker = workflowValidConfiguration($boat->slug);
    $badSticker['stickers'][0]['stickerId'] = 'unknown-sticker';
    $this->postJson('/web/customization-requests', [
        'boat_model_slug' => $boat->slug,
        'customer' => $validCustomer,
        'confirmed' => true,
        'configuration' => $badSticker,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.stickers.0.stickerId']);

    $badLogo = workflowValidConfiguration($boat->slug);
    $badLogo['customLogo'] = [
        'assetId' => 'blob:https://example.com/123',
        'fileName' => 'logo.png',
    ];
    $this->postJson('/web/customization-requests', [
        'boat_model_slug' => $boat->slug,
        'customer' => $validCustomer,
        'confirmed' => true,
        'configuration' => $badLogo,
    ])->assertUnprocessable()->assertJsonValidationErrors(['configuration.customLogo.assetId']);
});
