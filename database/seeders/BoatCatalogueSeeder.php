<?php

namespace Database\Seeders;

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatModelImage;
use Illuminate\Database\Seeder;

class BoatCatalogueSeeder extends Seeder
{
    /**
     * Seed verified initial boat catalogue records using the existing
     * traditional Sri Lankan FRP fishing boat prototype.
     */
    public function run(): void
    {
        $category = BoatCategory::updateOrCreate(
            ['slug' => 'coastal-frp-fishing-boats'],
            [
                'name' => 'Coastal FRP Fishing Boats',
                'description' => 'Traditional Sri Lankan open Fiberglass Reinforced Plastic (FRP) fishing hulls designed for coastal and nearshore fishing operations.',
                'sort_order' => 1,
                'is_active' => true,
            ],
        );

        $boat = BoatModel::updateOrCreate(
            ['slug' => 'fishing-boat-prototype'],
            [
                'boat_category_id' => $category->id,
                'name' => 'Traditional Sri Lankan FRP Fishing Boat',
                'model_number' => 'FRP-PROTOTYPE-01',
                'description' => 'Prototype 5.30 m traditional Sri Lankan open FRP fishing boat featuring a flared bow, transom stern, protective rubber beading, three thwart benches, and customizable exterior hull and graphic zones.',
                'length' => 5.30,
                'width' => 2.09,
                'height' => 1.44,
                'measurement_unit' => 'm',
                'material' => 'Fiberglass Reinforced Plastic (FRP)',
                'specifications' => [
                    'Hull Architecture' => 'Open FRP Monohull',
                    'Seating Layout' => '3 Thwart Benches',
                    'Customizable Zones' => '10 Hull, Interior & Design Parts',
                ],
                'thumbnail_path' => 'images/boats/fishing-boat-prototype-main.jpg',
                'is_active' => true,
                'is_published' => true,
                'is_featured' => true,
                'sort_order' => 1,
            ],
        );

        BoatModelImage::updateOrCreate(
            [
                'boat_model_id' => $boat->id,
                'image_path' => 'images/boats/fishing-boat-prototype-main.jpg',
            ],
            [
                'alt_text' => 'Traditional Sri Lankan FRP fishing boat 3/4 view showing blue hull and white gunwale',
                'is_primary' => true,
                'sort_order' => 1,
            ],
        );

        BoatModelImage::updateOrCreate(
            [
                'boat_model_id' => $boat->id,
                'image_path' => 'images/boats/fishing-boat-prototype-side.jpg',
            ],
            [
                'alt_text' => 'Traditional Sri Lankan FRP fishing boat side profile showing sheerline and hull stripes',
                'is_primary' => false,
                'sort_order' => 2,
            ],
        );

        BoatModelAsset::updateOrCreate(
            [
                'boat_model_id' => $boat->id,
                'asset_version' => '1.0.0-prototype',
            ],
            [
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
                    'parts' => [
                        [
                            'key' => 'Hull_Main',
                            'label' => 'Main Body',
                            'category' => 'structure',
                            'meshes' => ['Hull_Main_Port', 'Hull_Main_Starboard'],
                        ],
                        [
                            'key' => 'Hull_Bottom',
                            'label' => 'Bottom Hull',
                            'category' => 'structure',
                            'meshes' => ['Hull_Bottom_Port', 'Hull_Bottom_Starboard'],
                        ],
                        [
                            'key' => 'Interior',
                            'label' => 'Interior',
                            'category' => 'structure',
                            'meshes' => [
                                'Interior_Port',
                                'Interior_Starboard',
                                'Stern_Interior',
                                'Bench_1',
                                'Bench_2',
                                'Bench_3',
                            ],
                        ],
                        [
                            'key' => 'Bow',
                            'label' => 'Bow',
                            'category' => 'structure',
                            'meshes' => ['Bow_Port', 'Bow_Starboard'],
                        ],
                        [
                            'key' => 'Stern',
                            'label' => 'Stern',
                            'category' => 'structure',
                            'meshes' => ['Stern'],
                        ],
                        [
                            'key' => 'Gunwale',
                            'label' => 'Gunwale',
                            'category' => 'structure',
                            'meshes' => ['Gunwale_Port', 'Gunwale_Starboard'],
                        ],
                        [
                            'key' => 'Rubber_Beading',
                            'label' => 'Rubber Beading',
                            'category' => 'structure',
                            'meshes' => ['Rubber_Beading_Port', 'Rubber_Beading_Starboard'],
                        ],
                        [
                            'key' => 'Design_01',
                            'label' => 'Primary Design',
                            'category' => 'design',
                            'meshes' => ['Design_01_Port', 'Design_01_Starboard'],
                        ],
                        [
                            'key' => 'Design_02',
                            'label' => 'Secondary Design',
                            'category' => 'design',
                            'meshes' => ['Design_02_Port', 'Design_02_Starboard'],
                        ],
                        [
                            'key' => 'Design_03',
                            'label' => 'Additional Design',
                            'category' => 'design',
                            'meshes' => ['Design_03_Port', 'Design_03_Starboard'],
                        ],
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
                'notes' => 'Temporary prototype GLB (+X bow, 23 meshes, runtime UV projection on Hull_Main).',
            ],
        );
    }
}
