<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminCustomerRequest;
use App\Http\Requests\Admin\UpdateAdminCustomerRequest;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Services\Admin\AdminCustomerService;
use App\Support\PublicAssetUrl;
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
                'hasAccount' => $customer->user_id !== null,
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

    public function show(Request $request, int $id): Response
    {
        $customer = Customer::query()
            ->with(['user:id,name,email'])
            ->findOrFail($id);

        $this->authorize('view', $customer);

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
                'linkedAccountEmail' => $customer->user?->email,
                'createdAt' => $customer->created_at?->toIso8601String(),
                'updatedAt' => $customer->updated_at?->toIso8601String(),
            ],
            'requests' => $requests,
        ]);
    }

    public function update(UpdateAdminCustomerRequest $request, int $id): RedirectResponse
    {
        $customer = Customer::query()->findOrFail($id);
        $this->authorize('update', $customer);

        $this->customerService->update($customer, $request->validated());

        return back()->with('success', 'Customer contact profile updated (historical request snapshots remain unchanged).');
    }
}
