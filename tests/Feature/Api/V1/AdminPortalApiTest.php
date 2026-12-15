<?php

use App\Enums\CustomizationRequestStatus;
use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\CustomizationRequest;
use App\Models\User;
use App\Services\CustomizationRequestService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function apiAdminSeedUser(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

function apiAdminCreateRequest(string $customerName = 'Nihal Jayawardena'): CustomizationRequest
{
    $category = BoatCategory::factory()->create(['slug' => 'cat-api-'.uniqid()]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Trinco Fisher 18',
        'slug' => 'trinco-18-'.uniqid(),
        'model_number' => 'TF-'.strtoupper(substr(uniqid(), -5)),
    ]);
    $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0-prototype',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
    ]);

    $jpegBytes = (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));

    return app(CustomizationRequestService::class)->submit(
        boatModel: $boat,
        customerInput: [
            'full_name' => $customerName,
            'phone_number' => '+94 77 888 9999',
            'email' => 'nihal@example.lk',
            'address' => 'Trincomalee Jetty',
        ],
        configuration: [
            'schemaVersion' => 2,
            'boatModelSlug' => $boat->slug,
            'modelVersion' => $asset->asset_version,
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
                'text' => 'Trinco Star',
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
        ],
        uploadedPreviewFiles: [
            'perspective' => UploadedFile::fake()->createWithContent('perspective.jpg', $jpegBytes),
        ],
    )['request'];
}

test('admin apis reject unauthenticated callers, customers, and disabled admins', function () {
    $customer = User::factory()->create();
    $disabledAdmin = apiAdminSeedUser(['is_active' => false]);

    $this->getJson('/api/admin/dashboard')->assertUnauthorized();
    $this->getJson('/api/v1/admin/customization-requests')->assertUnauthorized();

    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/dashboard')->assertForbidden();
    $this->getJson('/api/admin/customization-requests')->assertForbidden();
    $this->getJson('/api/admin/customers')->assertForbidden();
    $this->getJson('/api/admin/users')->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/admin/dashboard')->assertForbidden();
});

test('admin customization request apis support pagination, status transition, assignment, notes, and hide internal notes from customer api', function () {
    Storage::fake('local');
    $adminA = apiAdminSeedUser(['name' => 'Yard Manager']);
    $adminB = apiAdminSeedUser(['name' => 'Yard Inspector']);

    $reqA = apiAdminCreateRequest('Customer Alpha');
    $reqB = apiAdminCreateRequest('Customer Beta');

    Sanctum::actingAs($adminA);

    $this->getJson('/api/admin/dashboard')
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.stats.total_requests', 2)
        ->assertJsonPath('data.stats.pending_requests', 2)
        ->assertJsonPath('data.stats.total_boat_models', 2);

    $this->getJson('/api/v1/admin/customization-requests?per_page=1')
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.total', 2);

    $this->patchJson("/api/admin/customization-requests/{$reqA->reference_number}/assignment", [
        'assigned_to' => $adminB->id,
    ])->assertOk()->assertJsonPath('data.assigned_reviewer.id', $adminB->id);

    $this->patchJson("/api/admin/customization-requests/{$reqA->reference_number}/status", [
        'status' => CustomizationRequestStatus::UnderReview->value,
    ])->assertOk();

    $this->patchJson("/api/admin/customization-requests/{$reqA->reference_number}/status", [
        'status' => CustomizationRequestStatus::Approved->value,
    ])->assertOk()->assertJsonPath('data.request.status', 'approved');

    $this->postJson("/api/admin/customization-requests/{$reqA->reference_number}/notes", [
        'content' => 'Private API internal note',
    ])->assertCreated()->assertJsonPath('data.note.content', 'Private API internal note');

    $this->getJson("/api/admin/customization-requests/{$reqA->reference_number}/notes")
        ->assertOk()
        ->assertJsonCount(1, 'data.notes');

    $this->getJson("/api/admin/customization-requests/{$reqA->reference_number}/history")
        ->assertOk()
        ->assertJsonCount(3, 'data.status_histories');

    // Public/customer GET endpoint MUST NEVER expose internal notes or token hashes
    $reqOwner = User::factory()->create();
    $reqA->update(['user_id' => $reqOwner->id]);
    Sanctum::actingAs($reqOwner);

    $customerJson = $this->getJson("/api/customization-requests/{$reqA->reference_number}")->assertOk()->json('data');
    expect($customerJson)->not->toHaveKey('notes');
    expect($customerJson)->not->toHaveKey('access_token_hash');
    expect($reqB->reference_number)->not->toBeNull();
});

test('admin customers, simplified admin users, and notifications apis enforce security and pagination', function () {
    Storage::fake('local');
    $admin = apiAdminSeedUser();
    $requestRecord = apiAdminCreateRequest('Marina Holdings');

    Sanctum::actingAs($admin);

    $this->getJson('/api/admin/customers')
        ->assertOk()
        ->assertJsonPath('meta.total', 1)
        ->assertJsonPath('data.0.full_name', 'Marina Holdings');

    $this->getJson("/api/admin/customers/{$requestRecord->customer_id}/customization-requests")
        ->assertOk()
        ->assertJsonPath('meta.total', 1);

    $notifResp = $this->getJson('/api/admin/notifications')->assertOk();
    $notifId = $notifResp->json('data.0.id');
    expect($notifId)->not->toBeEmpty();

    $this->patchJson("/api/admin/notifications/{$notifId}/read")
        ->assertOk()
        ->assertJsonPath('data.unread_count', 0);

    $this->postJson('/api/admin/notifications/read-all')
        ->assertOk()
        ->assertJsonPath('data.unread_count', 0);

    // Any active Admin creates, views, updates, and deactivates an Admin user without role selector or password leakage
    $createResp = $this->postJson('/api/admin/users', [
        'name' => 'Yard Supervisor',
        'email' => 'supervisor@boatcraft.lk',
        'phone_number' => '+94 77 111 2222',
        'password' => 'YardPass2026!',
        'password_confirmation' => 'YardPass2026!',
    ])->assertCreated();

    $userId = $createResp->json('data.id');
    expect($createResp->json('data'))->not->toHaveKey('password');
    expect($createResp->json('data.role'))->toBe('admin');

    $this->getJson("/api/admin/users/{$userId}")
        ->assertOk()
        ->assertJsonPath('data.role', 'admin');

    $this->patchJson("/api/admin/users/{$userId}/status", ['is_active' => false])
        ->assertOk()
        ->assertJsonPath('data.is_active', false);
});
