<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminCustomerRequest;
use App\Http\Requests\Admin\StoreAdminCustomerRequest;
use App\Http\Requests\Admin\UpdateAdminCustomerRequest;
use App\Models\BoatCustomizationDraft;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\Order;
use App\Services\Admin\AdminCustomerService;
use App\Support\ApiResponse;
use App\Support\PublicAssetUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminCustomerController extends Controller
{
    public function __construct(
        private AdminCustomerService $customerService,
    ) {}

    public function index(IndexAdminCustomerRequest $request): Response
    {
        $this->authorize('viewAny', Customer::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);

        $customers = $this->customerService->paginate($validated, $perPage)->through(
            fn (Customer $customer) => [
                'id' => $customer->id,
                'fullName' => $customer->full_name,
                'phoneNumber' => $customer->phone_number,
                'email' => $customer->email,
                'address' => $customer->address,
                'notes' => $customer->notes,
                'hasAccount' => $customer->user_id !== null,
                'savedDesignsCount' => (int) ($customer->saved_designs_count ?? 0),
                'ordersCount' => (int) ($customer->orders_count ?? 0),
                'totalRequests' => (int) ($customer->customization_requests_count ?? 0),
                'approvedRequests' => (int) ($customer->approved_requests_count ?? 0),
                'pendingRequests' => (int) ($customer->pending_requests_count ?? 0),
                'createdAt' => $customer->created_at?->toIso8601String(),
            ],
        );

        return Inertia::render('admin/customers/index', [
            'customers' => $customers,
            'filters' => [
                'search' => $validated['search'] ?? '',
                'has_requests' => $validated['has_requests'] ?? '',
                'sort_by' => $validated['sort_by'] ?? 'created_at',
                'sort_dir' => $validated['sort_dir'] ?? 'desc',
            ],
        ]);
    }

    public function store(StoreAdminCustomerRequest $request): RedirectResponse|JsonResponse
    {
        $this->authorize('create', Customer::class);

        $customer = $this->customerService->create($request->validated());

        if ($request->expectsJson()) {
            return ApiResponse::created([
                'id' => $customer->id,
                'fullName' => $customer->full_name,
                'phoneNumber' => $customer->phone_number,
                'email' => $customer->email,
                'address' => $customer->address,
                'notes' => $customer->notes,
            ], 'Customer record created.');
        }

        return back()->with('success', "Customer \"{$customer->full_name}\" added.");
    }

    public function show(Request $request, int $id): Response
    {
        $customer = Customer::query()
            ->with(['user:id,name,email'])
            ->findOrFail($id);

        $this->authorize('view', $customer);

        $savedDesigns = $customer->drafts()
            ->with(['boatModel:id,name,model_number,slug,thumbnail_path', 'previewImages', 'orders:id,order_number,boat_customization_draft_id'])
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->get()
            ->map(function (BoatCustomizationDraft $design) {
                $preview = $design->previewImages->firstWhere('preview_angle', 'perspective')
                    ?? $design->previewImages->first();

                return [
                    'id' => $design->id,
                    'referenceNumber' => $design->reference_number ?? sprintf('DES-%06d', $design->id),
                    'title' => $design->title ?? ($design->boatModel?->name.' Design'),
                    'status' => $design->status->value,
                    'statusLabel' => $design->status->label(),
                    'boatModelName' => $design->boatModel?->name ?? 'Fishing Boat',
                    'boatModelNumber' => $design->boatModel?->model_number ?? '',
                    'boatName' => $design->configuration['boatName']['text'] ?? '',
                    'modelVersion' => $design->model_version,
                    'previewUrl' => $preview
                        ? route('admin.saved-designs.asset-preview', ['id' => $design->id, 'uuid' => $preview->uuid], false)
                        : PublicAssetUrl::web($design->boatModel?->thumbnail_path),
                    'ordersCount' => $design->orders->count(),
                    'updatedAt' => $design->updated_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        $orders = $customer->orders()
            ->with(['boatModel:id,name,model_number,thumbnail_path'])
            ->orderByDesc('order_date')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Order $order) => [
                'id' => $order->id,
                'orderNumber' => $order->order_number,
                'designReference' => $order->design_reference,
                'boatModelName' => $order->boat_snapshot['name'] ?? $order->boatModel?->name ?? 'Fishing Boat',
                'boatName' => $order->configuration['boatName']['text'] ?? '',
                'status' => $order->status->value,
                'statusLabel' => $order->status->label(),
                'currency' => $order->currency,
                'grandTotal' => (string) $order->grand_total,
                'advancePayment' => (string) ($order->advance_payment ?? '0.00'),
                'remainingBalance' => (string) ($order->remaining_balance ?? $order->grand_total),
                'orderDate' => $order->order_date?->toDateString(),
                'estimatedCompletionDate' => $order->estimated_completion_date?->toDateString(),
            ])
            ->values()
            ->all();

        $requests = $customer->customizationRequests()
            ->with(['boatModel', 'assignedReviewer:id,name', 'previewImages'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->get()
            ->map(function (CustomizationRequest $record) {
                $preview = $record->previewImages->firstWhere('preview_angle', 'perspective')
                    ?? $record->previewImages->first();

                return [
                    'id' => $record->id,
                    'referenceNumber' => $record->reference_number,
                    'status' => $record->status->value,
                    'statusLabel' => $record->status->label(),
                    'boatModelName' => $record->boat_snapshot['name'] ?? $record->boatModel?->name ?? 'Fishing Boat',
                    'boatModelNumber' => $record->boat_snapshot['model_number'] ?? $record->boatModel?->model_number ?? '',
                    'boatName' => $record->configuration['boatName']['text'] ?? '',
                    'designPattern' => $record->configuration['designPattern']['patternId'] ?? 'classic_stripe',
                    'hullMainColor' => $record->configuration['colors']['Hull_Main'] ?? '#126B9A',
                    'customerSnapshot' => $record->customer_snapshot,
                    'assignedReviewer' => $record->assignedReviewer?->name,
                    'previewUrl' => $preview
                        ? route('admin.customization-requests.asset-preview', [
                            'reference' => $record->reference_number,
                            'uuid' => $preview->uuid,
                        ], false)
                        : PublicAssetUrl::web($record->boatModel?->thumbnail_path),
                    'submittedAt' => $record->submitted_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        return Inertia::render('admin/customers/show', [
            'customer' => [
                'id' => $customer->id,
                'fullName' => $customer->full_name,
                'phoneNumber' => $customer->phone_number,
                'email' => $customer->email,
                'address' => $customer->address,
                'notes' => $customer->notes,
                'linkedAccountEmail' => $customer->user?->email,
                'createdAt' => $customer->created_at?->toIso8601String(),
                'updatedAt' => $customer->updated_at?->toIso8601String(),
            ],
            'savedDesigns' => $savedDesigns,
            'orders' => $orders,
            'requests' => $requests,
        ]);
    }

    public function update(UpdateAdminCustomerRequest $request, int $id): RedirectResponse
    {
        $customer = Customer::query()->findOrFail($id);
        $this->authorize('update', $customer);

        $this->customerService->update($customer, $request->validated());

        return back()->with('success', 'Customer record updated (historical snapshots remain immutable).');
    }

    public function destroy(int $id): RedirectResponse
    {
        $customer = Customer::query()->findOrFail($id);
        $this->authorize('delete', $customer);

        $this->customerService->delete($customer);

        return back()->with('success', 'Customer record removed.');
    }
}
