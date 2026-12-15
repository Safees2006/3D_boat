<?php

namespace Database\Factories;

use App\Enums\CustomizationRequestStatus;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CustomizationRequest>
 */
class CustomizationRequestFactory extends Factory
{
    protected $model = CustomizationRequest::class;

    public function definition(): array
    {
        return [
            'reference_number' => 'BC-'.now()->year.'-'.fake()->unique()->numerify('######'),
            'idempotency_key' => null,
            'user_id' => null,
            'customer_id' => Customer::factory(),
            'boat_model_id' => BoatModel::factory(),
            'boat_model_asset_id' => BoatModelAsset::factory(),
            'source_draft_id' => null,
            'model_version' => '1.0.0-prototype',
            'schema_version' => 2,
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
                    'text' => '',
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
            ],
            'customer_snapshot' => [
                'full_name' => fake()->name(),
                'phone_number' => '+94771234567',
                'email' => fake()->safeEmail(),
                'address' => fake()->address(),
            ],
            'boat_snapshot' => [
                'name' => 'Traditional Sri Lankan FRP Fishing Boat',
                'model_number' => 'FRP-PROTOTYPE-01',
                'slug' => 'fishing-boat-prototype',
            ],
            'additional_requirements' => null,
            'status' => CustomizationRequestStatus::Submitted,
            'confirmed_at' => now(),
            'submitted_at' => now(),
            'access_token_hash' => null,
        ];
    }
}
