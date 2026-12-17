<?php

namespace App\Http\Resources\Api\V1;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

/** @mixin User */
class CustomerUserResource extends JsonResource
{
    /**
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'role' => $this->role,
            'name' => $this->name,
            'email' => $this->email,
            'phone_number' => $this->phone_number,
            'is_active' => (bool) $this->is_active,
            'email_verified_at' => $this->email_verified_at?->toIso8601String(),
            'last_login_at' => $this->last_login_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'customer_profile' => $this->whenLoaded('customerProfile', fn () => $this->customerProfile ? [
                'id' => $this->customerProfile->id,
                'full_name' => $this->customerProfile->full_name,
                'phone_number' => $this->customerProfile->phone_number,
                'email' => $this->customerProfile->email,
                'address' => $this->customerProfile->address,
            ] : null),
            'counts' => [
                'drafts' => $this->whenCounted('customizationDrafts'),
                'requests' => $this->whenCounted('customizationRequests'),
                'unread_notifications' => $this->whenCounted('unreadNotifications'),
            ],
        ];
    }
}
