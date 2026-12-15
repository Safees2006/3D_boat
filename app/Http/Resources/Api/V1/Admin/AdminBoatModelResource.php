<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatModel;
use App\Models\BoatModelImage;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatModel */
class AdminBoatModelResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'boat_category_id' => $this->boat_category_id,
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
            'is_active' => $this->is_active,
            'is_published' => $this->is_published,
            'is_featured' => $this->is_featured,
            'sort_order' => $this->sort_order,
            'category' => $this->whenLoaded('category', fn () => $this->category ? [
                'id' => $this->category->id,
                'name' => $this->category->name,
                'slug' => $this->category->slug,
                'is_active' => $this->category->is_active,
            ] : null),
            'active_asset' => $this->whenLoaded('activeAsset', fn () => $this->activeAsset ? [
                'id' => $this->activeAsset->id,
                'asset_version' => $this->activeAsset->asset_version,
                'glb_url' => PublicAssetUrl::absolute($this->activeAsset->glb_path),
                'is_active' => $this->activeAsset->is_active,
            ] : null),
            'images' => $this->whenLoaded('images', fn () => $this->images->map(fn (BoatModelImage $img) => [
                'id' => $img->id,
                'image_url' => PublicAssetUrl::absolute($img->image_path),
                'alt_text' => $img->alt_text,
                'is_primary' => $img->is_primary,
                'sort_order' => $img->sort_order,
            ])->values()->all()),
            'assets_count' => $this->whenCounted('assets'),
            'images_count' => $this->whenCounted('images'),
            'customization_requests_count' => $this->whenCounted('customizationRequests'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
