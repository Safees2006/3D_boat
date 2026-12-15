<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminColorRequest extends FormRequest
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
        $colorId = (int) $this->route('id');

        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'code' => [
                'required',
                'string',
                'min:2',
                'max:64',
                'regex:/^[A-Za-z0-9_\-]+$/',
                Rule::unique('colors', 'code')->ignore($colorId),
            ],
            'hex_code' => ['required', 'string', 'regex:/^#[0-9A-Fa-f]{6}$/'],
            'description' => ['nullable', 'string', 'max:1000'],
            'sort_order' => ['nullable', 'integer', 'min:0', 'max:9999'],
            'is_active' => ['nullable', 'boolean'],
        ];
    }
}
