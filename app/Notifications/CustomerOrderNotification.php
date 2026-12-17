<?php

namespace App\Notifications;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class CustomerOrderNotification extends Notification
{
    use Queueable;

    public function __construct(
        private Order $order,
        private string $event = 'confirmed',
        private ?string $previousStatusLabel = null,
        private ?string $customerVisibleRemarks = null,
    ) {}

    /**
     * @return list<string>
     */
    public function via(object $notifiable): array
    {
        return ['database'];
    }

    /**
     * Safe customer-facing order notification (never exposes internal order notes).
     *
     * @return array<string, mixed>
     */
    public function toDatabase(object $notifiable): array
    {
        $orderNumber = $this->order->order_number;
        $status = $this->order->status;

        $title = match (true) {
            $this->event === 'confirmed' => "Order {$orderNumber} Confirmed",
            $status->value === 'ready_for_delivery' => "Order {$orderNumber} Ready for Delivery",
            $status->value === 'delivered' => "Order {$orderNumber} Delivered",
            default => "Order {$orderNumber} Updated: {$status->label()}",
        };

        $message = $this->event === 'confirmed'
            ? "Your manufacturing order {$orderNumber} has been confirmed."
            : "Your order {$orderNumber} progressed from {$this->previousStatusLabel} to {$status->label()}.";

        return [
            'type' => $this->event === 'confirmed' ? 'order_confirmed' : 'order_status_updated',
            'order_number' => $orderNumber,
            'status' => $status->value,
            'status_label' => $status->label(),
            'estimated_completion_date' => $this->order->estimated_completion_date?->toDateString(),
            'delivery_date' => $this->order->delivery_date?->toDateString(),
            'title' => $title,
            'message' => $message,
            'remarks' => $this->customerVisibleRemarks,
        ];
    }
}
