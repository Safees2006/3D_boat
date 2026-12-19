<?php

namespace App\Http\Controllers\Admin;

use App\Enums\OrderStatus;
use App\Enums\SavedDesignStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminOrderRequest;
use App\Http\Requests\Admin\StoreAdminOrderNoteRequest;
use App\Http\Requests\Admin\UpdateAdminOrderStatusRequest;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Models\Order;
use App\Services\Admin\AdminOrderService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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
            $designPreview = $order->savedDesign?->previewImages->firstWhere('preview_angle', 'perspective')
                ?? $order->savedDesign?->previewImages->first();

            $thumbnailUrl = null;
            if ($preview && $order->customizationRequest) {
                $thumbnailUrl = route('admin.customization-requests.asset-preview', [
                    'reference' => $order->customizationRequest->reference_number,
                    'uuid' => $preview->uuid,
                ], false);
            } elseif ($designPreview && $order->savedDesign) {
                $thumbnailUrl = route('admin.saved-designs.asset-preview', [
                    'id' => $order->savedDesign->id,
                    'uuid' => $designPreview->uuid,
                ], false);
            } elseif ($order->preview_image_path) {
                $thumbnailUrl = PublicAssetUrl::web($order->preview_image_path);
            }

            return [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'quotationNumber' => $order->quotation?->quotation_number,
                'designReference' => $order->design_reference,
                'customerName' => $order->customer_snapshot['full_name'] ?? $order->customer?->full_name ?? 'Customer',
                'customerPhone' => $order->customer_snapshot['phone_number'] ?? $order->customer?->phone_number,
                'boatModelName' => $order->boat_snapshot['name'] ?? $order->boatModel?->name ?? 'Fishing Boat',
                'boatName' => $order->configuration['boatName']['text'] ?? '',
                'orderDate' => $order->order_date?->toDateString(),
                'estimatedCompletionDate' => $order->estimated_completion_date?->toDateString(),
                'grandTotal' => (string) $order->grand_total,
                'advancePayment' => (string) ($order->advance_payment ?? '0.00'),
                'remainingBalance' => (string) ($order->remaining_balance ?? $order->grand_total),
                'currency' => $order->currency,
                'status' => $order->status->value,
                'statusLabel' => $order->status->label(),
                'thumbnailUrl' => $thumbnailUrl,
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

    public function create(Request $request): Response
    {
        $this->authorize('viewAny', Order::class);

        $designs = BoatCustomizationDraft::query()
            ->with(['customer:id,full_name,phone_number', 'boatModel:id,name,model_number,thumbnail_path', 'previewImages'])
            ->where('status', '!=', SavedDesignStatus::Archived->value)
            ->orderByDesc('updated_at')
            ->limit(150)
            ->get()
            ->map(function (BoatCustomizationDraft $design) {
                $preview = $design->previewImages->firstWhere('preview_angle', 'perspective')
                    ?? $design->previewImages->first();

                return [
                    'id' => $design->id,
                    'referenceNumber' => $design->reference_number ?? sprintf('DES-%06d', $design->id),
                    'title' => $design->title ?: ($design->boatModel?->name.' Design'),
                    'status' => $design->status->value,
                    'statusLabel' => $design->status->label(),
                    'customerId' => $design->customer_id,
                    'customerName' => $design->customer?->full_name,
                    'boatModelName' => $design->boatModel?->name ?? 'Fishing Boat',
                    'boatModelNumber' => $design->boatModel?->model_number ?? '',
                    'boatName' => $design->configuration['boatName']['text'] ?? '',
                    'modelVersion' => $design->model_version,
                    'previewUrl' => $preview
                        ? route('admin.saved-designs.asset-preview', ['id' => $design->id, 'uuid' => $preview->uuid], false)
                        : PublicAssetUrl::web($design->boatModel?->thumbnail_path),
                ];
            })
            ->values()
            ->all();

        $customers = Customer::query()
            ->orderBy('full_name')
            ->limit(200)
            ->get(['id', 'full_name', 'phone_number'])
            ->map(fn (Customer $c) => [
                'id' => $c->id,
                'fullName' => $c->full_name,
                'phoneNumber' => $c->phone_number,
            ])
            ->values()
            ->all();

        $preselectedDesignId = is_numeric($request->query('design')) ? (int) $request->query('design') : null;

        return Inertia::render('admin/orders/create', [
            'designs' => $designs,
            'customers' => $customers,
            'preselectedDesignId' => $preselectedDesignId,
            'defaultCurrency' => (string) config('boatcraft.default_currency', 'LKR'),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->authorize('viewAny', Order::class);

        $validated = $request->validate([
            'design_id' => ['required', 'integer', 'exists:boat_customization_drafts,id'],
            'customer_id' => ['required', 'integer', 'exists:customers,id'],
            'order_date' => ['required', 'date'],
            'estimated_completion_date' => ['nullable', 'date', 'after_or_equal:order_date'],
            'currency' => ['required', 'string', 'size:3'],
            'price' => ['required', 'numeric', 'min:0'],
            'advance_payment' => ['nullable', 'numeric', 'min:0', 'lte:price'],
            'customer_notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $design = BoatCustomizationDraft::query()->findOrFail((int) $validated['design_id']);
        $order = $this->orderService->createFromSavedDesign($design, $validated, $request->user());

        return redirect()
            ->route('admin.orders.show', ['id' => $order->id])
            ->with('success', "Order {$order->order_number} created from {$design->reference_number}.");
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

    public function updatePayment(Request $request, int $id): RedirectResponse
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('updateStatus', $order);

        $validated = $request->validate([
            'price' => ['required', 'numeric', 'min:0'],
            'advance_payment' => ['required', 'numeric', 'min:0', 'lte:price'],
        ]);

        $updated = $this->orderService->updatePayment($order, $validated, $request->user());

        return back()->with('success', "Order payment updated. Remaining balance: {$updated->currency} {$updated->remaining_balance}.");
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
