<?php

namespace App\Http\Requests\Admin;

use Illuminate\Foundation\Http\FormRequest;

class StoreAdminBoatModelAssetRequest extends FormRequest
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
        $maxKb = (int) config('boatcraft.max_glb_size_kb', 25600);

        return [
            'boat_model_id' => ['required', 'integer', 'exists:boat_models,id'],
            'asset_version' => ['required', 'string', 'min:1', 'max:32', 'regex:/^[A-Za-z0-9.\-_]+$/'],
            'glb_file' => ['required', 'file', "max:{$maxKb}"],
            'notes' => ['nullable', 'string', 'max:2000'],
            'rotation_x' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'rotation_y' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'rotation_z' => ['nullable', 'numeric', 'min:-360', 'max:360'],
            'scale' => ['nullable', 'numeric', 'min:0.01', 'max:100'],
            'activate_immediately' => ['nullable', 'boolean'],
        ];
    }
}
