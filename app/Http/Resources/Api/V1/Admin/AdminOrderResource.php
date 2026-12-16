<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Order */
class AdminOrderResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'order_number' => $this->order_number,
            'quotation_id' => $this->quotation_id,
            'quotation_number' => $this->whenLoaded('quotation', fn () => $this->quotation->quotation_number),
            'customization_request_id' => $this->customization_request_id,
            'customer_id' => $this->customer_id,
            'customer_name' => $this->customer_snapshot['full_name'] ?? $this->customer?->full_name,
            'customer_phone' => $this->customer_snapshot['phone_number'] ?? $this->customer?->phone_number,
            'boat_model_id' => $this->boat_model_id,
            'boat_model_name' => $this->boat_snapshot['name'] ?? $this->boatModel?->name,
            'boat_name' => $this->configuration['boatName']['text'] ?? '',
            'model_version' => $this->model_version,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'currency' => $this->currency,
            'order_date' => $this->order_date?->toDateString(),
            'estimated_production_start_date' => $this->estimated_production_start_date?->toDateString(),
            'actual_production_start_date' => $this->actual_production_start_date?->toDateString(),
            'estimated_completion_date' => $this->estimated_completion_date?->toDateString(),
            'actual_completion_date' => $this->actual_completion_date?->toDateString(),
            'delivery_date' => $this->delivery_date?->toDateString(),
            'subtotal' => (string) $this->subtotal,
            'discount_type' => $this->discount_type->value,
            'discount_value' => (string) $this->discount_value,
            'discount_amount' => (string) $this->discount_amount,
            'tax_rate' => $this->tax_rate !== null ? (string) $this->tax_rate : null,
            'tax_amount' => (string) $this->tax_amount,
            'grand_total' => (string) $this->grand_total,
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'delivered_at' => $this->delivered_at?->toIso8601String(),
            'cancelled_at' => $this->cancelled_at?->toIso8601String(),
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'item_type' => $item->item_type,
                'description' => $item->description,
                'quantity' => (string) $item->quantity,
                'unit_rate' => (string) $item->unit_rate,
                'amount' => (string) $item->amount,
            ])->values()->all()),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
