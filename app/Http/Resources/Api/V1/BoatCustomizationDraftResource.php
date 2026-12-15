<?php

namespace App\Http\Resources\Api\V1;

use App\Models\BoatCustomizationDraft;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatCustomizationDraft */
class BoatCustomizationDraftResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'boat_model_id' => $this->boat_model_id,
            'boat_model_asset_id' => $this->boat_model_asset_id,
            'model_version' => $this->model_version,
            'schema_version' => $this->schema_version,
            'configuration' => $this->configuration,
            'expires_at' => $this->expires_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
            'boat_model' => new BoatModelResource($this->whenLoaded('boatModel')),
            'assets' => CustomizationRequestAssetResource::collection($this->whenLoaded('assets')),
        ];
    }
}
