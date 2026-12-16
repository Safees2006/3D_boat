<?php

namespace App\Notifications;

use App\Models\Order;
use Illuminate\Bus\Queueable;
use Illuminate\Notifications\Notification;

class OrderCreatedNotification extends Notification
{
    use Queueable;

    public function __construct(
        public Order $order,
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
        $customerName = $this->order->customer_snapshot['full_name'] ?? $this->order->customer?->full_name ?? 'Customer';
        $boatName = $this->order->boat_snapshot['name'] ?? 'Fishing Boat';

        return [
            'order_id' => $this->order->id,
            'order_number' => $this->order->order_number,
            'customer_name' => $customerName,
            'boat_name' => $boatName,
            'grand_total' => (string) $this->order->grand_total,
            'currency' => $this->order->currency,
            'title' => "Order {$this->order->order_number} confirmed",
            'message' => "{$customerName}'s {$boatName} order ({$this->order->currency} {$this->order->grand_total}) has been confirmed.",
            'action_url' => route('admin.orders.show', ['id' => $this->order->id], false),
        ];
    }
}
