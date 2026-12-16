<?php

use App\Enums\CustomizationRequestStatus;
use App\Enums\OrderStatus;
use App\Enums\QuotationStatus;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPricingRule;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\Order;
use App\Models\Quotation;
use App\Models\User;
use App\Notifications\OrderCreatedNotification;
use App\Notifications\OrderStatusUpdatedNotification;
use App\Notifications\QuotationAcceptedNotification;
use Illuminate\Support\Facades\Notification;

function salesAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

function makeApprovedRequestForSales(User $customerUser = null): CustomizationRequest
{
    $boatModel = BoatModel::factory()->create(['name' => 'Marine 22ft FRP', 'model_number' => 'M-22']);
    $asset = BoatModelAsset::factory()->for($boatModel)->create(['asset_version' => '1.0.0']);
    $customer = Customer::factory()->create([
        'user_id' => $customerUser?->id,
        'full_name' => 'Kasun Perera',
        'phone_number' => '+94771234567',
        'email' => 'kasun@example.com',
    ]);

    return CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'user_id' => $customerUser?->id,
        'boat_model_id' => $boatModel->id,
        'boat_model_asset_id' => $asset->id,
        'model_version' => '1.0.0',
        'status' => CustomizationRequestStatus::Approved,
        'approved_at' => now(),
        'configuration' => [
            'schemaVersion' => 2,
            'colors' => ['Hull_Main' => '#126B9A', 'Interior' => '#FFFFFF'],
            'patternId' => 'classic_stripe',
            'boatName' => ['text' => 'Samudra', 'fontFamily' => 'english', 'side' => 'both'],
            'stickers' => [],
        ],
        'customer_snapshot' => [
            'full_name' => 'Kasun Perera',
            'phone_number' => '+94771234567',
            'email' => 'kasun@example.com',
            'address' => 'Negombo, Sri Lanka',
        ],
        'boat_snapshot' => [
            'name' => 'Marine 22ft FRP',
            'slug' => $boatModel->slug,
            'model_number' => 'M-22',
        ],
    ]);
}

test('quotation cannot be created from non-approved customization request', function () {
    $admin = salesAdmin();
    $boatModel = BoatModel::factory()->create();
    $asset = BoatModelAsset::factory()->for($boatModel)->create();
    $customer = Customer::factory()->create();
    $submittedReq = CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boatModel->id,
        'boat_model_asset_id' => $asset->id,
        'status' => CustomizationRequestStatus::Submitted,
    ]);

    $this->actingAs($admin)
        ->get("/admin/quotations/create/{$submittedReq->reference_number}")
        ->assertSessionHasErrors('customization_request_id');

    $this->actingAs($admin)
        ->post('/admin/quotations', [
            'customization_request_id' => $submittedReq->id,
            'currency' => 'LKR',
            'quotation_date' => now()->toDateString(),
            'valid_until' => now()->addDays(14)->toDateString(),
            'discount_type' => 'none',
            'items' => [
                ['item_type' => 'base_boat', 'description' => 'Base', 'quantity' => 1, 'unit_rate' => 1000000],
            ],
        ])
        ->assertSessionHasErrors('customization_request_id');
});

