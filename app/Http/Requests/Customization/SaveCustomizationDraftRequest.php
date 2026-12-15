<?php

namespace App\Http\Requests\Customization;

use Illuminate\Foundation\Http\FormRequest;

class SaveCustomizationDraftRequest extends FormRequest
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
            'boat_model_slug' => ['required', 'string', 'exists:boat_models,slug'],
            'title' => ['nullable', 'string', 'max:120'],
            'configuration' => ['required', 'array'],
        ];
    }
}
