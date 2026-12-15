<?php

namespace App\Notifications;

use App\Models\CustomizationRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class NewCustomizationRequestNotification extends Notification
{
    use Queueable;

    public function __construct(
        public CustomizationRequest $customizationRequest,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        $customerName = $this->customizationRequest->customer_snapshot['full_name']
            ?? $this->customizationRequest->customer?->full_name
            ?? 'Customer';

        $boatName = $this->customizationRequest->boat_snapshot['name']
            ?? $this->customizationRequest->boatModel?->name
            ?? 'Fishing Boat';

        return [
            'customization_request_id' => $this->customizationRequest->id,
            'reference_number' => $this->customizationRequest->reference_number,
            'customer_name' => $customerName,
            'boat_name' => $boatName,
            'boat_model_number' => $this->customizationRequest->boat_snapshot['model_number'] ?? null,
            'status' => $this->customizationRequest->status->value,
            'submitted_at' => $this->customizationRequest->submitted_at?->toIso8601String(),
            'title' => "New request {$this->customizationRequest->reference_number}",
            'message' => "{$customerName} submitted a customization request for {$boatName}.",
            'action_url' => route('admin.customization-requests.show', ['reference' => $this->customizationRequest->reference_number], false),
        ];
    }
}
