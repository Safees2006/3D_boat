<?php

namespace App\Http\Requests\Admin;

use App\Enums\PricingRuleCategory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexAdminBoatPricingRuleRequest extends FormRequest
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
            'search' => ['nullable', 'string', 'max:100'],
            'boat_model_id' => ['nullable', 'string', 'max:20'],
            'category' => ['nullable', 'string', Rule::in(PricingRuleCategory::values())],
            'currency' => ['nullable', 'string', Rule::in(config('boatcraft.supported_currencies', ['LKR', 'USD', 'EUR', 'GBP']))],
            'status' => ['nullable', 'string', Rule::in(['active', 'inactive'])],
            'page' => ['nullable', 'integer', 'min:1'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
