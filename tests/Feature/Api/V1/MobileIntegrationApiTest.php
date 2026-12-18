<?php

use App\Enums\CustomizationRequestStatus;
use App\Enums\OrderStatus;
use App\Enums\QuotationStatus;
use App\Models\BoatCategory;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestAsset;
use App\Models\DesignPattern;
use App\Models\Order;
use App\Models\Quotation;
use App\Models\Sticker;
use App\Models\User;
use App\Services\Admin\AdminCustomizationRequestService;
use App\Services\Admin\AdminOrderService;
use App\Services\Admin\AdminQuotationService;
use App\Services\CustomerQuotationService;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Sanctum\Sanctum;

function createPublishedBoatWithActiveAsset(): array
{
    $category = BoatCategory::factory()->create(['is_active' => true]);
    $boat = BoatModel::factory()->for($category, 'category')->create([
        'name' => 'Negombo Coastal 21',
        'slug' => 'negombo-coastal-21',
        'model_number' => 'NC-21',
        'is_active' => true,
        'is_published' => true,
    ]);
    $asset = BoatModelAsset::factory()->for($boat)->create([
        'asset_version' => '1.0.0',
        'glb_path' => 'models/boats/fishing_boat_prototype.glb',
        'is_active' => true,
    ]);
    BoatPart::factory()->create([
        'boat_model_asset_id' => $asset->id,
        'part_key' => 'Hull_Main',
        'display_name' => 'Main Hull',
        'mesh_names' => ['Hull_Main_Port', 'Hull_Main_Starboard'],
        'default_color' => '#126B9A',
        'is_customizable' => true,
        'is_active' => true,
    ]);

    return [$boat, $asset];
}

test('mobile customer auth endpoints register customer only, block admins and disabled users, and support logout/reset', function () {
    $reg = $this->postJson('/api/v1/auth/register', [
        'name' => 'Nimal Fernando',
        'email' => 'NIMAL@example.com',
        'phone_number' => '+94771234567',
        'password' => 'SecurePass123!',
        'password_confirmation' => 'SecurePass123!',
        'device_name' => 'Pixel 8',
    ]);

    $reg->assertCreated()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.token_type', 'Bearer')
        ->assertJsonPath('data.user.role', User::ROLE_CUSTOMER)
        ->assertJsonPath('data.user.email', 'nimal@example.com');

    $token = (string) $reg->json('data.token');
    expect($token)->not->toBe('');

    // Customer cannot access admin APIs
    $this->withToken($token)->getJson('/api/v1/admin/dashboard')->assertForbidden();

    // Authenticated customer profile retrieval and update
    $this->withToken($token)->getJson('/api/v1/auth/me')
        ->assertOk()
        ->assertJsonPath('data.email', 'nimal@example.com');

    $this->withToken($token)->patchJson('/api/v1/auth/me', [
        'name' => 'Nimal K. Fernando',
        'email' => 'nimal@example.com',
        'phone_number' => '+94779998888',
    ])->assertOk()->assertJsonPath('data.name', 'Nimal K. Fernando');

    // Admin cannot log in through customer mobile login endpoint
    $admin = User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'email' => 'yardadmin@example.com',
        'password' => 'AdminPass123!',
        'is_active' => true,
    ]);
    $this->postJson('/api/v1/auth/login', [
        'email' => 'yardadmin@example.com',
        'password' => 'AdminPass123!',
    ])->assertForbidden();

    // Inactive customer blocked on login
    $inactive = User::factory()->create([
        'role' => User::ROLE_CUSTOMER,
        'email' => 'locked@example.com',
        'password' => 'CustomerPass123!',
        'is_active' => false,
    ]);
    $this->postJson('/api/v1/auth/login', [
        'email' => 'locked@example.com',
        'password' => 'CustomerPass123!',
    ])->assertForbidden();

    // Logout revokes current Sanctum token
    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();
    app('auth')->forgetGuards();
    $this->withToken($token)->getJson('/api/v1/auth/me')->assertUnauthorized();

    // Password reset for customer revokes older tokens
    $user = User::query()->where('email', 'nimal@example.com')->firstOrFail();
    $resetToken = Password::createToken($user);
    $this->postJson('/api/v1/auth/forgot-password', ['email' => 'nimal@example.com'])->assertOk();
    $this->postJson('/api/v1/auth/reset-password', [
        'token' => $resetToken,
        'email' => 'nimal@example.com',
        'password' => 'BrandNewPass456!',
        'password_confirmation' => 'BrandNewPass456!',
    ])->assertOk();

    $this->postJson('/api/v1/auth/login', [
        'email' => 'nimal@example.com',
        'password' => 'BrandNewPass456!',
    ])->assertOk()->assertJsonPath('data.user.email', 'nimal@example.com');

    expect($admin->isAdmin())->toBeTrue()
        ->and($inactive->is_active)->toBeFalse();
});

