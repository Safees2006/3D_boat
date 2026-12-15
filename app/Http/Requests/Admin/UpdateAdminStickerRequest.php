<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminStickerRequest extends FormRequest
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
        $stickerId = (int) $this->route('id');

        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'code' => [
                'required',
                'string',
                'min:2',
                'max:64',
                'regex:/^[A-Za-z0-9_\-]+$/',
                Rule::unique('stickers', 'code')->ignore($stickerId),
            ],
            'category' => ['required', 'string', 'min:2', 'max:64'],
            'image' => ['nullable', 'file', 'mimes:png,webp,jpg,jpeg', 'max:5120'],
            'remove_image' => ['nullable', 'boolean'],
            'default_scale' => ['nullable', 'numeric', 'min:0.2', 'max:5'],
            'default_rotation' => ['nullable', 'integer', 'min:-180', 'max:180'],
            'supports_color_customization' => ['nullable', 'boolean'],
            'boat_model_ids' => ['nullable', 'array'],
            'boat_model_ids.*' => ['integer', 'exists:boat_models,id'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
