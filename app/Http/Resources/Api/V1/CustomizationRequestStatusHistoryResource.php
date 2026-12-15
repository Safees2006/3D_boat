<?php

namespace App\Http\Resources\Api\V1;

use App\Models\CustomizationRequestStatusHistory;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin CustomizationRequestStatusHistory */
class CustomizationRequestStatusHistoryResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'previous_status' => $this->previous_status?->value,
            'new_status' => $this->new_status->value,
            'new_status_label' => $this->new_status->label(),
            'remarks' => $this->remarks,
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