test('mobile draft listing, patch update, request pdf export, and quotation/order status filters enforce ownership', function () {
    [$boat, $asset] = createPublishedBoatWithActiveAsset();
    $customerUser = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
    $otherUser = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);

    BoatCustomizationDraft::factory()->create([
        'user_id' => $customerUser->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'title' => 'Active Reef Design',
        'expires_at' => now()->addDays(15),
    ]);
    BoatCustomizationDraft::factory()->create([
        'user_id' => $customerUser->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'title' => 'Expired Draft Hidden',
        'expires_at' => now()->subDay(),
    ]);
    BoatCustomizationDraft::factory()->create([
        'user_id' => $otherUser->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'title' => 'Other User Draft',
        'expires_at' => now()->addDays(15),
    ]);

    $this->getJson('/api/v1/customization-drafts')->assertUnauthorized();

    Sanctum::actingAs($customerUser);
    $draftList = $this->getJson('/api/v1/customization-drafts')->assertOk();
    expect($draftList->json('meta.total'))->toBe(1)
        ->and($draftList->json('data.0.title'))->toBe('Active Reef Design');

    $draftId = (int) $draftList->json('data.0.id');
    $this->patchJson("/api/v1/customization-drafts/{$draftId}", [
        'title' => 'Renamed Mobile Design',
        'configuration' => [
            'schemaVersion' => 2,
            'boatModelSlug' => $boat->slug,
            'colors' => ['Hull_Main' => '#0891B2'],
        ],
    ])->assertOk()->assertJsonPath('data.draft.title', 'Renamed Mobile Design');

    // Request PDF download via REST API v1
    $customerRecord = Customer::factory()->create(['user_id' => $customerUser->id]);
    $req = CustomizationRequest::factory()->create([
        'user_id' => $customerUser->id,
        'customer_id' => $customerRecord->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'model_version' => '1.0.0',
        'status' => CustomizationRequestStatus::Approved,
        'configuration' => ['schemaVersion' => 2, 'colors' => ['Hull_Main' => '#126B9A'], 'boatName' => ['text' => 'MARINER'], 'stickers' => []],
    ]);

    $this->get("/api/v1/customization-requests/{$req->reference_number}/pdf")
        ->assertOk()
        ->assertHeader('content-type', 'application/pdf');

    // Quotation and order status filters (draft quotation + sent quotation -> converted order)
    $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'is_active' => true]);
    /** @var AdminQuotationService $quotService */
    $quotService = app(AdminQuotationService::class);
    $quotService->create($req, [
        'quotation_date' => now()->toDateString(),
        'valid_until' => now()->addDays(10)->toDateString(),
        'discount_type' => 'none',
        'discount_value' => '0.00',
        'issue_immediately' => false,
        'items' => [['item_type' => 'base_boat', 'description' => 'Draft Hull', 'quantity' => 1, 'unit_rate' => '1000000.00']],
    ], $admin);

    $sentRes = $quotService->create($req, [
        'quotation_date' => now()->toDateString(),
        'valid_until' => now()->addDays(10)->toDateString(),
        'discount_type' => 'none',
        'discount_value' => '0.00',
        'issue_immediately' => true,
        'items' => [['item_type' => 'base_boat', 'description' => 'Sent Hull', 'quantity' => 1, 'unit_rate' => '1200000.00']],
    ], $admin);
    /** @var Quotation $sentQuotation */
    $sentQuotation = $sentRes['quotation'];

    Order::query()->create([
        'order_number' => 'ORD-2026-009901',
        'quotation_id' => $sentQuotation->id,
        'quotation_revision_id' => $sentQuotation->revisions()->firstOrFail()->id,
        'customization_request_id' => $req->id,
        'customer_id' => $customerRecord->id,
        'user_id' => $customerUser->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'model_version' => '1.0.0',
        'schema_version' => 2,
        'status' => OrderStatus::InProduction,
        'currency' => 'LKR',
        'order_date' => now()->toDateString(),
        'subtotal' => '1200000.00',
        'discount_amount' => '0.00',
        'tax_amount' => '0.00',
        'grand_total' => '1200000.00',
        'configuration' => ['schemaVersion' => 2, 'colors' => ['Hull_Main' => '#126B9A']],
        'customer_snapshot' => ['full_name' => 'Customer', 'phone_number' => '+94771234567'],
        'boat_snapshot' => ['name' => $boat->name, 'model_number' => $boat->model_number],
        'confirmed_at' => now(),
    ]);

    // Draft quotations remain excluded from customer list; sent filter works
    $this->getJson('/api/v1/quotations')->assertOk()->assertJsonPath('meta.total', 1);
    $this->getJson('/api/v1/quotations?status=sent')->assertOk()->assertJsonPath('meta.total', 1);
    $this->getJson('/api/v1/quotations?status=draft')->assertUnprocessable();

    $this->getJson('/api/v1/orders?status=in_production')->assertOk()->assertJsonPath('meta.total', 1);
    $this->getJson('/api/v1/orders?status=delivered')->assertOk()->assertJsonPath('meta.total', 0);

    // Other user forbidden from downloading first user's request PDF
    Sanctum::actingAs($otherUser);
    $this->get("/api/v1/customization-requests/{$req->reference_number}/pdf")->assertForbidden();
});

