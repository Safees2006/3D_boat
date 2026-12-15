<?php

namespace App\Support;

use App\Models\BoatModel;
use App\Models\BoatModelImage;

class BoatPresenter
{
    /**
     * Format a boat model for home and catalogue cards (no 3D asset payload).
     *
     * @return array<string, mixed>
     */
    public static function card(BoatModel $boat): array
    {
        return [
            'id' => $boat->id,
            'name' => $boat->name,
            'slug' => $boat->slug,
            'modelNumber' => $boat->model_number,
            'description' => $boat->description,
            'dimensions' => [
                'length' => $boat->length,
                'width' => $boat->width,
                'height' => $boat->height,
                'unit' => $boat->measurement_unit,
            ],
            'material' => $boat->material,
            'specifications' => $boat->specifications,
            'thumbnailUrl' => PublicAssetUrl::web($boat->thumbnail_path),
            'isFeatured' => $boat->is_featured,
            'has3dModel' => $boat->relationLoaded('activeAsset')
                ? $boat->activeAsset !== null
                : false,
            'category' => $boat->relationLoaded('category') && $boat->category
                ? [
                    'id' => $boat->category->id,
                    'name' => $boat->category->name,
                    'slug' => $boat->category->slug,
                ]
                : null,
        ];
    }

    /**
     * Format a boat model for the detail page including image gallery.
     *
     * @return array<string, mixed>
     */
    public static function detail(BoatModel $boat): array
    {
        $images = $boat->relationLoaded('images')
            ? $boat->images->map(fn (BoatModelImage $image) => [
                'id' => $image->id,
                'imageUrl' => PublicAssetUrl::web($image->image_path),
                'altText' => $image->alt_text ?? $boat->name,
                'isPrimary' => $image->is_primary,
            ])->values()->all()
            : [];

        $activeAsset = $boat->relationLoaded('activeAsset')
            ? $boat->activeAsset
            : null;

        return [
            ...self::card($boat),
            'images' => $images,
            'activeAsset' => $activeAsset ? [
                'assetVersion' => $activeAsset->asset_version,
                'hasGlb' => $activeAsset->glb_path !== '',
                'supportedPatterns' => $activeAsset->customization_schema['supported_patterns'] ?? [],
                'partsCount' => count($activeAsset->customization_schema['parts'] ?? []),
                'features' => $activeAsset->customization_schema['features'] ?? [],
            ] : null,
        ];
    }

    /**
     * Format a boat model and its active GLB asset for the 3D configurator page.
     *
     * @return array<string, mixed>
     */
    public static function configuratorModel(BoatModel $boat): array
    {
        $activeAsset = $boat->relationLoaded('activeAsset')
            ? $boat->activeAsset
            : null;
        $schema = $activeAsset?->customization_schema ?? [];

        return [
            'slug' => $boat->slug,
            'modelVersion' => $activeAsset?->asset_version ?? 'unavailable',
            'name' => $boat->name,
            'modelNumber' => $boat->model_number,
            'category' => $boat->relationLoaded('category') && $boat->category
                ? $boat->category->name
                : 'FRP Fishing Boat',
            'modelUrl' => $activeAsset
                ? PublicAssetUrl::web($activeAsset->glb_path)
                : null,
            'assetAvailable' => $activeAsset !== null,
            'dimensions' => [
                'lengthMeters' => $boat->length ?? 5.3,
                'beamMeters' => $boat->width ?? 2.09,
                'heightMeters' => $boat->height ?? 1.44,
            ],
            'defaultColors' => $schema['default_colors'] ?? [],
            'supportedPatterns' => $schema['supported_patterns'] ?? [
                'plain',
                'classic_stripe',
                'wave',
                'arrow',
                'shark',
                'multi_colour',
            ],
            'parts' => $schema['parts'] ?? [],
            'features' => $schema['features'] ?? [
                'design_patterns' => true,
                'boat_name' => true,
                'stickers' => true,
                'custom_logo' => true,
            ],
        ];
    }
}
