<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreAdminBoatPartRequest extends FormRequest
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
            'boat_model_asset_id' => ['required', 'integer', 'exists:boat_model_assets,id'],
            'part_key' => ['required', 'string', 'min:2', 'max:64', 'regex:/^[A-Za-z0-9_\-]+$/'],
            'display_name' => ['required', 'string', 'min:2', 'max:120'],
            'mesh_names' => ['required', 'array', 'min:1'],
            'mesh_names.*' => ['required', 'string', 'max:160'],
            'material_names' => ['nullable', 'array'],
            'material_names.*' => ['string', 'max:160'],
            'default_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'allow_custom_hex' => ['nullable', 'boolean'],
            'is_customizable' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
