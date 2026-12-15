<?php

namespace App\Http\Requests\Admin;

use App\Enums\CustomizationRequestStatus;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class TransitionCustomizationRequestStatusRequest extends FormRequest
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
            'status' => ['required', 'string', Rule::in(array_column(CustomizationRequestStatus::cases(), 'value'))],
            'expected_current_status' => ['nullable', 'string', Rule::in(array_column(CustomizationRequestStatus::cases(), 'value'))],
            'reason' => ['nullable', 'string', 'max:1000'],
        ];
    }
}
