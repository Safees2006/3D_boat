<?php

namespace App\Http\Requests\Admin;

use App\Enums\DiscountType;
use App\Enums\PricingRuleCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAdminQuotationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return (bool) $this->user()?->isActiveAdmin();
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'customization_request_id' => ['required', 'integer', 'exists:customization_requests,id'],
            'currency' => ['required', 'string', Rule::in(config('boatcraft.supported_currencies', ['LKR', 'USD', 'EUR', 'GBP']))],
            'quotation_date' => ['required', 'date'],
            'valid_until' => ['required', 'date', 'after_or_equal:quotation_date'],
            'estimated_completion_date' => ['nullable', 'date', 'after_or_equal:quotation_date'],
            'discount_type' => ['required', 'string', Rule::in(DiscountType::values())],
            'discount_value' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
            'tax_rate' => ['nullable', 'numeric', 'min:0', 'max:100'],
            'terms_and_conditions' => ['nullable', 'string', 'max:10000'],
            'customer_notes' => ['nullable', 'string', 'max:5000'],
            'private_notes' => ['nullable', 'string', 'max:5000'],
            'issue_immediately' => ['sometimes', 'boolean'],
            'items' => ['required', 'array', 'min:1', 'max:100'],
            'items.*.pricing_rule_id' => ['nullable', 'integer', 'exists:boat_pricing_rules,id'],
            'items.*.item_type' => ['nullable', 'string', Rule::in(PricingRuleCategory::values())],
            'items.*.description' => ['required', 'string', 'max:255'],
            'items.*.quantity' => ['required', 'numeric', 'gt:0', 'max:999999'],
            'items.*.unit_rate' => ['required', 'numeric', 'min:0', 'max:9999999999.99'],
            'items.*.is_manual' => ['sometimes', 'boolean'],
        ];
    }
}
