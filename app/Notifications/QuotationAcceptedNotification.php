<?php

namespace App\Notifications;

use App\Models\Quotation;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class QuotationAcceptedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public Quotation $quotation,
        public int $revisionNumber,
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
            'grand_total' => (string) $this->quotation->grand_total,
            'currency' => $this->quotation->currency,
            'title' => "Quotation {$this->quotation->quotation_number} accepted",
            'message' => "{$customerName} accepted Revision #{$this->revisionNumber} ({$this->quotation->currency} {$this->quotation->grand_total}). Ready to convert to an order.",
            'action_url' => route('admin.quotations.show', ['id' => $this->quotation->id], false),
        ];
    }
}
