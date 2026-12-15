<?php

use App\Enums\CustomizationRequestStatus;
use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\User;
use App\Services\CustomizationRequestService;
use Database\Seeders\AdminSeeder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

function adminJpegBytes(): string
{
    return (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));
}

function createAdminUser(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

function createSampleSubmittedRequest(
    string $fullName = 'Sunil Fernando',
    string $phone = '+94 77 222 3344',
    string $boatName = 'Sea Hawk',
    ?BoatModel $boat = null,
    ?BoatModelAsset $asset = null,
): CustomizationRequest {
    if ($boat === null) {
        $category = BoatCategory::factory()->create(['slug' => 'cat-'.uniqid()]);
        $boat = BoatModel::factory()->for($category, 'category')->create([
            'name' => 'Ceylon 19 Day Boat',
            'slug' => 'ceylon-19-'.uniqid(),
            'model_number' => 'C19-'.strtoupper(substr(uniqid(), -5)),
        ]);
    }

    if ($asset === null) {
        $asset = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
            'asset_version' => '1.0.0-prototype',
            'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        ]);
    }

    $service = app(CustomizationRequestService::class);
    $config = [
        'schemaVersion' => 2,
        'boatModelSlug' => $boat->slug,
        'modelVersion' => $asset->asset_version,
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
            'text' => $boatName,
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
        'stickers' => [],
        'customLogo' => null,
    ];

    $result = $service->submit(
        boatModel: $boat,
        customerInput: [
            'full_name' => $fullName,
            'phone_number' => $phone,
            'email' => 'customer@example.lk',
            'address' => 'Negombo Harbour',
            'additional_requirements' => 'Reinforce bow roller.',
        ],
        configuration: $config,
        uploadedPreviewFiles: [
            'perspective' => UploadedFile::fake()->createWithContent('perspective.jpg', adminJpegBytes()),
        ],
    );

    return $result['request'];
}

test('admin seeder and artisan command initialize admin accounts safely without resetting existing passwords', function () {
    config()->set('boatcraft.admin.name', 'Yard Administrator');
    config()->set('boatcraft.admin.email', 'admin@boatcraft.lk');
    config()->set('boatcraft.admin.password', 'InitialStrongPass123!');

    $this->seed(AdminSeeder::class);

    $user = User::query()->where('email', 'admin@boatcraft.lk')->firstOrFail();
    $originalHash = $user->password;

    expect($user->isActiveAdmin())->toBeTrue();

    // Repeated seed with changed password env must NOT duplicate or reset password
    config()->set('boatcraft.admin.password', 'DifferentPassword456!');
    $this->seed(AdminSeeder::class);

    expect(User::query()->where('email', 'admin@boatcraft.lk')->count())->toBe(1);
    expect($user->fresh()->password)->toBe($originalHash);

    // Artisan command creates another Admin and blocks duplicate emails
    $this->artisan('boatcraft:create-admin', [
        '--name' => 'Second Admin',
        '--email' => 'second@boatcraft.lk',
        '--password' => 'SecurePass999!',
    ])->assertSuccessful();

    expect(User::query()->where('email', 'second@boatcraft.lk')->firstOrFail()->isActiveAdmin())->toBeTrue();

    $this->artisan('boatcraft:create-admin', [
        '--name' => 'Duplicate Admin',
        '--email' => 'admin@boatcraft.lk',
        '--password' => 'SecurePass999!',
    ])->assertFailed();
});

test('admin login enforces single admin role separation, logout, and blocks customers and disabled admins', function () {
    $customerUser = User::factory()->create([
        'email' => 'buyer@example.com',
        'password' => bcrypt('password123'),
    ]);
    $disabledAdmin = createAdminUser([
        'email' => 'disabled@boatcraft.lk',
        'password' => bcrypt('AdminPass123!'),
        'is_active' => false,
    ]);
    $activeAdmin = createAdminUser([
        'email' => 'admin@boatcraft.lk',
        'password' => bcrypt('AdminPass123!'),
    ]);

    // Unauthenticated visitors to /admin/* redirect to /admin/login
    $this->get('/admin/dashboard')->assertRedirect('/admin/login');

    // Customer cannot sign into /admin/login or visit /admin/*
    $this->post('/admin/login', [
        'email' => 'buyer@example.com',
        'password' => 'password123',
    ])->assertSessionHasErrors('email');
    $this->assertGuest();

    $this->actingAs($customerUser)->get('/admin/dashboard')->assertForbidden();
    $this->actingAs($customerUser)->get('/admin/customization-requests')->assertForbidden();
    $this->actingAs($customerUser)->get('/admin/users')->assertForbidden();

    // Disabled admin cannot sign in or access admin portal
    $this->post('/admin/login', [
        'email' => 'disabled@boatcraft.lk',
        'password' => 'AdminPass123!',
    ])->assertSessionHasErrors('email');
    $this->assertGuest();

    $this->actingAs($disabledAdmin)->get('/admin/dashboard')->assertRedirect('/admin/login');
    $this->assertGuest();

    // Active admin signs in, records last_login_at, and can log out
    $this->post('/admin/login', [
        'email' => 'admin@boatcraft.lk',
        'password' => 'AdminPass123!',
    ])->assertRedirect('/admin/dashboard');

    $this->assertAuthenticatedAs($activeAdmin);
    expect($activeAdmin->fresh()->last_login_at)->not->toBeNull();

    $this->post('/admin/logout')->assertRedirect('/admin/login');
    $this->assertGuest();
});

test('all active admins have equal access to admin modules and system user management', function () {
    Storage::fake('local');
    $adminA = createAdminUser(['name' => 'Admin Alpha']);
    $adminB = createAdminUser(['name' => 'Admin Beta']);
    $record = createSampleSubmittedRequest();

    $this->actingAs($adminA)->get('/admin/users')->assertOk();
    $this->actingAs($adminB)->get('/admin/users')->assertOk();
    $this->actingAs($adminB)->get('/admin/customers')->assertOk();

    // Any active Admin can create new Admin accounts (no role selector required)
    $this->actingAs($adminB)->post('/admin/users', [
        'name' => 'Admin Gamma',
        'email' => 'gamma@boatcraft.lk',
        'phone_number' => '+94 77 123 4567',
        'password' => 'StrongAdmin123!',
        'password_confirmation' => 'StrongAdmin123!',
        'is_active' => true,
    ])->assertRedirect();

    $gamma = User::query()->where('email', 'gamma@boatcraft.lk')->firstOrFail();
    expect($gamma->role)->toBe(User::ROLE_ADMIN);
    expect($gamma->isActiveAdmin())->toBeTrue();

    // Any active Admin can transition requests through review and approval
    $this->actingAs($adminB)
        ->patch("/admin/customization-requests/{$record->reference_number}/status", [
            'status' => CustomizationRequestStatus::UnderReview->value,
        ])->assertRedirect();

    $this->actingAs($adminA)
        ->patch("/admin/customization-requests/{$record->reference_number}/status", [
            'status' => CustomizationRequestStatus::Approved->value,
        ])->assertRedirect();

    expect($record->fresh()->status)->toBe(CustomizationRequestStatus::Approved);
});

test('dashboard renders live aggregate metrics, request listing filters, and historical 3d version restoration', function () {
    Storage::fake('local');
    $admin = createAdminUser();

    $category = BoatCategory::factory()->create(['slug' => 'coastal-'.uniqid()]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Galle 22',
        'slug' => 'galle-22',
        'model_number' => 'G22-01',
    ]);
    $v1 = BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '1.0.0-legacy',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => false,
    ]);
    // Current active asset is v2, while request uses v1
    BoatModelAsset::factory()->for($boat, 'boatModel')->create([
        'asset_version' => '2.0.0-current',
        'glb_path' => 'models/boats/fishing_boat_v2.glb',
        'is_active' => true,
    ]);

    $requestA = createSampleSubmittedRequest('Amal Silva', '+94 77 100 2000', 'Ocean Pearl', $boat, $v1);
    $requestB = createSampleSubmittedRequest('Kasun Dias', '+94 71 999 8888', 'Blue Marlin');

    $this->actingAs($admin)
        ->get('/admin/dashboard')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('dashboard.stats.total_requests', 2)
            ->where('dashboard.stats.submitted_requests', 2)
            ->where('dashboard.stats.pending_requests', 2)
            ->where('dashboard.stats.total_customers', 2)
            ->where('dashboard.stats.total_boat_models', 2)
            ->has('dashboard.monthly_requests')
            ->has('dashboard.status_distribution', 6)
            ->has('dashboard.top_boat_models')
        );

    $this->actingAs($admin)
        ->get('/admin/customization-requests?search=Ocean+Pearl')
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/customization-requests/index')
            ->has('requests.data', 1)
            ->where('requests.data.0.referenceNumber', $requestA->reference_number)
        );

    // Request detail restores EXACT historical v1 GLB asset instead of substituting v2
    $this->actingAs($admin)
        ->get("/admin/customization-requests/{$requestA->reference_number}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/customization-requests/show')
            ->where('requestDetail.modelVersion', '1.0.0-legacy')
            ->where('requestDetail.configuratorModel.modelUrl', '/models/boats/fishing_boat_prototype.glb')
            ->where('requestDetail.configuratorModel.assetAvailable', true)
            ->where('requestDetail.assetError', null)
        );

    $v1->update(['glb_path' => '']);
    $this->actingAs($admin)
        ->get("/admin/customization-requests/{$requestA->reference_number}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('requestDetail.configuratorModel.assetAvailable', false)
            ->where('requestDetail.configuratorModel.modelUrl', null)
            ->where('requestDetail.assetError', fn ($err) => is_string($err) && str_contains($err, '1.0.0-legacy'))
        );

    expect($requestB->reference_number)->not->toBe($requestA->reference_number);
});

