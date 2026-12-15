<?php

namespace Database\Factories;

use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BoatCustomizationDraft>
 */
class BoatCustomizationDraftFactory extends Factory
{
    protected $model = BoatCustomizationDraft::class;

    public function definition(): array
    {
        return [
            'user_id' => null,
            'customer_id' => null,
            'boat_model_id' => BoatModel::factory(),
            'boat_model_asset_id' => BoatModelAsset::factory(),
            'title' => 'Saved Fishing Boat Design',
            'configuration' => [
                'schemaVersion' => 2,
                'boatModelSlug' => 'fishing-boat-prototype',
                'modelVersion' => '1.0.0-prototype',
                'colors' => [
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
                'designPattern' => [
                    'patternId' => 'classic_stripe',
                    'primaryColor' => '#06B6D4',
                    'secondaryColor' => '#FFFFFF',
                    'accentColor' => '#DC2626',
                ],
                'boatName' => [
                    'text' => 'OCEAN STAR',
                    'fontFamily' => 'sans',
                    'fontSize' => 42,
                    'fontWeight' => '700',
                    'color' => '#FFFFFF',
                    'outlineColor' => '#0F172A',
                    'positionX' => 52,
                    'positionY' => 42,
                    'rotation' => 0,
                    'side' => 'both',
                ],
                'stickers' => [],
                'customLogo' => null,
                'updatedAt' => now()->toIso8601String(),
            ],
            'schema_version' => 2,
            'model_version' => '1.0.0-prototype',
            'access_token_hash' => null,
            'expires_at' => now()->addDays(30),
        ];
    }
}
