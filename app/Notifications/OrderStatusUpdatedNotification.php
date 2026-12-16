<?php

namespace App\Notifications;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class OrderStatusUpdatedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public Order $order,
        public string $previousStatusLabel,
        public string $newStatusLabel,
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
        return [
            'order_id' => $this->order->id,
            'order_number' => $this->order->order_number,
            'previous_status' => $this->previousStatusLabel,
            'new_status' => $this->newStatusLabel,
            'title' => "Order {$this->order->order_number}: {$this->newStatusLabel}",
            'message' => "Order moved from {$this->previousStatusLabel} to {$this->newStatusLabel}.",
            'action_url' => route('admin.orders.show', ['id' => $this->order->id], false),
        ];
    }
}
