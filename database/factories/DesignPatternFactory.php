<?php

namespace Database\Factories;

use App\Models\DesignPattern;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DesignPattern>
 */
class DesignPatternFactory extends Factory
{
    protected $model = DesignPattern::class;

    public function definition(): array
    {
        $suffix = fake()->unique()->numberBetween(10, 999);

        return [
            'name' => 'Marine Pattern '.$suffix,
            'code' => 'pattern_'.$suffix,
            'description' => fake()->sentence(),
            'renderer_type' => 'procedural',
            'primary_default_color' => '#06B6D4',
            'secondary_default_color' => '#FFFFFF',
            'accent_default_color' => '#DC2626',
            'customizable_channels' => [
                'primary' => true,
                'secondary' => true,
                'accent' => true,
            ],
            'sort_order' => 1,
            'is_active' => true,
        ];
    }
}
