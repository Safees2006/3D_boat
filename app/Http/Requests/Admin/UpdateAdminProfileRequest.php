<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateAdminProfileRequest extends FormRequest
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
        $user = $this->user();
        $emailChanged = $user !== null
            && strtolower(trim((string) $this->input('email'))) !== strtolower($user->email);

        return [
            'name' => ['required', 'string', 'min:2', 'max:120'],
            'email' => [
                'required',
                'string',
                'email:rfc',
                'max:255',
                Rule::unique('users', 'email')->ignore($user?->id),
            ],
            'phone_number' => [
                'nullable',
                'string',
                'max:30',
                'regex:/^\+?[0-9\s\-()]{7,20}$/',
            ],
            'current_password' => $emailChanged
                ? ['required', 'string', 'current_password']
                : ['nullable', 'string'],
        ];
    }
}
