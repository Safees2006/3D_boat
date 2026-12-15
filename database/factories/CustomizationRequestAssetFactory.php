<?php

namespace Database\Factories;

use App\Enums\CustomizationAssetType;
use App\Models\CustomizationRequestAsset;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<CustomizationRequestAsset>
 */
class CustomizationRequestAssetFactory extends Factory
{
    protected $model = CustomizationRequestAsset::class;

    public function definition(): array
    {
        $uuid = (string) Str::uuid();

        return [
            'uuid' => $uuid,
            'user_id' => null,
            'draft_id' => null,
            'customization_request_id' => null,
            'asset_type' => CustomizationAssetType::CustomLogo,
            'storage_disk' => 'local',
            'storage_path' => "customization-assets/test/{$uuid}.png",
            'mime_type' => 'image/png',
            'file_size' => 1024,
            'width' => 128,
            'height' => 128,
            'preview_angle' => null,
            'access_token_hash' => null,
            'expires_at' => now()->addHours(24),
        ];
    }
}
