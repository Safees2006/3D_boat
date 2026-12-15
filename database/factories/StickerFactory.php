<?php

namespace Database\Factories;

use App\Models\Sticker;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Sticker>
 */
class StickerFactory extends Factory
{
    protected $model = Sticker::class;

    public function definition(): array
    {
        $suffix = fake()->unique()->numberBetween(10, 999);

        return [
            'name' => 'Marine Sticker '.$suffix,
            'code' => 'sticker-'.$suffix,
            'category' => 'Marine symbols',
            'default_scale' => 1.0,
            'default_rotation' => 0,
            'supports_color_customization' => false,
            'sort_order' => 1,
            'is_active' => true,
        ];
    }
}
