<?php

namespace App\Http\Requests\Customer;

use Illuminate\Foundation\Http\FormRequest;

class AcceptQuotationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'revision_number' => ['nullable', 'integer', 'min:1'],
            'confirm_configuration' => ['accepted'],
            'confirm_pricing' => ['accepted'],
            'confirm_terms' => ['accepted'],
            'customer_remarks' => ['nullable', 'string', 'max:2000'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
        ];
    }
}
