<?php

namespace App\Http\Resources\Api\V1;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class CustomerOrderResource extends JsonResource
{
    /**
     * Customer-facing order summary resource (never exposes internal order notes).
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'quotation_number' => $this->whenLoaded('quotation', fn () => $this->quotation->quotation_number),
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'currency' => $this->currency,
            'order_date' => $this->order_date?->toDateString(),
            'estimated_completion_date' => $this->estimated_completion_date?->toDateString(),
            'actual_completion_date' => $this->actual_completion_date?->toDateString(),
            'delivery_date' => $this->delivery_date?->toDateString(),
            'boat_model_name' => $this->boat_snapshot['name'] ?? null,
            'boat_name' => $this->configuration['boatName']['text'] ?? '',
            'grand_total' => (string) $this->grand_total,
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'delivered_at' => $this->delivered_at?->toIso8601String(),
        ];
    }
}
