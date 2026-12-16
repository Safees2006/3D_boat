<?php

namespace App\Http\Resources\Api\V1;

use App\Models\Quotation;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin Quotation */
class CustomerQuotationResource extends JsonResource
{
    /**
     * Customer-facing quotation summary resource (never exposes private administrative notes).
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'quotation_number' => $this->quotation_number,
            'customization_request_reference' => $this->whenLoaded('customizationRequest', fn () => $this->customizationRequest->reference_number),
            'revision_number' => $this->current_revision_number,
            'status' => $this->status->value,
            'status_label' => $this->status->label(),
            'currency' => $this->currency,
            'quotation_date' => $this->quotation_date?->toDateString(),
            'valid_until' => $this->valid_until?->toDateString(),
            'estimated_completion_date' => $this->estimated_completion_date?->toDateString(),
            'boat_model_name' => $this->boat_snapshot['name'] ?? null,
            'boat_name' => $this->configuration['boatName']['text'] ?? '',
            'subtotal' => (string) $this->subtotal,
            'discount_amount' => (string) $this->discount_amount,
            'tax_rate' => $this->tax_rate !== null ? (string) $this->tax_rate : null,
            'tax_amount' => (string) $this->tax_amount,
            'grand_total' => (string) $this->grand_total,
            'issued_at' => $this->issued_at?->toIso8601String(),
            'accepted_at' => $this->accepted_at?->toIso8601String(),
        ];
    }
}
