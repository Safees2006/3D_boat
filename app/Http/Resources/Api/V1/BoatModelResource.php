<?php

namespace App\Http\Resources\Api\V1;

use App\Models\BoatModel;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatModel */
class BoatModelResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'model_number' => $this->model_number,
            'description' => $this->description,
            'dimensions' => [
                'length' => $this->length,
                'width' => $this->width,
                'height' => $this->height,
                'unit' => $this->measurement_unit,
            ],
            'material' => $this->material,
            'capacity' => $this->capacity,
            'engine_compatibility' => $this->engine_compatibility,
            'specifications' => $this->specifications,
            'thumbnail_url' => PublicAssetUrl::absolute($this->thumbnail_path),
            'is_featured' => $this->is_featured,
            'has_3d_model' => $this->relationLoaded('activeAsset')
                ? $this->activeAsset !== null
                : false,
            'category' => new BoatCategoryResource($this->whenLoaded('category')),
        ];
    }
}