test('full quotation, revision preservation, guest acceptance, conversion to order, and order status workflow', function () {
    Notification::fake();

    $admin = salesAdmin();
    $approvedReq = makeApprovedRequestForSales();

    BoatPricingRule::query()->create([
        'boat_model_id' => $approvedReq->boat_model_id,
        'category' => 'base_boat',
        'name' => 'FRP Hull Base Build',
        'charge_type' => 'fixed',
        'currency' => 'LKR',
        'unit_price' => '2500000.00',
        'is_active' => true,
    ]);

    // 1. Create Draft quotation
    $this->actingAs($admin)
        ->post('/admin/quotations', [
            'customization_request_id' => $approvedReq->id,
            'currency' => 'LKR',
            'quotation_date' => now()->toDateString(),
            'valid_until' => now()->addDays(14)->toDateString(),
            'estimated_completion_date' => now()->addDays(45)->toDateString(),
            'discount_type' => 'fixed',
            'discount_value' => '50000.00',
            'tax_rate' => null,
            'terms_and_conditions' => '50% mobilization deposit after confirmation.',
            'customer_notes' => 'Delivery to Negombo jetty.',
            'private_notes' => 'Internal margin check: 14%',
            'items' => [
                ['item_type' => 'base_boat', 'description' => 'FRP Hull Base Build', 'quantity' => 1, 'unit_rate' => '2500000.00'],
                ['item_type' => 'boat_name', 'description' => 'Hull Name Printing', 'quantity' => 1, 'unit_rate' => '15000.00'],
            ],
        ])
        ->assertRedirect();

    $quotation = Quotation::query()->firstOrFail();
    expect($quotation->quotation_number)->toMatch('/^QT-\d{4}-000001$/');
    expect($quotation->status)->toBe(QuotationStatus::Draft);
    expect((string) $quotation->subtotal)->toBe('2515000.00');
    expect((string) $quotation->discount_amount)->toBe('50000.00');
    expect((string) $quotation->grand_total)->toBe('2465000.00');
    expect($quotation->revisions()->count())->toBe(1);

    // 2. Edit Draft cleanly
    $this->actingAs($admin)
        ->patch("/admin/quotations/{$quotation->id}", [
            'currency' => 'LKR',
            'quotation_date' => now()->toDateString(),
            'valid_until' => now()->addDays(20)->toDateString(),
            'discount_type' => 'fixed',
            'discount_value' => '15000.00',
            'tax_rate' => null,
            'terms_and_conditions' => 'Updated draft terms.',
            'items' => [
                ['item_type' => 'base_boat', 'description' => 'FRP Hull Base Build', 'quantity' => 1, 'unit_rate' => '2500000.00'],
            ],
        ])
        ->assertSessionHasNoErrors();

    $quotation->refresh();
    expect((string) $quotation->grand_total)->toBe('2485000.00');

    // 3. Issue Draft -> Sent (captures guest share link)
    $sendResponse = $this->actingAs($admin)->post("/admin/quotations/{$quotation->id}/send");
    $sendResponse->assertSessionHas('quotation_share_url');
    $shareUrl = session('quotation_share_url');
    parse_str((string) parse_url((string) $shareUrl, PHP_URL_QUERY), $query);
    $guestToken = $query['token'] ?? '';
    expect($guestToken)->not->toBe('');

    $quotation->refresh();
    expect($quotation->status)->toBe(QuotationStatus::Sent);

    // Reference alone without token must be rejected
    auth()->logout();
    $this->get("/quotations/{$quotation->quotation_number}")->assertForbidden();

    // Valid token renders customer quotation & downloads PDF (without private_notes)
    $this->get("/quotations/{$quotation->quotation_number}?token={$guestToken}")
        ->assertOk()
        ->assertDontSee('Internal margin check: 14%');

    $pdfResp = $this->get("/quotations/{$quotation->quotation_number}/pdf?token={$guestToken}");
    $pdfResp->assertOk();
    expect((string) $pdfResp->headers->get('content-type'))->toContain('application/pdf');

    // 4. Customer requests changes -> Admin revises cleanly preserving Rev #1
    $this->post("/quotations/{$quotation->quotation_number}/request-changes?token={$guestToken}", [
        'remarks' => 'Please adjust the price with marine ladder add-on.',
    ])->assertRedirect();

    $quotation->refresh();
    expect($quotation->status)->toBe(QuotationStatus::ChangesRequested);

    $this->actingAs($admin)
        ->post("/admin/quotations/{$quotation->id}/revise", [
            'revision_reason' => 'Added stainless boarding ladder and issued Rev #2.',
            'currency' => 'LKR',
            'quotation_date' => now()->toDateString(),
            'valid_until' => now()->addDays(21)->toDateString(),
            'discount_type' => 'none',
            'discount_value' => '0',
            'tax_rate' => null,
            'terms_and_conditions' => 'Rev 2 approved terms.',
            'issue_immediately' => true,
            'items' => [
                ['item_type' => 'base_boat', 'description' => 'FRP Hull Base Build', 'quantity' => 1, 'unit_rate' => '2500000.00'],
                ['item_type' => 'other', 'description' => 'Stainless Boarding Ladder', 'quantity' => 1, 'unit_rate' => '45000.00'],
            ],
        ])
        ->assertSessionHasNoErrors();

    $shareUrl2 = session('quotation_share_url');
    parse_str((string) parse_url((string) $shareUrl2, PHP_URL_QUERY), $query2);
    $guestToken2 = $query2['token'] ?? '';

    $quotation->refresh();
    expect($quotation->current_revision_number)->toBe(2);
    expect($quotation->status)->toBe(QuotationStatus::Sent);
    expect($quotation->revisions()->count())->toBe(2);
    expect($quotation->revisions()->where('revision_number', 1)->firstOrFail()->is_superseded)->toBeTrue();
    expect((string) $quotation->grand_total)->toBe('2545000.00');

    // 5. Customer accepts Rev #2 (rejecting stale Rev #1 & preventing duplicate acceptance)
    auth()->logout();
    $this->post("/quotations/{$quotation->quotation_number}/accept?token={$guestToken2}", [
        'revision_number' => 1,
        'confirm_configuration' => true,
        'confirm_pricing' => true,
        'confirm_terms' => true,
    ])->assertSessionHasErrors('revision_number');

    $this->post("/quotations/{$quotation->quotation_number}/accept?token={$guestToken2}", [
        'revision_number' => 2,
        'confirm_configuration' => true,
        'confirm_pricing' => true,
        'confirm_terms' => true,
        'customer_remarks' => 'Confirmed! Ready to build.',
        'idempotency_key' => 'acc-idem-001',
    ])->assertRedirect();

    $quotation->refresh();
    expect($quotation->status)->toBe(QuotationStatus::Accepted);
    Notification::assertSentTo($admin, QuotationAcceptedNotification::class);

    // Accepted quotation cannot be edited directly
    $this->actingAs($admin)
        ->patch("/admin/quotations/{$quotation->id}", [
            'currency' => 'LKR',
            'quotation_date' => now()->toDateString(),
            'valid_until' => now()->addDays(21)->toDateString(),
            'discount_type' => 'none',
            'items' => [
                ['item_type' => 'base_boat', 'description' => 'Tamper attempt', 'quantity' => 1, 'unit_rate' => '100'],
            ],
        ])
        ->assertSessionHasErrors('status');

    // 6. Convert accepted quotation into confirmed Order (and guard against duplicate conversion)
    $this->actingAs($admin)
        ->post("/admin/quotations/{$quotation->id}/convert-to-order", [
            'estimated_production_start_date' => now()->addDays(3)->toDateString(),
            'estimated_completion_date' => now()->addDays(45)->toDateString(),
        ])
        ->assertRedirect();

    $order = Order::query()->firstOrFail();
    expect($order->order_number)->toMatch('/^ORD-\d{4}-000001$/');
    expect($order->status)->toBe(OrderStatus::Confirmed);
    expect((string) $order->grand_total)->toBe('2545000.00');
    expect($order->items()->count())->toBe(2);
    expect($quotation->fresh()->status)->toBe(QuotationStatus::ConvertedToOrder);
    Notification::assertSentTo($admin, OrderCreatedNotification::class);

    $trackingUrl = session('order_tracking_url');
    parse_str((string) parse_url((string) $trackingUrl, PHP_URL_QUERY), $ordQuery);
    $orderToken = $ordQuery['token'] ?? '';

    // Prevent duplicate conversion
    $this->actingAs($admin)
        ->post("/admin/quotations/{$quotation->id}/convert-to-order")
        ->assertSessionHasErrors('quotation');

    // Changing pricing rule does NOT alter historical quotation or order totals
    BoatPricingRule::query()->update(['unit_price' => '9999999.00']);
    expect((string) $order->fresh()->grand_total)->toBe('2545000.00');

    // 7. Order status transitions + terminal enforcement + internal note isolation
    $this->actingAs($admin)
        ->patch("/admin/orders/{$order->id}/status", [
            'status' => 'delivered', // Invalid jump directly from confirmed
        ])
        ->assertSessionHasErrors('status');

    $this->actingAs($admin)
        ->patch("/admin/orders/{$order->id}/status", ['status' => 'awaiting_production', 'remarks' => 'Scheduled hull mold'])
        ->assertSessionHasNoErrors();
    $this->actingAs($admin)
        ->patch("/admin/orders/{$order->id}/status", ['status' => 'in_production', 'remarks' => 'Laying fiberglass layers'])
        ->assertSessionHasNoErrors();
    $this->actingAs($admin)
        ->patch("/admin/orders/{$order->id}/status", ['status' => 'quality_inspection', 'remarks' => 'Gelcoat QA check'])
        ->assertSessionHasNoErrors();
    $this->actingAs($admin)
        ->patch("/admin/orders/{$order->id}/status", ['status' => 'ready_for_delivery', 'remarks' => 'Ready at Negombo yard'])
        ->assertSessionHasNoErrors();
    $this->actingAs($admin)
        ->patch("/admin/orders/{$order->id}/status", ['status' => 'delivered', 'remarks' => 'Handed over to skipper'])
        ->assertSessionHasNoErrors();

    Notification::assertSentTo($admin, OrderStatusUpdatedNotification::class);

    // Terminal Delivered order cannot be reopened or cancelled
    $this->actingAs($admin)
        ->patch("/admin/orders/{$order->id}/status", ['status' => 'cancelled', 'remarks' => 'Oops'])
        ->assertSessionHasErrors('status');

    // Add internal manufacturing note and confirm customer tracking does not expose it
    $this->actingAs($admin)
        ->post("/admin/orders/{$order->id}/notes", ['content' => 'SECRET_YARD_COST_NOTE_88'])
        ->assertSessionHasNoErrors();

    auth()->logout();
    $this->get("/orders/{$order->order_number}")->assertForbidden();
    $this->get("/orders/{$order->order_number}?token={$orderToken}")
        ->assertOk()
        ->assertDontSee('SECRET_YARD_COST_NOTE_88');
});

test('expired quotation cannot be accepted by customer', function () {
    $admin = salesAdmin();
    $approvedReq = makeApprovedRequestForSales();

    $this->actingAs($admin)->post('/admin/quotations', [
        'customization_request_id' => $approvedReq->id,
        'currency' => 'LKR',
        'quotation_date' => now()->subDays(10)->toDateString(),
        'valid_until' => now()->subDay()->toDateString(),
        'discount_type' => 'none',
        'issue_immediately' => true,
        'items' => [
            ['item_type' => 'base_boat', 'description' => 'Hull', 'quantity' => 1, 'unit_rate' => '1500000.00'],
        ],
    ])->assertRedirect();

    $shareUrl = session('quotation_share_url');
    parse_str((string) parse_url((string) $shareUrl, PHP_URL_QUERY), $query);
    $token = $query['token'] ?? '';
    $quotation = Quotation::query()->firstOrFail();

    auth()->logout();
    $this->post("/quotations/{$quotation->quotation_number}/accept?token={$token}", [
        'confirm_configuration' => true,
        'confirm_pricing' => true,
        'confirm_terms' => true,
    ])->assertSessionHasErrors('quotation');

    expect($quotation->fresh()->status)->toBe(QuotationStatus::Expired);
});