test('request workflow enforces valid transitions, required reasons, assignment, internal notes, audit trail, notifications, pdf, and safe csv export', function () {
    Storage::fake('local');
    $adminA = createAdminUser(['name' => 'Lead Reviewer']);
    $adminB = createAdminUser(['name' => 'Second Reviewer']);
    $regularCustomerUser = User::factory()->create();

    $record = createSampleSubmittedRequest('=MaliciousName', '+94 77 444 5566', '@FormulaBoat');

    // Notification delivered only to active Admin users
    expect($adminA->notifications()->count())->toBe(1);
    expect($adminB->notifications()->count())->toBe(1);
    expect($regularCustomerUser->notifications()->count())->toBe(0);

    // Invalid jump Submitted -> Approved is blocked
    $this->actingAs($adminA)
        ->patch("/admin/customization-requests/{$record->reference_number}/status", [
            'status' => CustomizationRequestStatus::Approved->value,
        ])->assertSessionHasErrors('status');

    // Start Review
    $this->actingAs($adminA)
        ->patch("/admin/customization-requests/{$record->reference_number}/status", [
            'status' => CustomizationRequestStatus::UnderReview->value,
        ])->assertRedirect();

    // Changes Requested requires non-empty reason
    $this->actingAs($adminA)
        ->patch("/admin/customization-requests/{$record->reference_number}/status", [
            'status' => CustomizationRequestStatus::ChangesRequested->value,
            'reason' => '',
        ])->assertSessionHasErrors('reason');

    $this->actingAs($adminA)
        ->patch("/admin/customization-requests/{$record->reference_number}/status", [
            'status' => CustomizationRequestStatus::ChangesRequested->value,
            'reason' => 'Confirm gunwale colour contrast with marine beading.',
        ])->assertRedirect();

    // Assign Reviewer
    $this->actingAs($adminA)
        ->patch("/admin/customization-requests/{$record->reference_number}/assignment", [
            'assigned_to' => $adminB->id,
        ])->assertRedirect();

    expect($record->fresh()->assigned_to)->toBe($adminB->id);

    // Add internal note
    $this->actingAs($adminB)
        ->post("/admin/customization-requests/{$record->reference_number}/notes", [
            'content' => 'Initial FRP layup check complete.',
        ])->assertRedirect();

    $note = $record->notes()->firstOrFail();
    expect($note->content)->toBe('Initial FRP layup check complete.');

    // Resume review -> Reject with reason -> cannot reopen Rejected request
    $this->actingAs($adminA)->patch("/admin/customization-requests/{$record->reference_number}/status", [
        'status' => CustomizationRequestStatus::UnderReview->value,
    ])->assertRedirect();

    $this->actingAs($adminA)->patch("/admin/customization-requests/{$record->reference_number}/status", [
        'status' => CustomizationRequestStatus::Rejected->value,
        'reason' => 'Unsupported custom bracket dimensions.',
    ])->assertRedirect();

    expect($record->fresh()->status)->toBe(CustomizationRequestStatus::Rejected);

    $this->actingAs($adminA)->patch("/admin/customization-requests/{$record->reference_number}/status", [
        'status' => CustomizationRequestStatus::Approved->value,
    ])->assertSessionHasErrors('status');

    expect($record->statusHistories()->count())->toBe(5);
    expect($record->activityLogs()->count())->toBeGreaterThanOrEqual(6);

    // PDF download & CSV formula-injection neutralization
    $pdfResp = $this->actingAs($adminA)->get("/admin/customization-requests/{$record->reference_number}/pdf");
    $pdfResp->assertOk();
    expect($pdfResp->headers->get('content-type'))->toContain('application/pdf');
    expect($pdfResp->getContent())->toStartWith('%PDF-');

    $csvResp = $this->actingAs($adminA)->get('/admin/customization-requests/export');
    $csvResp->assertOk();
    $csvContent = $csvResp->streamedContent();
    expect($csvContent)->toContain("'=MaliciousName");
    expect($csvContent)->toContain("'@FormulaBoat");

    $notif = $adminA->unreadNotifications()->firstOrFail();
    $this->actingAs($adminA)->patch("/admin/notifications/{$notif->id}/read")->assertRedirect();
    expect($adminA->unreadNotifications()->count())->toBe(0);
});

