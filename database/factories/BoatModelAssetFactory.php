<?php

namespace Database\Factories;

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BoatModelAsset>
 */
class BoatModelAssetFactory extends Factory
{
    protected $model = BoatModelAsset::class;

    public function definition(): array
    {
        return [
            'boat_model_id' => BoatModel::factory(),
            'asset_version' => '1.0.0-prototype',
            'glb_path' => 'models/boats/fishing_boat_prototype.glb',
            'customization_schema' => [
                'default_colors' => [
                    'Hull_Main' => '#2563EB',
                    'Hull_Bottom' => '#172554',
                    'Interior' => '#4EACE5',
                    'Bow' => '#FFFFFF',
                    'Stern' => '#2563EB',
                    'Gunwale' => '#FFFFFF',
                    'Rubber_Beading' => '#181C21',
                    'Design_01' => '#06B6D4',
                    'Design_02' => '#FFFFFF',
                    'Design_03' => '#DC2626',
                ],
                'supported_patterns' => [
                    'plain',
                    'classic_stripe',
                    'wave',
                    'arrow',
                    'shark',
                    'multi_colour',
                ],
                'features' => [
                    'design_patterns' => true,
                    'boat_name' => true,
                    'stickers' => true,
                    'custom_logo' => true,
                ],
            ],
            'is_active' => true,
            'notes' => null,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}
