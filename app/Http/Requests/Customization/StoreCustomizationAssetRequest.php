<?php

namespace App\Http\Requests\Customization;

use Illuminate\Foundation\Http\FormRequest;

class StoreCustomizationAssetRequest extends FormRequest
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
            'file' => ['required', 'file', 'mimes:png,jpg,jpeg,webp', 'max:8192'],
            'asset_type' => ['required', 'string', 'in:custom_logo,preview_image'],
            'preview_angle' => ['nullable', 'string', 'in:perspective,front,back,left,right,top'],
        ];
    }
}
