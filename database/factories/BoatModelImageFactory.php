<?php

namespace Database\Factories;

use App\Models\BoatModel;
use App\Models\BoatModelImage;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BoatModelImage>
 */
class BoatModelImageFactory extends Factory
{
    protected $model = BoatModelImage::class;

    public function definition(): array
    {
        return [
            'boat_model_id' => BoatModel::factory(),
            'image_path' => 'images/boats/fishing-boat-prototype-main.jpg',
            'alt_text' => 'Traditional Sri Lankan FRP fishing boat view',
            'is_primary' => false,
            'sort_order' => 0,
        ];
    }
}