test('customer edits preserve snapshots, deactivation revokes tokens, and final active admin cannot be deactivated', function () {
    Storage::fake('local');
    $adminA = createAdminUser(['name' => 'Primary Admin']);
    $adminB = createAdminUser(['name' => 'Secondary Admin']);

    $record = createSampleSubmittedRequest('Old Customer Name', '+94 77 333 4444');
    $customer = Customer::query()->findOrFail($record->customer_id);

    $this->actingAs($adminA)
        ->patch("/admin/customers/{$customer->id}", [
            'full_name' => 'Updated Customer Name',
            'phone_number' => '+94 77 555 6666',
            'email' => 'updated@example.lk',
            'address' => 'Galle Fort',
        ])->assertRedirect();

    expect($customer->fresh()->full_name)->toBe('Updated Customer Name');
    expect($record->fresh()->customer_snapshot['full_name'])->toBe('Old Customer Name');

    // Admin A deactivates Admin B (revoking tokens)
    $adminB->createToken('test-token');
    $this->actingAs($adminA)->patch("/admin/users/{$adminB->id}/status", [
        'is_active' => false,
    ])->assertRedirect();

    expect($adminB->fresh()->is_active)->toBeFalse();
    expect($adminB->tokens()->count())->toBe(0);

    // Final active Admin (Admin A) cannot deactivate self or final active account
    $this->actingAs($adminA)->patch("/admin/users/{$adminA->id}/status", [
        'is_active' => false,
    ])->assertSessionHasErrors('is_active');

    // Profile update never elevates customer role via mass assignment
    $customerAccount = User::factory()->create();
    $customerAccount->forceFill(['role' => User::ROLE_ADMIN])->save();
    $customerAccount->forceFill(['role' => User::ROLE_CUSTOMER])->save();

    $this->actingAs($customerAccount)->patch('/admin/profile', [
        'name' => 'Attempted Escalation',
        'email' => $customerAccount->email,
        'role' => User::ROLE_ADMIN,
    ])->assertForbidden();

    expect($customerAccount->fresh()->role)->toBe(User::ROLE_CUSTOMER);
});
