<?php

namespace App\Http\Requests\Api\V1;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class CreateMobileWebViewSessionRequest extends FormRequest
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
            'boat_model_slug' => ['required', 'string', 'max:120'],
            'draft_id' => ['nullable', 'integer', 'min:1'],
            'theme' => ['nullable', 'string', Rule::in(['light', 'dark'])],
        ];
    }
}
