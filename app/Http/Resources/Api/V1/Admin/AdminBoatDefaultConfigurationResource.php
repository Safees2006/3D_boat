<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatDefaultConfiguration;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatDefaultConfiguration */
class AdminBoatDefaultConfigurationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'boat_model_id' => $this->boat_model_id,
            'boat_model_asset_id' => $this->boat_model_asset_id,
            'default_camera_view' => $this->default_camera_view,
            'configuration' => $this->configuration,
            'asset_version' => $this->whenLoaded('asset', fn () => $this->asset?->asset_version),
            'boat_model' => $this->whenLoaded('boatModel', fn () => $this->boatModel ? [
                'id' => $this->boatModel->id,
                'name' => $this->boatModel->name,
                'slug' => $this->boatModel->slug,
                'model_number' => $this->boatModel->model_number,
            ] : null),
            'updater' => $this->whenLoaded('updater', fn () => $this->updater ? [
                'id' => $this->updater->id,
                'name' => $this->updater->name,
            ] : null),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
