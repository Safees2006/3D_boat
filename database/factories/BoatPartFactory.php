<?php

namespace Database\Factories;

use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BoatPart>
 */
class BoatPartFactory extends Factory
{
    protected $model = BoatPart::class;

    public function definition(): array
    {
        $suffix = fake()->unique()->numberBetween(10, 999);

        return [
            'boat_model_asset_id' => BoatModelAsset::factory(),
            'part_key' => 'Part_'.$suffix,
            'display_name' => 'Boat Part '.$suffix,
            'mesh_names' => ['Mesh_'.$suffix],
            'material_names' => ['Material_'.$suffix],
            'default_color' => '#2563EB',
            'allow_custom_hex' => true,
            'is_customizable' => true,
            'sort_order' => 1,
            'is_active' => true,
        ];
    }
}
