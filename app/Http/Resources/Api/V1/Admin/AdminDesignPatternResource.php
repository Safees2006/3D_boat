<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatModel;
use App\Models\DesignPattern;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin DesignPattern */
class AdminDesignPatternResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'code' => $this->code,
            'description' => $this->description,
            'preview_image_url' => PublicAssetUrl::absolute($this->preview_image_path),
            'renderer_type' => $this->renderer_type,
            'mask_image_url' => PublicAssetUrl::absolute($this->mask_image_path),
            'renderer_config' => $this->renderer_config,
            'primary_default_color' => $this->primary_default_color,
            'secondary_default_color' => $this->secondary_default_color,
            'accent_default_color' => $this->accent_default_color,
            'customizable_channels' => $this->customizable_channels ?? ['primary' => true, 'secondary' => true, 'accent' => true],
            'sort_order' => $this->sort_order,
            'is_active' => $this->is_active,
            'boat_models_count' => $this->whenCounted('boatModels'),
            'compatible_boats' => $this->whenLoaded('boatModels', fn () => $this->boatModels->map(fn (BoatModel $boat) => [
                'boat_model_id' => $boat->id,
                'name' => $boat->name,
                'model_number' => $boat->model_number,
                'boat_model_asset_id' => $boat->pivot?->boat_model_asset_id,
            ])->values()->all()),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
