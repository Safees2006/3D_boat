<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminDesignPatternRequest extends FormRequest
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
        $patternId = (int) $this->route('id');

        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'code' => [
                'required',
                'string',
                'min:2',
                'max:64',
                'regex:/^[A-Za-z0-9_\-]+$/',
                Rule::unique('design_patterns', 'code')->ignore($patternId),
            ],
            'description' => ['nullable', 'string', 'max:2000'],
            'renderer_type' => ['required', 'string', 'in:procedural,uv_mask'],
            'preview_image' => ['nullable', 'file', 'mimes:png,jpg,jpeg,webp', 'max:5120'],
            'mask_image' => ['nullable', 'file', 'mimes:png,jpg,jpeg,webp', 'max:5120'],
            'remove_preview' => ['nullable', 'boolean'],
            'remove_mask' => ['nullable', 'boolean'],
            'primary_default_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'secondary_default_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'accent_default_color' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'customizable_channels' => ['nullable'],
            'boat_model_ids' => ['nullable', 'array'],
            'boat_model_ids.*' => ['integer', 'exists:boat_models,id'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
