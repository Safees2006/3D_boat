<?php

namespace App\Http\Requests\Admin;

use App\Enums\OrderStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminOrderStatusRequest extends FormRequest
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
            'status' => ['required', 'string', Rule::in(OrderStatus::values())],
            'remarks' => ['nullable', 'string', 'max:2000'],
            'customer_visible' => ['sometimes', 'boolean'],
            'estimated_production_start_date' => ['nullable', 'date'],
            'actual_production_start_date' => ['nullable', 'date'],
            'estimated_completion_date' => ['nullable', 'date'],
            'actual_completion_date' => ['nullable', 'date'],
            'delivery_date' => ['nullable', 'date'],
        ];
    }
}
