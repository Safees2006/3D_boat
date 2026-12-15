<?php

namespace Database\Factories;

use App\Models\BoatCategory;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<BoatCategory>
 */
class BoatCategoryFactory extends Factory
{
    protected $model = BoatCategory::class;

    public function definition(): array
    {
        $name = fake()->unique()->words(2, true).' Boats';

        return [
            'name' => Str::title($name),
            'slug' => Str::slug($name).'-'.fake()->unique()->numberBetween(10, 9999),
            'description' => fake()->sentence(),
            'sort_order' => fake()->numberBetween(1, 20),
            'is_active' => true,
        ];
    }

    public function inactive(): static
    {
        return $this->state(fn () => ['is_active' => false]);
    }
}
