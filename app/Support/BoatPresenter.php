<?php

namespace App\Support;

use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\BoatModelImage;
use App\Services\BoatConfiguratorOptionsService;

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
            'capacity' => $boat->capacity,
            'engineCompatibility' => $boat->engine_compatibility,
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
     * Format a boat model and its active (or draft-pinned) GLB asset for the 3D configurator page.
     *
     * @return array<string, mixed>
     */
    public static function configuratorModel(BoatModel $boat, ?BoatModelAsset $assetOverride = null): array
    {
        $activeAsset = $assetOverride ?? ($boat->relationLoaded('activeAsset') ? $boat->activeAsset : null);
        $options = app(BoatConfiguratorOptionsService::class)->resolveForBoat($boat, $activeAsset, false);

        return [
            'slug' => $boat->slug,
            'modelVersion' => $activeAsset?->asset_version ?? 'unavailable',
            'name' => $boat->name,
            'modelNumber' => $boat->model_number,
            'category' => $boat->relationLoaded('category') && $boat->category
                ? $boat->category->name
                : 'FRP Fishing Boat',
            'modelUrl' => $activeAsset && trim((string) $activeAsset->glb_path) !== ''
                ? PublicAssetUrl::web($activeAsset->glb_path)
                : null,
            'assetAvailable' => $activeAsset !== null && trim((string) $activeAsset->glb_path) !== '',
            'assetScale' => $activeAsset?->scale ?? 1.0,
            'assetOrientation' => $activeAsset?->orientation ?? ['x' => 0, 'y' => 0, 'z' => 0],
            'dimensions' => [
                'lengthMeters' => $boat->length !== null ? (float) $boat->length : null,
                'beamMeters' => $boat->width !== null ? (float) $boat->width : null,
                'heightMeters' => $boat->height !== null ? (float) $boat->height : null,
            ],
            'defaultColors' => $options['default_colors'],
            'materialVariants' => $options['material_variants'] ?? [],
            'supportedPatterns' => $options['supported_patterns'],
            'parts' => $options['parts'],
            'designPatterns' => $options['design_patterns'],
            'stickers' => $options['stickers'],
            'defaultConfiguration' => $options['default_configuration'],
            'defaultCameraView' => $options['default_camera_view'],
            'features' => $options['features'],
        ];
    }
}
