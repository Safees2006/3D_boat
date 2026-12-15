<?php

namespace App\Http\Resources\Api\V1;

use App\Models\BoatCategory;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatCategory */
class BoatCategoryResource extends JsonResource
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
            'description' => $this->description,
            'image_url' => PublicAssetUrl::absolute($this->image_path),
            'sort_order' => $this->sort_order,
            'boat_models_count' => $this->whenCounted('boatModels'),
        ];
    }
}
