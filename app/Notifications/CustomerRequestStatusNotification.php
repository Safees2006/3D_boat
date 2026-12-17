<?php

namespace App\Notifications;

use App\Enums\CustomizationRequestStatus;
use App\Models\CustomizationRequest;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CustomerRequestStatusNotification extends Notification
{
    use Queueable;

    public function __construct(
        private CustomizationRequest $customizationRequest,
        private CustomizationRequestStatus $newStatus,
        private ?string $customerReason = null,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Safe customer-facing notification payload (excludes internal admin remarks and private notes).
     *
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        $reference = $this->customizationRequest->reference_number;
        $boatName = $this->customizationRequest->boat_snapshot['name'] ?? 'Fishing Boat';

        return [
            'type' => 'request_status_changed',
            'reference_number' => $reference,
            'status' => $this->newStatus->value,
            'status_label' => $this->newStatus->label(),
            'title' => "Request {$reference} is now {$this->newStatus->label()}",
            'message' => "Your customization request {$reference} ({$boatName}) moved to {$this->newStatus->label()}.",
            'reason' => $this->newStatus->requiresReason() && $this->customerReason !== '' ? $this->customerReason : null,
        ];
    }
}
