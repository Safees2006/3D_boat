<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminBoatModelRequest extends FormRequest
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
        $boatModelId = (int) $this->route('id');

        return [
            'boat_category_id' => ['required', 'integer', 'exists:boat_categories,id'],
            'name' => ['required', 'string', 'min:2', 'max:140'],
            'model_number' => [
                'required',
                'string',
                'min:2',
                'max:60',
                Rule::unique('boat_models', 'model_number')->ignore($boatModelId),
            ],
            'description' => ['nullable', 'string', 'max:4000'],
            'length' => ['nullable', 'numeric', 'min:0.1', 'max:999'],
            'width' => ['nullable', 'numeric', 'min:0.1', 'max:999'],
            'height' => ['nullable', 'numeric', 'min:0.1', 'max:999'],
            'measurement_unit' => ['nullable', 'string', 'in:m,ft'],
            'material' => ['nullable', 'string', 'max:120'],
            'capacity' => ['nullable', 'string', 'max:120'],
            'engine_compatibility' => ['nullable', 'string', 'max:255'],
            'specifications' => ['nullable'],
            'thumbnail' => ['nullable', 'file', 'mimes:png,jpg,jpeg,webp', 'max:5120'],
            'remove_thumbnail' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
            'is_published' => ['nullable', 'boolean'],
            'is_featured' => ['nullable', 'boolean'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
        ];
    }
}
