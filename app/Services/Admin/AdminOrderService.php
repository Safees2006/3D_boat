<?php

namespace App\Services\Admin;

use App\Enums\DiscountType;
use App\Enums\OrderStatus;
use App\Enums\QuotationStatus;
use App\Enums\SavedDesignStatus;
use App\Models\BoatCustomizationDraft;
use App\Models\Customer;
use App\Models\Order;
use App\Models\OrderNote;
use App\Models\OrderStatusHistory;
use App\Models\Quotation;
use App\Models\QuotationAcceptance;
use App\Models\QuotationRevision;
use App\Models\QuotationStatusHistory;
use App\Models\User;
use App\Notifications\CustomerOrderNotification;
use App\Notifications\OrderCreatedNotification;
use App\Notifications\OrderStatusUpdatedNotification;
use App\Services\RequestReferenceGenerator;
use App\Support\GuestAccessTokenStore;
use App\Support\HistoricalModelPayload;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;

class AdminOrderService
{
    public function __construct(
        private RequestReferenceGenerator $referenceGenerator,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = isset($filters['status']) && $filters['status'] !== '' ? (string) $filters['status'] : null;
        $customerId = isset($filters['customer_id']) && $filters['customer_id'] !== '' ? (int) $filters['customer_id'] : null;
        $boatModelId = isset($filters['boat_model_id']) && $filters['boat_model_id'] !== '' ? (int) $filters['boat_model_id'] : null;
        $dateFrom = isset($filters['date_from']) && $filters['date_from'] !== '' ? Carbon::parse((string) $filters['date_from'])->toDateString() : null;
        $dateTo = isset($filters['date_to']) && $filters['date_to'] !== '' ? Carbon::parse((string) $filters['date_to'])->toDateString() : null;
        $sortBy = (string) ($filters['sort_by'] ?? 'order_date');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSort = ['order_number', 'order_date', 'estimated_completion_date', 'grand_total', 'status', 'created_at'];
        if (! in_array($sortBy, $allowedSort, true)) {
            $sortBy = 'order_date';
        }

        return Order::query()
            ->with([
                'quotation:id,quotation_number',
                'customer:id,full_name,phone_number',
                'boatModel:id,name,model_number',
                'customizationRequest.previewImages',
                'savedDesign.previewImages',
            ])
            ->when($search !== '', function (Builder $query) use ($search) {
                $term = "%{$search}%";
                $query->where(function (Builder $sub) use ($term) {
                    $sub->where('order_number', 'like', $term)
                        ->orWhere('design_reference', 'like', $term)
                        ->orWhereHas('quotation', fn (Builder $qq) => $qq->where('quotation_number', 'like', $term))
                        ->orWhereHas('customer', function (Builder $cq) use ($term) {
                            $cq->where('full_name', 'like', $term)
                                ->orWhere('phone_number', 'like', $term);
                        })
                        ->orWhereHas('boatModel', fn (Builder $bq) => $bq->where('name', 'like', $term)->orWhere('model_number', 'like', $term));
                });
            })
            ->when($status !== null, fn (Builder $query) => $query->where('status', $status))
            ->when($customerId !== null, fn (Builder $query) => $query->where('customer_id', $customerId))
            ->when($boatModelId !== null, fn (Builder $query) => $query->where('boat_model_id', $boatModelId))
            ->when($dateFrom !== null, fn (Builder $query) => $query->where('order_date', '>=', $dateFrom))
            ->when($dateTo !== null, fn (Builder $query) => $query->where('order_date', '<=', $dateTo))
            ->orderBy($sortBy, $sortDir)
            ->orderBy('id', $sortDir)
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Atomically convert an accepted quotation revision into a confirmed manufacturing order.
     *
     * @param  array<string, mixed>  $options
     * @return array{order: Order, tracking_url: string, access_token: string|null, created: bool}
     */
    public function convertFromQuotation(Quotation $quotation, User $actor, array $options = []): array
    {
        $result = DB::transaction(function () use ($quotation, $actor, $options): array {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            $existingOrder = Order::query()->where('quotation_id', $locked->id)->first();
            if ($existingOrder !== null) {
                throw ValidationException::withMessages([
                    'quotation' => ["An order ({$existingOrder->order_number}) already exists for this quotation."],
                ]);
            }

            if ($locked->status !== QuotationStatus::Accepted) {
                throw ValidationException::withMessages([
                    'quotation' => ['Only Accepted quotations can be converted into confirmed orders.'],
                ]);
            }

            $acceptedRevision = QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->where('is_superseded', false)
                ->first();

            $acceptance = QuotationAcceptance::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->first();

            if ($acceptedRevision === null || $acceptance === null) {
                throw ValidationException::withMessages([
                    'quotation' => ['A verified acceptance record on the active revision is required before converting to an order.'],
                ]);
            }

            $orderNumber = $this->referenceGenerator->next(
                null,
                (string) config('boatcraft.order_prefix', 'ORD'),
            );

            $tokenData = GuestAccessTokenStore::generate();
            $now = now();

            try {
                $order = Order::query()->create([
                    'order_number' => $orderNumber,
                    'quotation_id' => $locked->id,
                    'quotation_revision_id' => $acceptedRevision->id,
                    'customization_request_id' => $locked->customization_request_id,
                    'customer_id' => $locked->customer_id,
                    'user_id' => $locked->user_id,
                    'boat_model_id' => $locked->boat_model_id,
                    'boat_model_asset_id' => $acceptedRevision->boat_model_asset_id,
                    'model_version' => $acceptedRevision->model_version,
                    'schema_version' => $locked->schema_version,
                    'status' => OrderStatus::Confirmed,
                    'currency' => $acceptedRevision->currency,
                    'order_date' => $now->toDateString(),
                    'estimated_production_start_date' => $options['estimated_production_start_date'] ?? null,
                    'estimated_completion_date' => $options['estimated_completion_date'] ?? $acceptedRevision->estimated_completion_date,
                    'subtotal' => $acceptedRevision->subtotal,
                    'discount_type' => $acceptedRevision->discount_type,
                    'discount_value' => $acceptedRevision->discount_value,
                    'discount_amount' => $acceptedRevision->discount_amount,
                    'tax_rate' => $acceptedRevision->tax_rate,
                    'tax_amount' => $acceptedRevision->tax_amount,
                    'grand_total' => $acceptedRevision->grand_total,
                    'configuration' => $acceptedRevision->configuration,
                    'customer_snapshot' => $acceptedRevision->customer_snapshot,
                    'boat_snapshot' => $acceptedRevision->boat_snapshot,
                    'terms_and_conditions' => $acceptedRevision->terms_and_conditions,
                    'customer_notes' => $acceptedRevision->customer_notes,
                    'access_token_hash' => $tokenData['hash'],
                    'confirmed_at' => $now,
                    'created_by' => $actor->id,
                ]);
            } catch (UniqueConstraintViolationException) {
                throw ValidationException::withMessages([
                    'quotation' => ['This quotation has already been converted into an order.'],
                ]);
            }

            $itemsSnapshot = is_array($acceptedRevision->items_snapshot) ? $acceptedRevision->items_snapshot : [];
            foreach ($itemsSnapshot as $idx => $item) {
                $order->items()->create([
                    'item_type' => (string) ($item['item_type'] ?? 'other'),
                    'description' => (string) ($item['description'] ?? 'Boat Customization Item'),
                    'quantity' => $item['quantity'] ?? '1.00',
                    'unit_rate' => $item['unit_rate'] ?? '0.00',
                    'amount' => $item['amount'] ?? '0.00',
                    'sort_order' => $idx,
                ]);
            }

            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'previous_status' => null,
                'new_status' => OrderStatus::Confirmed->value,
                'changed_by_user_id' => $actor->id,
                'remarks' => "Order confirmed from accepted quotation {$locked->quotation_number} (Rev #{$acceptedRevision->revision_number}).",
                'customer_visible' => true,
                'created_at' => $now,
            ]);

            $locked->update([
                'status' => QuotationStatus::ConvertedToOrder,
                'converted_at' => $now,
                'updated_by' => $actor->id,
            ]);

            $acceptedRevision->update([
                'status' => QuotationStatus::ConvertedToOrder,
            ]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $locked->current_revision_number,
                'previous_status' => QuotationStatus::Accepted->value,
                'new_status' => QuotationStatus::ConvertedToOrder->value,
                'changed_by_user_id' => $actor->id,
                'actor_type' => 'admin',
                'remarks' => "Converted to Order {$orderNumber}.",
                'created_at' => $now,
            ]);

            return [
                'order' => $order->fresh(['items', 'statusHistories']),
                'tracking_url' => Route::has('customer.orders.show')
                    ? route('customer.orders.show', [
                        'reference' => $orderNumber,
                        'token' => $tokenData['plain'],
                    ])
                    : route('admin.orders.show', ['id' => $order->id]),
                'access_token' => $tokenData['plain'],
                'created' => true,
            ];
        });

        $admins = User::query()->activeAdmins()->get();
        if ($admins->isNotEmpty()) {
            Notification::send($admins, new OrderCreatedNotification($result['order']));
        }

        $confirmedOrder = $result['order']->loadMissing(['user', 'customer.user']);
        $customerUser = $confirmedOrder->user ?? $confirmedOrder->customer?->user;
        if ($customerUser !== null && ! $customerUser->isAdmin() && $customerUser->is_active) {
            $customerUser->notify(new CustomerOrderNotification($confirmedOrder, 'confirmed'));
        }

        return $result;
    }

    /**
     * Create a confirmed Boat Yard order directly from a Saved Design (`DES-...`) with
     * immutable design, customer, and pricing snapshots (`price`, `advance_payment`, `remaining_balance`).
     *
     * @param  array<string, mixed>  $data
     */
    public function createFromSavedDesign(BoatCustomizationDraft $design, array $data, User $actor): Order
    {
        $design->loadMissing(['customer', 'boatModel.category', 'boatModelAsset', 'previewImages']);

        if ($design->status === SavedDesignStatus::Archived) {
            throw ValidationException::withMessages([
                'design_id' => ['Archived designs cannot be converted into orders. Restore the design first.'],
            ]);
        }

        $boatModel = $design->boatModel;
        $asset = $design->boatModelAsset;
        if ($boatModel === null || $asset === null) {
            throw ValidationException::withMessages([
                'design_id' => ['The saved design does not reference an active boat model or 3D asset.'],
            ]);
        }

        $resolvedCustomerId = isset($data['customer_id']) && $data['customer_id'] !== ''
            ? (int) $data['customer_id']
            : $design->customer_id;

        $customer = $resolvedCustomerId !== null
            ? Customer::query()->find($resolvedCustomerId)
            : null;

        if ($customer === null) {
            throw ValidationException::withMessages([
                'customer_id' => ['Please select a customer before creating an order.'],
            ]);
        }

        $priceCents = Money::toCents((string) ($data['price'] ?? '0'));
        $advanceCents = Money::toCents((string) ($data['advance_payment'] ?? '0'));

        if ($priceCents < 0) {
            throw ValidationException::withMessages([
                'price' => ['Order price cannot be negative.'],
            ]);
        }

        if ($advanceCents < 0 || $advanceCents > $priceCents) {
            throw ValidationException::withMessages([
                'advance_payment' => ['Advance payment must be between 0 and the total order price.'],
            ]);
        }

        $remainingCents = $priceCents - $advanceCents;
        $priceFormatted = Money::fromCents($priceCents);
        $advanceFormatted = Money::fromCents($advanceCents);
        $remainingFormatted = Money::fromCents($remainingCents);

        $currency = strtoupper((string) ($data['currency'] ?? config('boatcraft.default_currency', 'LKR')));
        $orderDate = ! empty($data['order_date'])
            ? Carbon::parse((string) $data['order_date'])->toDateString()
            : now()->toDateString();
        $estimatedCompletion = ! empty($data['estimated_completion_date'])
            ? Carbon::parse((string) $data['estimated_completion_date'])->toDateString()
            : null;
        $notes = isset($data['customer_notes']) && trim((string) $data['customer_notes']) !== ''
            ? trim((string) $data['customer_notes'])
            : null;

        $initialStatus = ! empty($data['status'])
            ? (OrderStatus::tryFrom((string) $data['status']) ?? OrderStatus::Confirmed)
            : OrderStatus::Confirmed;

        $customerSnapshot = [
            'id' => $customer->id,
            'full_name' => $customer->full_name,
            'phone_number' => $customer->phone_number,
            'email' => $customer->email,
            'address' => $customer->address,
        ];

        $boatSnapshot = [
            'id' => $boatModel->id,
            'name' => $boatModel->name,
            'slug' => $boatModel->slug,
            'model_number' => $boatModel->model_number,
            'category' => $boatModel->category?->name,
            'dimensions' => [
                'length' => $boatModel->length,
                'width' => $boatModel->width,
                'height' => $boatModel->height,
                'unit' => $boatModel->measurement_unit,
            ],
            'material' => $boatModel->material,
            'asset_version' => $design->model_version,
        ];

        $perspectivePreview = $design->previewImages->firstWhere('preview_angle', 'perspective')
            ?? $design->previewImages->first();
        $previewPath = $perspectivePreview
            ? route('admin.saved-designs.asset-preview', ['id' => $design->id, 'uuid' => $perspectivePreview->uuid], false)
            : $design->preview_image_path;

        $order = DB::transaction(function () use (
            $design,
            $customer,
            $boatModel,
            $asset,
            $actor,
            $initialStatus,
            $currency,
            $orderDate,
            $estimatedCompletion,
            $priceFormatted,
            $advanceFormatted,
            $remainingFormatted,
            $customerSnapshot,
            $boatSnapshot,
            $previewPath,
            $notes,
        ): Order {
            $orderNumber = $this->referenceGenerator->next(
                null,
                (string) config('boatcraft.order_prefix', 'ORD'),
            );

            $now = now();

            $order = Order::query()->create([
                'order_number' => $orderNumber,
                'quotation_id' => null,
                'quotation_revision_id' => null,
                'customization_request_id' => null,
                'boat_customization_draft_id' => $design->id,
                'design_reference' => $design->reference_number,
                'preview_image_path' => $previewPath,
                'customer_id' => $customer->id,
                'user_id' => $actor->id,
                'boat_model_id' => $boatModel->id,
                'boat_model_asset_id' => $asset->id,
                'model_version' => $design->model_version,
                'schema_version' => $design->schema_version,
                'status' => $initialStatus,
                'currency' => $currency,
                'order_date' => $orderDate,
                'estimated_completion_date' => $estimatedCompletion,
                'subtotal' => $priceFormatted,
                'discount_type' => DiscountType::None,
                'discount_value' => '0.00',
                'discount_amount' => '0.00',
                'tax_rate' => null,
                'tax_amount' => '0.00',
                'grand_total' => $priceFormatted,
                'advance_payment' => $advanceFormatted,
                'remaining_balance' => $remainingFormatted,
                'configuration' => $design->configuration,
                'customer_snapshot' => $customerSnapshot,
                'boat_snapshot' => $boatSnapshot,
                'customer_notes' => $notes,
                'confirmed_at' => $now,
                'created_by' => $actor->id,
            ]);

            $order->items()->create([
                'item_type' => 'base_boat',
                'description' => "Customized {$boatModel->name} ({$design->reference_number})",
                'quantity' => '1.00',
                'unit_rate' => $priceFormatted,
                'amount' => $priceFormatted,
                'sort_order' => 0,
            ]);

            OrderStatusHistory::query()->create([
                'order_id' => $order->id,
                'previous_status' => null,
                'new_status' => $initialStatus->value,
                'changed_by_user_id' => $actor->id,
                'remarks' => "Order created from Saved Design {$design->reference_number}.",
                'customer_visible' => true,
                'created_at' => $now,
            ]);

            if ($design->customer_id === null) {
                $design->update([
                    'customer_id' => $customer->id,
                    'status' => SavedDesignStatus::Ordered,
                    'updated_by' => $actor->id,
                ]);
            } else {
                $design->update([
                    'status' => SavedDesignStatus::Ordered,
                    'updated_by' => $actor->id,
                ]);
            }

            return $order->fresh(['items', 'statusHistories', 'customer', 'boatModel', 'savedDesign']);
        });

        $admins = User::query()->activeAdmins()->get();
        if ($admins->isNotEmpty()) {
            Notification::send($admins, new OrderCreatedNotification($order));
        }

        return $order;
    }

    /**
     * Update order price or advance payment and recompute exact remaining balance.
     *
     * @param  array<string, mixed>  $data
     */
    public function updatePayment(Order $order, array $data, User $actor): Order
    {
        return DB::transaction(function () use ($order, $data, $actor): Order {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            $priceCents = array_key_exists('price', $data) && $data['price'] !== null && $data['price'] !== ''
                ? Money::toCents((string) $data['price'])
                : Money::toCents((string) $locked->grand_total);
            $advanceCents = Money::toCents((string) ($data['advance_payment'] ?? $locked->advance_payment));

            if ($priceCents < 0 || $advanceCents < 0 || $advanceCents > $priceCents) {
                throw ValidationException::withMessages([
                    'advance_payment' => ['Advance payment must be between 0 and total order price.'],
                ]);
            }

            $remainingFormatted = Money::fromCents($priceCents - $advanceCents);
            $priceFormatted = Money::fromCents($priceCents);
            $advanceFormatted = Money::fromCents($advanceCents);

            $locked->update([
                'subtotal' => $priceFormatted,
                'grand_total' => $priceFormatted,
                'advance_payment' => $advanceFormatted,
                'remaining_balance' => $remainingFormatted,
            ]);

            OrderStatusHistory::query()->create([
                'order_id' => $locked->id,
                'previous_status' => $locked->status->value,
                'new_status' => $locked->status->value,
                'changed_by_user_id' => $actor->id,
                'remarks' => "Payment updated: Price {$locked->currency} {$priceFormatted}, Advance {$locked->currency} {$advanceFormatted}, Balance {$locked->currency} {$remainingFormatted}.",
                'customer_visible' => true,
                'created_at' => now(),
            ]);

            return $locked->fresh(['items', 'statusHistories.changedBy', 'notes.author']);
        });
    }

    /**
     * Update order status, milestone dates, and status history inside a lock.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateStatus(Order $order, array $data, User $actor): Order
    {
        $nextStatus = OrderStatus::from((string) $data['status']);

        [$updatedOrder, $previousLabel] = DB::transaction(function () use ($order, $nextStatus, $data, $actor): array {
            $locked = Order::query()->whereKey($order->id)->lockForUpdate()->firstOrFail();

            if (! $locked->status->canTransitionTo($nextStatus)) {
                throw ValidationException::withMessages([
                    'status' => ["Invalid status transition from \"{$locked->status->label()}\" to \"{$nextStatus->label()}\"."],
                ]);
            }

            $remarks = isset($data['remarks']) && trim((string) $data['remarks']) !== ''
                ? trim((string) $data['remarks'])
                : null;

            if ($nextStatus->requiresReason() && $remarks === null) {
                throw ValidationException::withMessages([
                    'remarks' => ['A cancellation reason is required when cancelling an order.'],
                ]);
            }

            $previousStatus = $locked->status;
            $now = now();

            $updates = [
                'status' => $nextStatus,
            ];

            foreach ([
                'estimated_production_start_date',
                'actual_production_start_date',
                'estimated_completion_date',
                'actual_completion_date',
                'delivery_date',
            ] as $dateCol) {
                if (array_key_exists($dateCol, $data)) {
                    $updates[$dateCol] = $data[$dateCol] ?: null;
                }
            }

            if ($nextStatus === OrderStatus::InProduction && empty($updates['actual_production_start_date']) && $locked->actual_production_start_date === null) {
                $updates['actual_production_start_date'] = $now->toDateString();
            }

            if ($nextStatus === OrderStatus::ReadyForDelivery && empty($updates['actual_completion_date']) && $locked->actual_completion_date === null) {
                $updates['actual_completion_date'] = $now->toDateString();
            }

            if ($nextStatus === OrderStatus::Delivered) {
                $updates['delivered_at'] = $now;
                if (empty($updates['delivery_date']) && $locked->delivery_date === null) {
                    $updates['delivery_date'] = $now->toDateString();
                }
            }

            if ($nextStatus === OrderStatus::Cancelled) {
                $updates['cancelled_at'] = $now;
                $updates['cancellation_reason'] = $remarks;
            }

            $locked->update($updates);

            OrderStatusHistory::query()->create([
                'order_id' => $locked->id,
                'previous_status' => $previousStatus->value,
                'new_status' => $nextStatus->value,
                'changed_by_user_id' => $actor->id,
                'remarks' => $remarks,
                'customer_visible' => (bool) ($data['customer_visible'] ?? true),
                'created_at' => $now,
            ]);

            return [$locked->fresh(['items', 'statusHistories.changedBy', 'notes.author']), $previousStatus->label()];
        });

        $admins = User::query()->activeAdmins()->get();
        if ($admins->isNotEmpty()) {
            Notification::send($admins, new OrderStatusUpdatedNotification($updatedOrder, $previousLabel, $nextStatus->label()));
        }

        $isCustomerVisible = (bool) ($data['customer_visible'] ?? true);
        if ($isCustomerVisible) {
            $updatedOrder->loadMissing(['user', 'customer.user']);
            $customerUser = $updatedOrder->user ?? $updatedOrder->customer?->user;
            if ($customerUser !== null && ! $customerUser->isAdmin() && $customerUser->is_active) {
                $remarksText = isset($data['remarks']) && trim((string) $data['remarks']) !== ''
                    ? trim((string) $data['remarks'])
                    : null;
                $customerUser->notify(new CustomerOrderNotification(
                    order: $updatedOrder,
                    event: 'status_updated',
                    previousStatusLabel: $previousLabel,
                    customerVisibleRemarks: $remarksText,
                ));
            }
        }

        return $updatedOrder;
    }

    public function addNote(Order $order, User $actor, string $content): OrderNote
    {
        $note = OrderNote::query()->create([
            'order_id' => $order->id,
            'user_id' => $actor->id,
            'content' => trim($content),
            'is_edited' => false,
        ]);

        return $note->load('author:id,name,email');
    }

    /**
     * Rotate and return a fresh customer order tracking link without exposing private notes.
     *
     * @return array{tracking_url: string, access_token: string}
     */
    public function generateTrackingLink(Order $order): array
    {
        $tokenData = GuestAccessTokenStore::generate();
        $order->update(['access_token_hash' => $tokenData['hash']]);

        return [
            'tracking_url' => Route::has('customer.orders.show')
                ? route('customer.orders.show', [
                    'reference' => $order->order_number,
                    'token' => $tokenData['plain'],
                ])
                : route('admin.orders.show', ['id' => $order->id]),
            'access_token' => $tokenData['plain'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function detailPayload(Order $order): array
    {
        $order->loadMissing([
            'quotation',
            'customizationRequest.assets',
            'savedDesign.previewImages',
            'customer',
            'boatModel.category',
            'boatModelAsset',
            'items',
            'statusHistories.changedBy:id,name',
            'notes.author:id,name,email',
        ]);

        $historical = HistoricalModelPayload::build(
            requestRecord: $order->customizationRequest,
            historicalAsset: $order->boatModelAsset,
            boatModel: $order->boatModel,
            modelVersion: $order->model_version,
            boatSnapshot: is_array($order->boat_snapshot) ? $order->boat_snapshot : [],
            useSignedCustomerUrls: false,
        );

        if ($historical['previewImages'] === [] && $order->savedDesign !== null) {
            $historical['previewImages'] = $order->savedDesign->previewImages->map(fn ($asset) => [
                'uuid' => $asset->uuid,
                'angle' => $asset->preview_angle ?? 'perspective',
                'mimeType' => $asset->mime_type,
                'url' => route('admin.saved-designs.asset-preview', ['id' => $order->savedDesign->id, 'uuid' => $asset->uuid], false),
                'downloadUrl' => route('admin.saved-designs.asset-preview', ['id' => $order->savedDesign->id, 'uuid' => $asset->uuid], false),
            ])->values()->all();
        }

        if ($historical['customLogo'] === null && ! empty($order->configuration['customLogo']['assetId'])) {
            $historical['customLogo'] = [
                'uuid' => (string) $order->configuration['customLogo']['assetId'],
                'mimeType' => (string) ($order->configuration['customLogo']['mimeType'] ?? 'image/png'),
                'url' => route('admin.logos.file', ['uuid' => (string) $order->configuration['customLogo']['assetId']], false),
            ];
        }

        $allowedTransitions = array_map(
            static fn (OrderStatus $status): array => [
                'status' => $status->value,
                'label' => $status->label(),
                'requiresReason' => $status->requiresReason(),
            ],
            $order->status->allowedTransitions(),
        );

        return [
            'id' => $order->id,
            'orderNumber' => $order->order_number,
            'status' => $order->status->value,
            'statusLabel' => $order->status->label(),
            'isTerminal' => $order->status->isTerminal(),
            'allowedTransitions' => $allowedTransitions,
            'quotationId' => $order->quotation_id,
            'quotationNumber' => $order->quotation?->quotation_number,
            'customizationRequestId' => $order->customization_request_id,
            'customizationRequestReference' => $order->customizationRequest?->reference_number,
            'boatCustomizationDraftId' => $order->boat_customization_draft_id,
            'designReference' => $order->design_reference,
            'previewImagePath' => $order->preview_image_path,
            'currency' => $order->currency,
            'orderDate' => $order->order_date?->toDateString(),
            'estimatedProductionStartDate' => $order->estimated_production_start_date?->toDateString(),
            'actualProductionStartDate' => $order->actual_production_start_date?->toDateString(),
            'estimatedCompletionDate' => $order->estimated_completion_date?->toDateString(),
            'actualCompletionDate' => $order->actual_completion_date?->toDateString(),
            'deliveryDate' => $order->delivery_date?->toDateString(),
            'confirmedAt' => $order->confirmed_at?->toIso8601String(),
            'cancelledAt' => $order->cancelled_at?->toIso8601String(),
            'deliveredAt' => $order->delivered_at?->toIso8601String(),
            'cancellationReason' => $order->cancellation_reason,
            'subtotal' => (string) $order->subtotal,
            'discountType' => $order->discount_type->value,
            'discountValue' => (string) $order->discount_value,
            'discountAmount' => (string) $order->discount_amount,
            'taxRate' => $order->tax_rate !== null ? (string) $order->tax_rate : null,
            'taxAmount' => (string) $order->tax_amount,
            'grandTotal' => (string) $order->grand_total,
            'advancePayment' => (string) ($order->advance_payment ?? '0.00'),
            'remainingBalance' => (string) ($order->remaining_balance ?? $order->grand_total),
            'termsAndConditions' => $order->terms_and_conditions,
            'customerNotes' => $order->customer_notes,
            'customerId' => $order->customer_id,
            'customerSnapshot' => $order->customer_snapshot,
            'boatSnapshot' => $order->boat_snapshot,
            'boatSpecifications' => $order->boatModel?->specifications,
            'configuration' => $order->configuration,
            'modelVersion' => $order->model_version,
            'schemaVersion' => $order->schema_version,
            ...$historical,
            'items' => $order->items->map(fn ($item) => [
                'id' => $item->id,
                'itemType' => $item->item_type,
                'description' => $item->description,
                'quantity' => (string) $item->quantity,
                'unitRate' => (string) $item->unit_rate,
                'amount' => (string) $item->amount,
            ])->values()->all(),
            'statusHistories' => $order->statusHistories->map(fn (OrderStatusHistory $hist) => [
                'id' => $hist->id,
                'previousStatus' => $hist->previous_status,
                'newStatus' => $hist->new_status,
                'changedBy' => $hist->changedBy?->name ?? 'Admin',
                'remarks' => $hist->remarks,
                'customerVisible' => $hist->customer_visible,
                'createdAt' => $hist->created_at?->toIso8601String(),
            ])->values()->all(),
            'notes' => $order->notes->map(fn (OrderNote $note) => [
                'id' => $note->id,
                'content' => $note->content,
                'isEdited' => $note->is_edited,
                'authorName' => $note->author?->name ?? 'Admin',
                'createdAt' => $note->created_at?->toIso8601String(),
            ])->values()->all(),
        ];
    }
}
