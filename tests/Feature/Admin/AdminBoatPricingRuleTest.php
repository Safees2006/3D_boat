<?php

use App\Enums\CustomizationRequestStatus;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatPricingRule;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\User;
use App\Services\BoatPricingCalculatorService;
use Laravel\Sanctum\Sanctum;

function pricingAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

test('pricing rules admin web and rest apis block guests, customers, and disabled admins', function () {
    $customer = User::factory()->create(['role' => User::ROLE_CUSTOMER, 'is_active' => true]);
    $disabledAdmin = pricingAdmin(['is_active' => false]);

    $this->get('/admin/pricing-rules')->assertRedirect('/admin/login');
    $this->actingAs($customer)->get('/admin/pricing-rules')->assertForbidden();
    $this->actingAs($disabledAdmin)->get('/admin/pricing-rules')->assertRedirect('/admin/login');

    $this->getJson('/api/admin/boat-pricing-rules')->assertUnauthorized();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/boat-pricing-rules')->assertForbidden();
    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/admin/boat-pricing-rules')->assertForbidden();
});

test('admin can create, update, paginate, distinguish free vs unconfigured rules, and calculate exact pricing suggestions', function () {
    $admin = pricingAdmin();
    Sanctum::actingAs($admin);

    $boatModel = BoatModel::factory()->create(['name' => 'Test FRP Boat', 'model_number' => 'FRP-88']);
    $asset = BoatModelAsset::factory()->for($boatModel)->create(['asset_version' => '1.0.0']);

    // Explicitly free rule
    $this->postJson('/api/admin/boat-pricing-rules', [
        'boat_model_id' => $boatModel->id,
        'category' => 'interior_colour',
        'name' => 'Standard Interior Finish',
        'charge_type' => 'fixed',
        'currency' => 'LKR',
        'is_free' => true,
    ])
        ->assertCreated()
        ->assertJsonPath('data.pricing_rule.is_free', true)
        ->assertJsonPath('data.pricing_rule.unit_price', '0.00')
        ->assertJsonPath('data.pricing_rule.is_price_configured', true);

    // Unconfigured rule (unit_price null, is_free false)
    $this->postJson('/api/admin/boat-pricing-rules', [
        'boat_model_id' => $boatModel->id,
        'category' => 'custom_logo',
        'name' => 'Custom Logo Artwork Setup',
        'charge_type' => 'fixed',
        'currency' => 'LKR',
        'unit_price' => null,
        'is_free' => false,
    ])
        ->assertCreated()
        ->assertJsonPath('data.pricing_rule.is_free', false)
        ->assertJsonPath('data.pricing_rule.unit_price', null)
        ->assertJsonPath('data.pricing_rule.is_price_configured', false);

    // Base price + per-quantity sticker rule
    $baseRuleRes = $this->postJson('/api/admin/boat-pricing-rules', [
        'boat_model_id' => $boatModel->id,
        'category' => 'base_boat',
        'name' => 'Base FRP Hull',
        'charge_type' => 'fixed',
        'currency' => 'LKR',
        'unit_price' => '1850000.50',
    ])->assertCreated();

    $baseId = (int) $baseRuleRes->json('data.pricing_rule.id');

    $this->postJson('/api/admin/boat-pricing-rules', [
        'boat_model_id' => $boatModel->id,
        'category' => 'sticker',
        'name' => 'Marine Decal Sticker',
        'charge_type' => 'per_quantity',
        'currency' => 'LKR',
        'unit_price' => '3500.25',
    ])->assertCreated();

    // Verify pagination endpoint
    $this->getJson('/api/admin/boat-pricing-rules?per_page=2')
        ->assertOk()
        ->assertJsonPath('meta.per_page', 2)
        ->assertJsonPath('meta.total', 4);

    // Suggest pricing for a request with 2 stickers & a custom logo
    $customer = Customer::factory()->create();
    $req = CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boatModel->id,
        'boat_model_asset_id' => $asset->id,
        'model_version' => '1.0.0',
        'status' => CustomizationRequestStatus::Approved,
        'configuration' => [
            'schemaVersion' => 2,
            'colors' => ['Hull_Main' => '#126B9A', 'Interior' => '#FFFFFF'],
            'patternId' => 'plain',
            'boatName' => ['text' => ''],
            'stickers' => [
                ['id' => 's1', 'stickerId' => 'fish_01'],
                ['id' => 's2', 'stickerId' => 'anchor_01'],
            ],
            'customLogo' => ['url' => '/test.png'],
        ],
    ]);

    $calculator = app(BoatPricingCalculatorService::class);
    $suggestions = $calculator->suggestForRequest($req, 'LKR');

    $stickerLine = collect($suggestions['suggested_items'])->firstWhere('item_type', 'sticker');
    expect($stickerLine['quantity'])->toBe('2.00');
    expect($stickerLine['amount'])->toBe('7000.50');
    expect($suggestions['unconfigured_items'])->toContain('Custom Logo Artwork Setup');

    // Exact discount & tax calculation without float rounding bugs
    $totals = $calculator->calculateTotals($suggestions['suggested_items'], 'percentage', '10.00', '18.00');
    // 1850000.50 + 7000.50 = 1857001.00; 10% = 185700.10; taxable = 1671300.90; 18% tax = 300834.16; grand = 1972135.06
    expect($totals['subtotal'])->toBe('1857001.00');
    expect($totals['discount_amount'])->toBe('185700.10');
    expect($totals['tax_amount'])->toBe('300834.16');
    expect($totals['grand_total'])->toBe('1972135.06');

    // Update & delete
    $this->patchJson("/api/admin/boat-pricing-rules/{$baseId}", ['unit_price' => '1900000.00'])
        ->assertOk()
        ->assertJsonPath('data.pricing_rule.unit_price', '1900000.00');

    $this->deleteJson("/api/admin/boat-pricing-rules/{$baseId}")
        ->assertOk();

    expect(BoatPricingRule::query()->find($baseId))->toBeNull();
});
