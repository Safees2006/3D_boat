<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class ConvertQuotationToOrderRequest extends FormRequest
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
            'estimated_production_start_date' => ['nullable', 'date'],
            'estimated_completion_date' => ['nullable', 'date'],
        ];
    }
}