test('mobile webview session issues single-use launch code and renders mobile configurator page', function () {
    [$boat, $asset] = createPublishedBoatWithActiveAsset();
    $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
    $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'is_active' => true]);

    $draft = BoatCustomizationDraft::factory()->create([
        'user_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'model_version' => '1.0.0',
        'configuration' => [
            'schemaVersion' => 2,
            'boatModelSlug' => $boat->slug,
            'modelVersion' => '1.0.0',
            'colors' => ['Hull_Main' => '#F59E0B'],
        ],
    ]);

    // Admin tokens rejected from mobile WebView session launcher
    Sanctum::actingAs($admin);
    $this->postJson('/api/v1/mobile/webview-session', [
        'boat_model_slug' => $boat->slug,
    ])->assertForbidden();

    // Customer obtains 60s single-use WebView launch URL
    Sanctum::actingAs($customer);
    $sessionRes = $this->postJson('/api/v1/mobile/webview-session', [
        'boat_model_slug' => $boat->slug,
        'draft_id' => $draft->id,
        'theme' => 'dark',
    ])->assertCreated();

    $launchUrl = (string) $sessionRes->json('data.launch_url');
    expect($launchUrl)->toContain('/mobile/webview-launch?code=');

    $code = parse_url($launchUrl, PHP_URL_QUERY);
    parse_str((string) $code, $query);

    // First redemption logs customer into WebView session and redirects cleanly
    $redirect = $this->get("/mobile/webview-launch?code={$query['code']}");
    $redirect->assertRedirect();
    $targetUrl = (string) $redirect->headers->get('Location');
    expect($targetUrl)->toContain("/mobile/boats/{$boat->slug}/customize")
        ->and($targetUrl)->toContain('theme=dark')
        ->and($targetUrl)->not->toContain($query['code']);

    // Single-use launch code expires immediately on second attempt
    $this->get("/mobile/webview-launch?code={$query['code']}")->assertStatus(410);

    // Mobile configurator renders cleanly with restored draft
    $this->get("/mobile/boats/{$boat->slug}/customize?draft={$draft->id}&theme=dark")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('mobile/boat-configurator')
            ->where('boatModel.slug', $boat->slug)
            ->where('restoredDraft.id', $draft->id)
            ->where('initialTheme', 'dark'));
});

