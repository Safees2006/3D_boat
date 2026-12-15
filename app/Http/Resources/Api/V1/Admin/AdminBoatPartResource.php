<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatPart;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatPart */
class AdminBoatPartResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'boat_model_asset_id' => $this->boat_model_asset_id,
            'part_key' => $this->part_key,
            'display_name' => $this->display_name,
            'mesh_names' => $this->mesh_names ?? [],
            'material_names' => $this->material_names ?? [],
            'default_color' => $this->default_color,
            'allow_custom_hex' => $this->allow_custom_hex,
            'is_customizable' => $this->is_customizable,
            'sort_order' => $this->sort_order,
            'is_active' => $this->is_active,
            'asset' => $this->whenLoaded('asset', fn () => $this->asset ? [
                'id' => $this->asset->id,
                'asset_version' => $this->asset->asset_version,
                'boat_model_id' => $this->asset->boat_model_id,
                'boat_model_name' => $this->asset->boatModel?->name,
                'boat_model_number' => $this->asset->boatModel?->model_number,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
