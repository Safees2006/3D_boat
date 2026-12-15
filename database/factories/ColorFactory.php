<?php

namespace Database\Factories;

use App\Models\Color;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Color>
 */
class ColorFactory extends Factory
{
    protected $model = Color::class;

    public function definition(): array
    {
        $suffix = fake()->unique()->numberBetween(100, 9999);

        return [
            'name' => 'Marine Color '.$suffix,
            'code' => 'CLR-'.$suffix,
            'hex_code' => strtoupper(fake()->hexColor()),
            'description' => fake()->sentence(),
            'sort_order' => 1,
            'is_active' => true,
        ];
    }
}
