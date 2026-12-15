<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class AssignAdminPartColorsRequest extends FormRequest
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
            'boat_part_id' => ['required', 'integer', 'exists:boat_parts,id'],
            'color_ids' => ['present', 'array'],
            'color_ids.*' => ['integer', 'exists:colors,id'],
            'allow_custom_hex' => ['required', 'boolean'],
        ];
    }
}
