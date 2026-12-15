<?php

namespace App\Http\Requests\Admin;

use App\Services\Admin\AdminBoatDefaultConfigurationService;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreAdminBoatDefaultConfigurationRequest extends FormRequest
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
            'default_camera_view' => ['required', 'string', Rule::in(AdminBoatDefaultConfigurationService::ALLOWED_CAMERA_VIEWS)],
            'configuration' => ['required', 'array'],
            'configuration.colors' => ['required', 'array'],
            'configuration.designPattern' => ['required', 'array'],
            'configuration.boatName' => ['required', 'array'],
            'configuration.stickers' => ['nullable', 'array'],
        ];
    }
}
