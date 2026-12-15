<?php

namespace App\Http\Resources\Api\V1\Admin;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class AdminCustomerResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'user_id' => $this->user_id,
            'full_name' => $this->full_name,
            'phone_number' => $this->phone_number,
            'email' => $this->email,
            'address' => $this->address,
            'customization_requests_count' => $this->whenCounted('customizationRequests', fn () => (int) $this->customization_requests_count, 0),
            'approved_requests_count' => isset($this->approved_requests_count) ? (int) $this->approved_requests_count : 0,
            'pending_requests_count' => isset($this->pending_requests_count) ? (int) $this->pending_requests_count : 0,
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
