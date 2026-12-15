<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatModelAsset;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatModelAsset */
class AdminBoatModelAssetResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'boat_model_id' => $this->boat_model_id,
            'asset_version' => $this->asset_version,
            'glb_url' => PublicAssetUrl::absolute($this->glb_path),
            'file_size' => $this->file_size,
            'orientation' => $this->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
            'scale' => $this->scale ?? 1.0,
            'inspection_metadata' => $this->inspection_metadata,
            'customization_schema' => $this->customization_schema ?? [],
            'is_active' => $this->is_active,
            'notes' => $this->notes,
            'boat_model' => $this->whenLoaded('boatModel', fn () => $this->boatModel ? [
                'id' => $this->boatModel->id,
                'name' => $this->boatModel->name,
                'slug' => $this->boatModel->slug,
                'model_number' => $this->boatModel->model_number,
                'is_published' => $this->boatModel->is_published,
            ] : null),
            'uploader' => $this->whenLoaded('uploader', fn () => $this->uploader ? [
                'id' => $this->uploader->id,
                'name' => $this->uploader->name,
                'email' => $this->uploader->email,
            ] : null),
            'customization_requests_count' => $this->whenCounted('customizationRequests'),
            'customization_drafts_count' => $this->whenCounted('customizationDrafts'),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
