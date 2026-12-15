<?php

namespace App\Http\Resources\Api\V1;

use App\Models\BoatModel;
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
        $schema = $asset?->customization_schema ?? [];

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
            'parts' => $schema['parts'] ?? [],
            'default_colors' => $schema['default_colors'] ?? [],
            'supported_patterns' => $schema['supported_patterns'] ?? [],
            'features' => $schema['features'] ?? [
                'design_patterns' => false,
                'boat_name' => false,
                'stickers' => false,
                'custom_logo' => false,
            ],
        ];
    }
}
