<?php

namespace App\Http\Resources\Api\V1;

use App\Models\CustomizationRequest;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CustomizationRequest */
class CustomizationRequestResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'reference_number' => $this->reference_number,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'boat_model_id' => $this->boat_model_id,
            'boat_model_asset_id' => $this->boat_model_asset_id,
            'model_version' => $this->model_version,
            'schema_version' => $this->schema_version,
            'customer_snapshot' => $this->customer_snapshot,
            'boat_snapshot' => $this->boat_snapshot,
            'configuration' => $this->configuration,
            'additional_requirements' => $this->additional_requirements,
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'submitted_at' => $this->submitted_at?->toIso8601String(),
            'assets' => CustomizationRequestAssetResource::collection($this->whenLoaded('assets')),
            'status_histories' => CustomizationRequestStatusHistoryResource::collection($this->whenLoaded('statusHistories')),
        ];
    }
}
