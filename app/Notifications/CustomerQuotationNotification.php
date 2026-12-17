<?php

namespace App\Notifications;

use App\Models\Quotation;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CustomerQuotationNotification extends Notification
{
    use Queueable;

    public function __construct(
        private Quotation $quotation,
        private string $event = 'issued',
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Safe customer-facing quotation notification (never exposes private_notes or share hashes).
     *
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        $isRevised = $this->event === 'revised';
        $quotationNumber = $this->quotation->quotation_number;
        $revision = $this->quotation->current_revision_number;

        return [
            'type' => $isRevised ? 'quotation_revised' : 'quotation_issued',
            'quotation_number' => $quotationNumber,
            'customization_request_reference' => $this->quotation->customizationRequest?->reference_number,
            'revision_number' => $revision,
            'currency' => $this->quotation->currency,
            'grand_total' => (string) $this->quotation->grand_total,
            'valid_until' => $this->quotation->valid_until?->toDateString(),
            'title' => $isRevised
                ? "Quotation {$quotationNumber} Updated (Rev #{$revision})"
                : "New Quotation {$quotationNumber} Ready",
            'message' => "Quotation {$quotationNumber} (Revision #{$revision}) totalling {$this->quotation->currency} {$this->quotation->grand_total} is ready for your review.",
        ];
    }
}
