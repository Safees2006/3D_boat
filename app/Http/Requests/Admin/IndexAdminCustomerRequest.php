<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class IndexAdminCustomerRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActiveAdmin() ?? false;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'search' => ['nullable', 'string', 'max:120'],
            'has_requests' => ['nullable', 'string', Rule::in(['', 'with_requests', 'no_requests', 'with_designs', 'with_orders', '1', '0'])],
            'sort_by' => ['nullable', 'string', Rule::in(['id', 'full_name', 'phone_number', 'created_at', 'customization_requests_count', 'saved_designs_count', 'orders_count'])],
            'sort_dir' => ['nullable', 'string', Rule::in(['asc', 'desc'])],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
