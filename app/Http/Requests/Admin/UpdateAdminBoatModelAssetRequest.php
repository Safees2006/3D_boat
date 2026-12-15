<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class UpdateAdminBoatModelAssetRequest extends FormRequest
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
            'rotation_x' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'rotation_y' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'rotation_z' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'scale' => ['nullable', 'numeric', 'min:0.01', 'max:100'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ];
    }
}
