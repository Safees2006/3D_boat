<?php

use App\Enums\CustomizationRequestStatus;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\User;
use App\Services\CustomerQuotationService;
use Laravel\Sanctum\Sanctum;

function apiAdminUser(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

test('admin and customer quotation/order rest apis enforce auth, ownership, pagination, and workflow rules', function () {
    $customerUserA = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
    $customerUserB = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
    $admin = apiAdminUser();

    $boatModel = BoatModel::factory()->create(['name' => 'Coastal 19', 'model_number' => 'C-19']);
    $asset = BoatModelAsset::factory()->for($boatModel)->create(['asset_version' => '1.0.0']);
    $customerA = Customer::factory()->create(['user_id' => $customerUserA->id]);

    $approvedReq = CustomizationRequest::factory()->create([
        'customer_id' => $customerA->id,
        'user_id' => $customerUserA->id,
        'boat_model_id' => $boatModel->id,
        'boat_model_asset_id' => $asset->id,
        'model_version' => '1.0.0',
        'status' => CustomizationRequestStatus::Approved,
        'configuration' => ['schemaVersion' => 2, 'colors' => ['Hull_Main' => '#092D40'], 'patternId' => 'plain', 'boatName' => ['text' => 'Wave'], 'stickers' => []],
    ]);

    // Unauthenticated & customer denied on admin APIs; public/customer APIs removed
    $this->getJson('/api/admin/quotations')->assertUnauthorized();
    $this->getJson('/api/admin/orders')->assertUnauthorized();
    $this->getJson('/api/quotations')->assertNotFound();
    $this->getJson('/api/orders')->assertNotFound();

    Sanctum::actingAs($customerUserA);
    $this->getJson('/api/admin/quotations')->assertForbidden();
    $this->getJson('/api/admin/orders')->assertForbidden();

    // Admin creates & sends quotation via REST API
    Sanctum::actingAs($admin);
    $createRes = $this->postJson('/api/admin/quotations', [
        'customization_request_id' => $approvedReq->id,
        'currency' => 'LKR',
        'quotation_date' => now()->toDateString(),
        'valid_until' => now()->addDays(15)->toDateString(),
        'discount_type' => 'percentage',
        'discount_value' => '10.00',
        'tax_rate' => null,
        'private_notes' => 'API_SECRET_INTERNAL_NOTE',
        'items' => [
            ['item_type' => 'base_boat', 'description' => 'Coastal 19 Base', 'quantity' => 1, 'unit_rate' => '2000000.00'],
        ],
    ])->assertCreated();

    $quotationId = (int) $createRes->json('data.quotation.id');
    $quotationNumber = (string) $createRes->json('data.quotation.quotation_number');
    expect($createRes->json('data.quotation.grand_total'))->toBe('1800000.00');

    $sendRes = $this->postJson("/api/admin/quotations/{$quotationId}/send")->assertOk();
    expect($sendRes->json('data.quotation.status'))->toBe('sent');

    $this->getJson('/api/admin/quotations?per_page=10')
        ->assertOk()
        ->assertJsonPath('meta.total', 1);

    $this->getJson("/api/admin/quotations/{$quotationId}/history")
        ->assertOk()
        ->assertJsonStructure(['data' => ['revisions', 'status_histories', 'deliveries']]);

    // Public customer quotation/acceptance API endpoints are disabled
    Sanctum::actingAs($customerUserB);
    $this->getJson('/api/quotations')->assertNotFound();
    $this->getJson("/api/quotations/{$quotationNumber}")->assertNotFound();
    $this->postJson("/api/quotations/{$quotationNumber}/accept", [])->assertNotFound();

    // Accept quotation idempotently via preserved backend domain service
    $customerService = app(CustomerQuotationService::class);
    $quotation = \App\Models\Quotation::query()->findOrFail($quotationId);
    $accepted = $customerService->accept($quotation, [
        'confirm_configuration' => true,
        'confirm_pricing' => true,
        'confirm_terms' => true,
        'idempotency_key' => 'api-accept-1',
    ], $customerUserA);
    expect($accepted->revision_number)->toBe(1);

    // Duplicate idempotent call succeeds cleanly without creating duplicate acceptance
    $dup = $customerService->accept($quotation->fresh(), [
        'confirm_configuration' => true,
        'confirm_pricing' => true,
        'confirm_terms' => true,
        'idempotency_key' => 'api-accept-1',
    ], $customerUserA);
    expect($dup->id)->toBe($accepted->id);

    // Admin converts to order, updates status, adds private note, checks dashboard stats
    Sanctum::actingAs($admin);
    $convertRes = $this->postJson("/api/admin/quotations/{$quotationId}/convert-to-order")->assertCreated();
    $orderId = (int) $convertRes->json('data.order.id');
    $orderNumber = (string) $convertRes->json('data.order.order_number');

    $this->getJson('/api/admin/orders?per_page=10')
        ->assertOk()
        ->assertJsonPath('meta.total', 1);

    $this->patchJson("/api/admin/orders/{$orderId}/status", [
        'status' => 'in_production',
        'remarks' => 'Hull laminating started',
    ])->assertOk()->assertJsonPath('data.order.status', 'in_production');

    $this->postJson("/api/admin/orders/{$orderId}/notes", [
        'content' => 'INTERNAL_API_ORDER_NOTE',
    ])->assertCreated();

    $this->getJson("/api/admin/orders/{$orderId}/history")
        ->assertOk()
        ->assertJsonCount(2, 'data.status_histories')
        ->assertJsonCount(1, 'data.notes');

    // Admin Dashboard API returns accurate quotation & order stats
    $this->getJson('/api/admin/dashboard')
        ->assertOk()
        ->assertJsonPath('data.stats.total_quotations', 1)
        ->assertJsonPath('data.stats.total_orders', 1)
        ->assertJsonPath('data.stats.orders_in_production', 1)
        ->assertJsonPath('data.stats.confirmed_order_value', '1800000.00');

    // Public customer order tracking endpoints are disabled; Admin detail returns internal notes and history
    Sanctum::actingAs($customerUserA);
    $this->getJson('/api/orders')->assertNotFound();
    $this->getJson("/api/orders/{$orderNumber}")->assertNotFound();
    $this->getJson("/api/orders/{$orderNumber}/history")->assertNotFound();
});