test('customer notifications record status, quotation, and customer-visible order updates and enforce isolation', function () {
    [$boat, $asset] = createPublishedBoatWithActiveAsset();
    $customerUser = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
    $otherUser = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
    $admin = User::factory()->create(['role' => User::ROLE_ADMIN, 'is_active' => true]);
    $customer = Customer::factory()->create(['user_id' => $customerUser->id]);

    $req = CustomizationRequest::factory()->create([
        'user_id' => $customerUser->id,
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'model_version' => '1.0.0',
        'status' => CustomizationRequestStatus::Submitted,
        'configuration' => ['schemaVersion' => 2, 'colors' => ['Hull_Main' => '#126B9A']],
    ]);

    /** @var AdminCustomizationRequestService $reqService */
    $reqService = app(AdminCustomizationRequestService::class);
    $reqService->transitionStatus($req, CustomizationRequestStatus::UnderReview, $admin);
    $approved = $reqService->transitionStatus($req->fresh(), CustomizationRequestStatus::Approved, $admin);

    /** @var AdminQuotationService $quotService */
    $quotService = app(AdminQuotationService::class);
    $quotationResult = $quotService->create($approved, [
        'quotation_date' => now()->toDateString(),
        'valid_until' => now()->addDays(10)->toDateString(),
        'discount_type' => 'none',
        'discount_value' => '0.00',
        'private_notes' => 'INTERNAL_ADMIN_ONLY_MARGIN',
        'issue_immediately' => true,
        'items' => [
            ['item_type' => 'base_boat', 'description' => 'Negombo Coastal 21 Build', 'quantity' => 1, 'unit_rate' => '1500000.00'],
        ],
    ], $admin);

    $quotation = $quotationResult['quotation'];

    // Real customer acceptance via CustomerQuotationService + admin order conversion & milestone updates
    app(CustomerQuotationService::class)->accept($quotation->fresh(), [
        'revision_number' => 1,
        'confirm_configuration' => true,
        'confirm_pricing' => true,
        'confirm_terms' => true,
    ], $customerUser);

    /** @var AdminOrderService $orderService */
    $orderService = app(AdminOrderService::class);
    $orderResult = $orderService->convertFromQuotation($quotation->fresh(), $admin, []);
    $order = $orderResult['order'];

    // Hidden update should NOT dispatch a customer notification
    $orderService->updateStatus($order, [
        'status' => OrderStatus::AwaitingProduction->value,
        'remarks' => 'Internal workshop bay prep',
        'customer_visible' => false,
    ], $admin);

    // Visible update SHOULD dispatch a customer notification
    $orderService->updateStatus($order->fresh(), [
        'status' => OrderStatus::InProduction->value,
        'remarks' => 'Hull layup started in Negombo yard.',
        'customer_visible' => true,
    ], $admin);

    Sanctum::actingAs($customerUser);
    $notifRes = $this->getJson('/api/v1/notifications')->assertOk();
    // 2 request status changes + 1 quotation issued + 1 order confirmed + 1 visible order status update = 5
    expect($notifRes->json('meta.total'))->toBe(5)
        ->and(json_encode($notifRes->json('data')))->not->toContain('INTERNAL_ADMIN_ONLY_MARGIN')
        ->and(json_encode($notifRes->json('data')))->not->toContain('Internal workshop bay prep');

    $this->getJson('/api/v1/notifications/unread-count')
        ->assertOk()
        ->assertJsonPath('data.unread_count', 5);

    $firstId = (string) $notifRes->json('data.0.id');

    // Other customer cannot mark first customer's notification read
    Sanctum::actingAs($otherUser);
    $this->postJson("/api/v1/notifications/{$firstId}/read")->assertNotFound();

    Sanctum::actingAs($customerUser);
    $this->postJson("/api/v1/notifications/{$firstId}/read")
        ->assertOk()
        ->assertJsonPath('data.unread_count', 4);

    $this->postJson('/api/v1/notifications/read-all')
        ->assertOk()
        ->assertJsonPath('data.unread_count', 0);
});

test('prune expired command deletes expired drafts and unattached temporary upload files safely', function () {
    Storage::fake('local');
    [$boat, $asset] = createPublishedBoatWithActiveAsset();
    $customer = Customer::factory()->create();

    $expiredDraft = BoatCustomizationDraft::factory()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'expires_at' => now()->subDays(2),
    ]);
    $activeDraft = BoatCustomizationDraft::factory()->create([
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
        'expires_at' => now()->addDays(10),
    ]);

    Storage::disk('local')->put('customizations/temp/old-logo.png', 'old');
    Storage::disk('local')->put('customizations/requests/kept-logo.png', 'kept');

    $expiredTempAsset = CustomizationRequestAsset::factory()->create([
        'storage_disk' => 'local',
        'storage_path' => 'customizations/temp/old-logo.png',
        'draft_id' => null,
        'customization_request_id' => null,
        'expires_at' => now()->subHours(5),
    ]);

    $req = CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $asset->id,
    ]);
    $attachedAsset = CustomizationRequestAsset::factory()->create([
        'storage_disk' => 'local',
        'storage_path' => 'customizations/requests/kept-logo.png',
        'customization_request_id' => $req->id,
        'expires_at' => now()->subHours(5),
    ]);

    $this->artisan('boatcraft:prune-expired')->assertSuccessful();

    expect(BoatCustomizationDraft::query()->find($expiredDraft->id))->toBeNull()
        ->and(BoatCustomizationDraft::query()->find($activeDraft->id))->not->toBeNull()
        ->and(CustomizationRequestAsset::query()->find($expiredTempAsset->id))->toBeNull()
        ->and(CustomizationRequestAsset::query()->find($attachedAsset->id))->not->toBeNull();

    Storage::disk('local')->assertMissing('customizations/temp/old-logo.png');
    Storage::disk('local')->assertExists('customizations/requests/kept-logo.png');
});

