<?php

namespace App\Http\Requests\Customization;

use Illuminate\Foundation\Http\FormRequest;

class StoreCustomizationRequestRequest extends FormRequest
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
            'source_draft_id' => ['nullable', 'integer', 'exists:boat_customization_drafts,id'],
            'idempotency_key' => ['nullable', 'string', 'max:100'],
            'customer' => ['required', 'array'],
            'customer.full_name' => ['required', 'string', 'min:2', 'max:120'],
            'customer.phone_number' => [
                'required',
                'string',
                'max:30',
                'regex:/^\+?[0-9\s\-()]{7,20}$/',
            ],
            'customer.email' => ['nullable', 'email:rfc', 'max:255'],
            'customer.address' => ['nullable', 'string', 'max:500'],
            'additional_requirements' => ['nullable', 'string', 'max:2000'],
            'confirmed' => ['required', 'accepted'],
            'configuration' => ['required', 'array'],
            'preview_asset_ids' => ['nullable', 'array', 'max:6'],
            'preview_asset_ids.*' => ['string', 'uuid'],
            'previews' => ['nullable', 'array', 'max:6'],
            'previews.*' => ['file', 'mimes:png,jpg,jpeg,webp', 'max:8192'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'customer.full_name.required' => 'Please enter your full name.',
            'customer.phone_number.required' => 'Please enter a contact phone number.',
            'customer.phone_number.regex' => 'Enter a valid Sri Lankan or international phone number (e.g. +94 77 123 4567).',
            'customer.email.email' => 'Please enter a valid email address.',
            'confirmed.accepted' => 'Please confirm that your boat customization details are correct before submitting.',
        ];
    }
}
