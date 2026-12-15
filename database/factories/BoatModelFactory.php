<?php

namespace Database\Factories;

use App\Models\BoatCategory;
use App\Models\BoatModel;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<BoatModel>
 */
class BoatModelFactory extends Factory
{
    protected $model = BoatModel::class;

    public function definition(): array
    {
        $name = 'FRP Fishing Boat '.fake()->unique()->numberBetween(100, 999);
        $code = 'BC-FRP-'.fake()->unique()->numberBetween(100, 999);

        return [
            'boat_category_id' => BoatCategory::factory(),
            'name' => $name,
            'slug' => Str::slug($name).'-'.strtolower($code),
            'model_number' => $code,
            'description' => fake()->paragraph(),
            'length' => fake()->randomFloat(2, 4.5, 9.5),
            'width' => fake()->randomFloat(2, 1.8, 2.8),
            'height' => fake()->randomFloat(2, 0.9, 1.8),
            'measurement_unit' => 'm',
            'material' => 'Fiberglass Reinforced Plastic (FRP)',
            'specifications' => null,
            'thumbnail_path' => 'images/boats/fishing-boat-prototype-main.jpg',
            'is_active' => true,
            'is_published' => true,
            'is_featured' => false,
            'sort_order' => fake()->numberBetween(1, 50),
        ];
    }

    public function unpublished(): static
    {
        return $this->state(fn () => ['is_published' => false]);
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }

    public function featured(): static
    {
        return $this->state(fn () => ['is_featured' => true]);
    }
}
