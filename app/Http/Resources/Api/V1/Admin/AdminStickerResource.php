<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatModel;
use App\Models\Sticker;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Sticker */
class AdminStickerResource extends JsonResource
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
            'category' => $this->category,
            'image_url' => PublicAssetUrl::absolute($this->image_path),
            'default_scale' => $this->default_scale,
            'default_rotation' => $this->default_rotation,
            'supports_color_customization' => $this->supports_color_customization,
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