test('mobile webview routes bypass loopback vite hot file and serve compiled build assets cleanly', function () {
    [$boat] = createPublishedBoatWithActiveAsset();
    $manifestPath = public_path('build/manifest.json');
    $hotPath = public_path('hot');

    $createdManifest = false;
    if (! file_exists($manifestPath)) {
        @mkdir(dirname($manifestPath), 0777, true);
        file_put_contents($manifestPath, json_encode([
            'resources/js/app.tsx' => [
                'file' => 'assets/app-test.js',
                'src' => 'resources/js/app.tsx',
                'isEntry' => true,
            ],
            'resources/js/pages/mobile/boat-configurator.tsx' => [
                'file' => 'assets/mobile-config-test.js',
                'src' => 'resources/js/pages/mobile/boat-configurator.tsx',
                'isDynamicEntry' => true,
            ],
            'resources/js/pages/customer/boat-configurator.tsx' => [
                'file' => 'assets/web-config-test.js',
                'src' => 'resources/js/pages/customer/boat-configurator.tsx',
                'isDynamicEntry' => true,
            ],
        ]));
        $createdManifest = true;
    }

    $previousHot = file_exists($hotPath) ? file_get_contents($hotPath) : null;
    file_put_contents($hotPath, "http://[::1]:5173\n");

    try {
        // Mobile route via emulator host must use compiled manifest assets, never [::1]:5173/@react-refresh
        $mobileResponse = $this->get("http://10.0.2.2:8000/mobile/boats/{$boat->slug}/customize");
        $mobileResponse->assertOk();
        $mobileHtml = $mobileResponse->getContent();
        expect($mobileHtml)
            ->not->toContain('[::1]:5173')
            ->not->toContain('@react-refresh')
            ->toContain('/build/assets/');

        // Standard web route from Android WebView/non-loopback host also bypasses loopback hot server
        $emulatorWebResponse = $this->get("http://10.0.2.2:8000/boats/{$boat->slug}/customize");
        $emulatorWebResponse->assertOk();
        expect($emulatorWebResponse->getContent())
            ->not->toContain('[::1]:5173')
            ->not->toContain('@react-refresh')
            ->toContain('/build/assets/');

        // Desktop localhost continues to use Vite HMR when hot file is active
        $desktopResponse = $this->get("http://localhost:8000/boats/{$boat->slug}/customize");
        $desktopResponse->assertOk();
        expect($desktopResponse->getContent())->toContain('http://[::1]:5173/@react-refresh');
    } finally {
        if ($previousHot !== null) {
            file_put_contents($hotPath, $previousHot);
        } elseif (file_exists($hotPath)) {
            @unlink($hotPath);
        }

        if ($createdManifest && file_exists($manifestPath)) {
            @unlink($manifestPath);
        }
    }
});

test('mobile catalogue customization options resolve pattern and sticker image urls safely for api consumers', function () {
    [$boat, $asset] = createPublishedBoatWithActiveAsset();

    DesignPattern::query()->create([
        'name' => 'Coastline Wave',
        'code' => 'wave_custom',
        'description' => 'Coastal wave',
        'preview_image_path' => 'storage/patterns/wave-preview.png',
        'renderer_type' => 'procedural',
        'primary_default_color' => '#0891B2',
        'secondary_default_color' => '#FFFFFF',
        'accent_default_color' => '#F59E0B',
        'customizable_channels' => ['primary', 'secondary', 'accent'],
        'sort_order' => 1,
        'is_active' => true,
    ]);

    Sticker::query()->create([
        'name' => 'Marlin Emblem',
        'code' => 'marlin_emblem',
        'category' => 'fish',
        'image_path' => 'storage/stickers/marlin.svg',
        'default_scale' => 1.0,
        'default_rotation' => 0,
        'supports_color_customization' => true,
        'sort_order' => 1,
        'is_active' => true,
    ]);

    $response = $this->getJson("http://10.0.2.2:8000/api/v1/boat-models/{$boat->slug}/customization-options");
    $response->assertOk()
        ->assertJsonPath('data.asset.glb_url', 'http://10.0.2.2:8000/models/boats/fishing_boat_prototype.glb')
        ->assertJsonPath('data.design_patterns.0.preview_image_url', 'http://10.0.2.2:8000/storage/patterns/wave-preview.png')
        ->assertJsonPath('data.stickers.0.image_url', 'http://10.0.2.2:8000/storage/stickers/marlin.svg');
});
