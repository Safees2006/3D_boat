<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\Quotation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Quotation */
class AdminQuotationResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'quotation_number' => $this->quotation_number,
            'customization_request_id' => $this->customization_request_id,
            'customization_request_reference' => $this->whenLoaded('customizationRequest', fn () => $this->customizationRequest->reference_number),
            'customer_id' => $this->customer_id,
            'customer_name' => $this->customer_snapshot['full_name'] ?? $this->customer?->full_name,
            'boat_model_id' => $this->boat_model_id,
            'boat_model_name' => $this->boat_snapshot['name'] ?? $this->boatModel?->name,
            'boat_name' => $this->configuration['boatName']['text'] ?? '',
            'model_version' => $this->model_version,
            'current_revision_number' => $this->current_revision_number,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'currency' => $this->currency,
            'quotation_date' => $this->quotation_date?->toDateString(),
            'valid_until' => $this->valid_until?->toDateString(),
            'estimated_completion_date' => $this->estimated_completion_date?->toDateString(),
            'subtotal' => (string) $this->subtotal,
            'discount_type' => $this->discount_type->value,
            'discount_value' => (string) $this->discount_value,
            'discount_amount' => (string) $this->discount_amount,
            'tax_rate' => $this->tax_rate !== null ? (string) $this->tax_rate : null,
            'tax_amount' => (string) $this->tax_amount,
            'grand_total' => (string) $this->grand_total,
            'terms_and_conditions' => $this->terms_and_conditions,
            'customer_notes' => $this->customer_notes,
            'private_notes' => $this->private_notes,
            'items' => $this->whenLoaded('items', fn () => $this->items->map(fn ($item) => [
                'id' => $item->id,
                'pricing_rule_id' => $item->pricing_rule_id,
                'item_type' => $item->item_type,
                'description' => $item->description,
                'quantity' => (string) $item->quantity,
                'unit_rate' => (string) $item->unit_rate,
                'amount' => (string) $item->amount,
                'is_manual' => $item->is_manual,
            ])->values()->all()),
            'linked_order' => $this->whenLoaded('order', fn () => $this->order ? [
                'id' => $this->order->id,
                'order_number' => $this->order->order_number,
                'status' => $this->order->status->value,
            ] : null),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
