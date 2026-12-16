<?php

namespace App\Http\Resources\Api\V1\Admin;

use App\Models\BoatPricingRule;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin BoatPricingRule */
class AdminBoatPricingRuleResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'boat_model_id' => $this->boat_model_id,
            'boat_model' => $this->whenLoaded('boatModel', fn () => [
                'id' => $this->boatModel->id,
                'name' => $this->boatModel->name,
                'model_number' => $this->boatModel->model_number,
            ]),
            'category' => $this->category->value,
            'category_label' => $this->category->label(),
            'code' => $this->code,
            'name' => $this->name,
            'description' => $this->description,
            'charge_type' => $this->charge_type,
            'currency' => $this->currency,
            'unit_price' => $this->unit_price !== null ? (string) $this->unit_price : null,
            'is_free' => $this->is_free,
            'is_price_configured' => $this->is_free || $this->unit_price !== null,
            'is_optional' => $this->is_optional,
            'condition_meta' => $this->condition_meta,
            'sort_order' => $this->sort_order,
            'is_active' => $this->is_active,
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
