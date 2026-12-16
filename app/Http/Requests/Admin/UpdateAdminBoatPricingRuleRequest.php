<?php

namespace App\Http\Requests\Admin;

use App\Enums\PricingRuleCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminBoatPricingRuleRequest extends FormRequest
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
            'boat_model_id' => ['nullable', 'integer', 'exists:boat_models,id'],
            'category' => ['sometimes', 'required', 'string', Rule::in(PricingRuleCategory::values())],
            'code' => ['nullable', 'string', 'max:64', 'alpha_dash'],
            'name' => ['sometimes', 'required', 'string', 'max:140'],
            'description' => ['nullable', 'string', 'max:1000'],
            'charge_type' => ['sometimes', 'required', 'string', Rule::in(['fixed', 'per_quantity'])],
            'currency' => ['sometimes', 'required', 'string', Rule::in(config('boatcraft.supported_currencies', ['LKR', 'USD', 'EUR', 'GBP']))],
            'unit_price' => ['nullable', 'numeric', 'min:0', 'max:9999999999.99'],
            'is_free' => ['sometimes', 'boolean'],
            'is_optional' => ['sometimes', 'boolean'],
            'condition_meta' => ['nullable', 'array'],
            'condition_meta.pattern_code' => ['nullable', 'string', 'max:64'],
            'condition_meta.free_zones_limit' => ['nullable', 'integer', 'min:0', 'max:20'],
            'sort_order' => ['sometimes', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['sometimes', 'boolean'],
        ];
    }
}
