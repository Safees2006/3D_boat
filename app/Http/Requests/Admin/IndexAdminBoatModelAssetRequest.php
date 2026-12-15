<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class IndexAdminBoatModelAssetRequest extends FormRequest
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
            'boat_model_id' => ['nullable', 'integer', 'exists:boat_models,id'],
            'status' => ['nullable', 'string', 'in:active,archived'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ];
    }
}
