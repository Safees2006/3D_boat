<?php

namespace App\Notifications;

use App\Models\Quotation;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class QuotationChangesRequestedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public Quotation $quotation,
        public int $revisionNumber,
        public ?string $remarks = null,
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
        $customerName = $this->quotation->customer_snapshot['full_name'] ?? $this->quotation->customer?->full_name ?? 'Customer';

        return [
            'quotation_id' => $this->quotation->id,
            'quotation_number' => $this->quotation->quotation_number,
            'revision_number' => $this->revisionNumber,
            'customer_name' => $customerName,
            'remarks' => $this->remarks,
            'title' => "Changes requested on {$this->quotation->quotation_number}",
            'message' => "{$customerName} requested changes on Revision #{$this->revisionNumber}.",
            'action_url' => route('admin.quotations.show', ['id' => $this->quotation->id], false),
        ];
    }
}
