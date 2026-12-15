<?php

namespace App\Http\Resources\Api\V1;

use App\Models\BoatModel;
use App\Services\BoatConfiguratorOptionsService;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatModel */
class BoatCustomizationOptionsResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        $asset = $this->whenLoaded('activeAsset', fn () => $this->activeAsset);
        $options = app(BoatConfiguratorOptionsService::class)->resolveForBoat($this->resource, $asset, true);

        return [
            'boat_model' => [
                'id' => $this->id,
                'name' => $this->name,
                'slug' => $this->slug,
                'model_number' => $this->model_number,
                'dimensions' => [
                    'length' => $this->length,
                    'width' => $this->width,
                    'height' => $this->height,
                    'unit' => $this->measurement_unit,
                ],
            ],
            'asset_available' => $asset !== null,
            'asset' => $asset !== null ? new BoatModelAssetResource($asset) : null,
            'parts' => $options['parts'],
            'default_colors' => $options['default_colors'],
            'supported_patterns' => $options['supported_patterns'],
            'design_patterns' => $options['design_patterns'],
            'stickers' => $options['stickers'],
            'default_configuration' => $options['default_configuration'],
            'default_camera_view' => $options['default_camera_view'],
            'features' => $options['features'],
        ];
    }
}
