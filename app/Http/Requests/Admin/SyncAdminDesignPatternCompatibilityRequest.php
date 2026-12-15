<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class SyncAdminDesignPatternCompatibilityRequest extends FormRequest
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
            'entries' => ['present', 'array'],
            'entries.*.boat_model_id' => ['required', 'integer', 'exists:boat_models,id'],
            'entries.*.boat_model_asset_id' => ['nullable', 'integer', 'exists:boat_model_assets,id'],
        ];
    }
}
