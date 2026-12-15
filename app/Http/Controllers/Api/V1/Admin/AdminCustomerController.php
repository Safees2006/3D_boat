<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminCustomerRequest;
use App\Http\Requests\Admin\UpdateAdminCustomerRequest;
use App\Http\Resources\Api\V1\Admin\AdminCustomerResource;
use App\Http\Resources\Api\V1\Admin\AdminCustomizationRequestResource;
use App\Models\Customer;
use App\Services\Admin\AdminCustomerService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminCustomerController extends ApiController
{
    public function __construct(
        private AdminCustomerService $customerService,
    ) {}

    public function index(IndexAdminCustomerRequest $request): JsonResponse
    {
        $paginator = $this->customerService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminCustomerResource::collection($paginator),
            'Customers retrieved.',
        );
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $customer = Customer::query()
            ->withCount('customizationRequests')
            ->findOrFail($id);

        $this->authorize('view', $customer);

        return $this->success(
            new AdminCustomerResource($customer),
            'Customer retrieved.',
        );
    }

    public function update(UpdateAdminCustomerRequest $request, int $id): JsonResponse
    {
        $customer = Customer::query()->findOrFail($id);
        $this->authorize('update', $customer);

        $updated = $this->customerService->update($customer, $request->validated());

        return $this->success(
            new AdminCustomerResource($updated->loadCount('customizationRequests')),
            'Customer profile updated.',
        );
    }

    public function customizationRequests(Request $request, int $id): JsonResponse
    {
        $customer = Customer::query()->findOrFail($id);
        $this->authorize('view', $customer);

        $requests = $customer->customizationRequests()
            ->with(['customer', 'boatModel', 'assignedReviewer', 'previewImages'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            AdminCustomizationRequestResource::collection($requests),
            'Customer customization requests retrieved.',
        );
    }
}
