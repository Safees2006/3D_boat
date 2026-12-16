<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminOrderRequest;
use App\Http\Requests\Admin\StoreAdminOrderNoteRequest;
use App\Http\Requests\Admin\UpdateAdminOrderStatusRequest;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Models\Order;
use App\Services\Admin\AdminOrderService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminOrderController extends Controller
{
    public function __construct(
        private AdminOrderService $orderService,
    ) {}

    public function index(IndexAdminOrderRequest $request): Response
    {
        $this->authorize('viewAny', Order::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->orderService->paginate($validated, $perPage);

        $orders = $paginator->through(function (Order $order) {
            $preview = $order->customizationRequest?->previewImages->firstWhere('preview_angle', 'perspective')
                ?? $order->customizationRequest?->previewImages->first();

            return [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'quotationNumber' => $order->quotation?->quotation_number,
                'customerName' => $order->customer_snapshot['full_name'] ?? $order->customer?->full_name ?? 'Customer',
                'customerPhone' => $order->customer_snapshot['phone_number'] ?? $order->customer?->phone_number,
                'boatModelName' => $order->boat_snapshot['name'] ?? $order->boatModel?->name ?? 'Fishing Boat',
                'boatName' => $order->configuration['boatName']['text'] ?? '',
                'orderDate' => $order->order_date?->toDateString(),
                'estimatedCompletionDate' => $order->estimated_completion_date?->toDateString(),
                'grandTotal' => (string) $order->grand_total,
                'currency' => $order->currency,
                'status' => $order->status->value,
                'statusLabel' => $order->status->label(),
                'thumbnailUrl' => $preview && $order->customizationRequest
                    ? route('admin.customization-requests.asset-preview', [
                        'reference' => $order->customizationRequest->reference_number,
                        'uuid' => $preview->uuid,
                    ], false)
                    : null,
            ];
        });

        $statuses = array_map(
            static fn (OrderStatus $s) => ['value' => $s->value, 'label' => $s->label()],
            OrderStatus::cases(),
        );

        $boatModels = BoatModel::query()->orderBy('name')->get(['id', 'name', 'model_number'])->map(fn ($b) => [
            'id' => $b->id,
            'name' => $b->name,
            'modelNumber' => $b->model_number,
        ])->values()->all();

        $customers = Customer::query()->orderBy('full_name')->limit(100)->get(['id', 'full_name', 'phone_number'])->map(fn ($c) => [
            'id' => $c->id,
            'fullName' => $c->full_name,
            'phoneNumber' => $c->phone_number,
        ])->values()->all();

        return Inertia::render('admin/orders/index', [
            'orders' => $orders,
            'statuses' => $statuses,
            'boatModels' => $boatModels,
            'customers' => $customers,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
                'customer_id' => (string) ($validated['customer_id'] ?? ''),
                'boat_model_id' => (string) ($validated['boat_model_id'] ?? ''),
                'date_from' => (string) ($validated['date_from'] ?? ''),
                'date_to' => (string) ($validated['date_to'] ?? ''),
                'sort_by' => (string) ($validated['sort_by'] ?? 'order_date'),
                'sort_dir' => (string) ($validated['sort_dir'] ?? 'desc'),
            ],
        ]);
    }

    public function show(int $id): Response
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('view', $order);

        return Inertia::render('admin/orders/show', [
            'order' => $this->orderService->detailPayload($order),
            'trackingUrl' => session('order_tracking_url'),
        ]);
    }

    public function updateStatus(UpdateAdminOrderStatusRequest $request, int $id): RedirectResponse
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('updateStatus', $order);

        $updated = $this->orderService->updateStatus($order, $request->validated(), $request->user());

        return back()->with('success', "Order status updated to {$updated->status->label()}.");
    }

    public function storeNote(StoreAdminOrderNoteRequest $request, int $id): RedirectResponse
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('addNote', $order);

        $this->orderService->addNote($order, $request->user(), (string) $request->validated('content'));

        return back()->with('success', 'Internal manufacturing note recorded.');
    }

    public function regenerateTrackingLink(int $id): RedirectResponse
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('view', $order);

        $result = $this->orderService->generateTrackingLink($order);

        return back()
            ->with('success', 'Customer order tracking link generated.')
            ->with('order_tracking_url', $result['tracking_url']);
    }
}
