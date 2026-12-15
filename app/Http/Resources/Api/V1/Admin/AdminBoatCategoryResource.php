<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatCategory */
class AdminBoatCategoryResource extends JsonResource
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
            'is_active' => $this->is_active,
            'boat_models_count' => $this->whenCounted('boatModels'),
            'boat_models' => $this->whenLoaded('boatModels', function () {
                return $this->boatModels->map(fn (BoatModel $boat) => [
                    'id' => $boat->id,
                    'name' => $boat->name,
                    'slug' => $boat->slug,
                    'model_number' => $boat->model_number,
                    'is_active' => $boat->is_active,
                    'is_published' => $boat->is_published,
                ])->values()->all();
            }),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
