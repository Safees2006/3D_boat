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

test('api rejects spoofed non-image uploads and stores valid private image uploads with guest token', function () {
    Storage::fake('local');

    $spoofed = UploadedFile::fake()->createWithContent('fake.png', 'this-is-plain-text-not-a-png');

    $this->post('/api/customization-assets', [
        'file' => $spoofed,
        'asset_type' => CustomizationAssetType::CustomLogo->value,
    ], ['Accept' => 'application/json'])
        ->assertUnprocessable()
        ->assertJsonPath('success', false);

    $validLogo = UploadedFile::fake()->createWithContent('fleet-logo.png', apiPngBytes());

    $response = $this->post('/api/customization-assets', [
        'file' => $validLogo,
        'asset_type' => CustomizationAssetType::CustomLogo->value,
    ], ['Accept' => 'application/json']);

    $response->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.asset.asset_type', 'custom_logo')
        ->assertJsonPath('data.asset.mime_type', 'image/png');

    $guestToken = $response->json('data.guest_token')
        ?? $response->headers->get('X-Guest-Token');
    expect($guestToken)->not->toBeEmpty();
});

test('api draft endpoints support guest token header isolation, crud lifecycle, and v1 aliases', function () {
    $boat = seedApiBoat('api-draft-boat');
    $config = apiSampleConfiguration($boat->slug);

    $createResponse = $this->postJson('/api/customization-drafts', [
        'boat_model_slug' => $boat->slug,
        'title' => 'Mobile Draft',
        'configuration' => $config,
    ]);

    $createResponse->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.draft.title', 'Mobile Draft');

    $draftId = $createResponse->json('data.draft.id');
    $guestToken = $createResponse->json('data.guest_token')
        ?? $createResponse->headers->get('X-Guest-Token');

    expect($guestToken)->not->toBeEmpty();

    // Clear session so authorization relies strictly on X-Guest-Token like Flutter mobile clients
    $this->flushSession();

    $this->getJson("/api/customization-drafts/{$draftId}")->assertForbidden();

    $this->withHeader('X-Guest-Token', $guestToken)
        ->getJson("/api/v1/customization-drafts/{$draftId}")
        ->assertOk()
        ->assertJsonPath('data.draft.id', $draftId)
        ->assertJsonPath('data.restore.compatible', true);

    $config['designPattern']['patternId'] = 'shark';
    $this->withHeader('X-Guest-Token', $guestToken)
        ->putJson("/api/customization-drafts/{$draftId}", [
            'title' => 'Shark Fin Update',
            'configuration' => $config,
        ])
        ->assertOk()
        ->assertJsonPath('data.draft.title', 'Shark Fin Update')
        ->assertJsonPath('data.draft.configuration.designPattern.patternId', 'shark');

    $this->withHeader('X-Guest-Token', $guestToken)
        ->deleteJson("/api/v1/customization-drafts/{$draftId}")
        ->assertOk()
        ->assertJsonPath('success', true);

    expect(BoatCustomizationDraft::find($draftId))->toBeNull();
});

test('api request submission creates immutable submitted request, ignores client status spoofing, and protects guest lookup', function () {
    Storage::fake('local');
    $boat = seedApiBoat('api-request-boat');

    $previewUpload = $this->post('/api/customization-assets', [
        'file' => UploadedFile::fake()->createWithContent('angle.jpg', apiJpegBytes()),
        'asset_type' => CustomizationAssetType::PreviewImage->value,
        'preview_angle' => 'perspective',
    ], ['Accept' => 'application/json'])->assertCreated();

    $previewUuid = $previewUpload->json('data.asset.uuid');
    $assetGuestToken = $previewUpload->json('data.guest_token')
        ?? $previewUpload->headers->get('X-Guest-Token');

    $this->flushSession();

    $config = apiSampleConfiguration($boat->slug);

    $response = $this->withHeader('X-Guest-Token', $assetGuestToken)
        ->postJson('/api/v1/customization-requests', [
            'boat_model_slug' => $boat->slug,
            'idempotency_key' => 'flutter-req-01',
            'status' => 'approved', // Attempted privilege escalation must be ignored
            'customer' => [
                'full_name' => 'Rohan Fernando',
                'phone_number' => '+94 71 987 6543',
                'email' => 'rohan@example.lk',
            ],
            'additional_requirements' => 'Need insulated fish hold hatch.',
            'confirmed' => true,
            'configuration' => $config,
            'preview_asset_ids' => [$previewUuid],
        ]);

    $response->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.request.status', CustomizationRequestStatus::Submitted->value)
        ->assertJsonPath('data.request.boat_snapshot.model_number', 'CO-21');

    $reference = $response->json('data.request.reference_number');
    $requestToken = $response->json('data.guest_token')
        ?? $response->headers->get('X-Guest-Token');

    expect($requestToken)->not->toBeEmpty();

    $this->flushSession();

    // Unauthenticated client without guest token cannot inspect request
    $this->getJson("/api/customization-requests/{$reference}")->assertForbidden();

    // Authorized guest client with X-Guest-Token can inspect request
    $this->withHeader('X-Guest-Token', $requestToken)
        ->getJson("/api/customization-requests/{$reference}")
        ->assertOk()
        ->assertJsonPath('data.reference_number', $reference)
        ->assertJsonPath('data.status', 'submitted');
});

test('authenticated customer customization requests index requires sanctum auth, paginates, and filters by status', function () {
    $boat = seedApiBoat('api-index-boat');
    $user = User::factory()->create();
    $otherUser = User::factory()->create();

    $this->getJson('/api/customization-requests')->assertUnauthorized();

    CustomizationRequest::factory()
        ->for($user, 'user')
        ->for($boat, 'boatModel')
        ->count(3)
        ->create(['status' => CustomizationRequestStatus::Submitted]);

    CustomizationRequest::factory()
        ->for($user, 'user')
        ->for($boat, 'boatModel')
        ->create(['status' => CustomizationRequestStatus::UnderReview]);

    CustomizationRequest::factory()
        ->for($otherUser, 'user')
        ->for($boat, 'boatModel')
        ->create(['status' => CustomizationRequestStatus::Submitted]);

    Sanctum::actingAs($user);

    $this->getJson('/api/customization-requests?status=submitted&per_page=2')
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonCount(2, 'data')
        ->assertJsonPath('meta.total', 3)
        ->assertJsonPath('meta.per_page', 2);

    $this->getJson('/api/customization-requests?status=not_a_real_status')
        ->assertUnprocessable()
        ->assertJsonPath('success', false)
        ->assertJsonValidationErrors(['status']);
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
