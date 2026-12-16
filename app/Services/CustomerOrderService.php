<?php

namespace App\Services;

use App\Enums\OrderStatus;
use App\Models\Order;
use App\Models\OrderStatusHistory;
use App\Support\HistoricalModelPayload;

class CustomerOrderService
{
    /**
     * Build customer-safe order tracking payload (never exposes private order_notes or internal history).
     *
     * @return array<string, mixed>
     */
    public function customerPayload(Order $order): array
    {
        $order->loadMissing([
            'quotation:id,quotation_number',
            'customizationRequest.assets',
            'boatModel.category',
            'boatModelAsset',
            'items',
            'customerVisibleStatusHistories',
        ]);

        $historical = HistoricalModelPayload::build(
            requestRecord: $order->customizationRequest,
            historicalAsset: $order->boatModelAsset,
            boatModel: $order->boatModel,
            modelVersion: $order->model_version,
            boatSnapshot: is_array($order->boat_snapshot) ? $order->boat_snapshot : [],
            useSignedCustomerUrls: true,
        );

        return [
            'id' => $order->id,
            'orderNumber' => $order->order_number,
            'quotationNumber' => $order->quotation?->quotation_number,
            'customizationRequestReference' => $order->customizationRequest?->reference_number,
            'status' => $order->status->value,
            'statusLabel' => $order->status->label(),
            'currency' => $order->currency,
            'orderDate' => $order->order_date?->toDateString(),
            'estimatedCompletionDate' => $order->estimated_completion_date?->toDateString(),
            'actualCompletionDate' => $order->actual_completion_date?->toDateString(),
            'deliveryDate' => $order->delivery_date?->toDateString(),
            'confirmedAt' => $order->confirmed_at?->toIso8601String(),
            'deliveredAt' => $order->delivered_at?->toIso8601String(),
            'cancelledAt' => $order->cancelled_at?->toIso8601String(),
            'grandTotal' => (string) $order->grand_total,
            'subtotal' => (string) $order->subtotal,
            'discountAmount' => (string) $order->discount_amount,
            'taxRate' => $order->tax_rate !== null ? (string) $order->tax_rate : null,
            'taxAmount' => (string) $order->tax_amount,
            'boatSnapshot' => $order->boat_snapshot,
            'customerSnapshot' => $order->customer_snapshot,
            'configuration' => $order->configuration,
            'modelVersion' => $order->model_version,
            ...$historical,
            'items' => $order->items->map(fn ($item) => [
                'id' => $item->id,
                'itemType' => $item->item_type,
                'description' => $item->description,
                'quantity' => (string) $item->quantity,
                'unitRate' => (string) $item->unit_rate,
                'amount' => (string) $item->amount,
            ])->values()->all(),
            'timeline' => $order->customerVisibleStatusHistories->map(function (OrderStatusHistory $hist) {
                $statusEnum = OrderStatus::tryFrom($hist->new_status);

                return [
                    'id' => $hist->id,
                    'status' => $hist->new_status,
                    'statusLabel' => $statusEnum?->label() ?? ucfirst(str_replace('_', ' ', $hist->new_status)),
                    'remarks' => $hist->remarks,
                    'createdAt' => $hist->created_at?->toIso8601String(),
                ];
            })->values()->all(),
        ];
    }
}
