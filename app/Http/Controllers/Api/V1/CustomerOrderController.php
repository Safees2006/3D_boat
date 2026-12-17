<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\OrderStatus;
use App\Http\Resources\Api\V1\CustomerOrderResource;
use App\Models\Order;
use App\Services\CustomerOrderService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;

class CustomerOrderController extends ApiController
{
    public function __construct(
        private CustomerOrderService $customerOrderService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user === null) {
            return $this->error('Authentication required.', 401);
        }

        $statusFilter = $request->query('status');
        if (is_string($statusFilter) && $statusFilter !== '' && OrderStatus::tryFrom($statusFilter) === null) {
            return $this->error('Invalid order status filter.', 422);
        }

        $orders = Order::query()
            ->with(['quotation:id,quotation_number'])
            ->where(function (Builder $query) use ($user) {
                $query->where('user_id', $user->id)
                    ->orWhereHas('customer', fn (Builder $cq) => $cq->where('user_id', $user->id));
            })
            ->when(is_string($statusFilter) && $statusFilter !== '', fn (Builder $q) => $q->where('status', $statusFilter))
            ->orderByDesc('order_date')
            ->orderByDesc('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            CustomerOrderResource::collection($orders),
            'Customer orders retrieved.',
        );
    }

    public function show(Request $request, string $reference): JsonResponse
    {
        $order = Order::query()
            ->with(['customer'])
            ->where('order_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $token = GuestAccessTokenStore::resolveOrderToken($request, $reference);
        if (! Gate::forUser($user)->allows('viewCustomer', [$order, $token])) {
            return $this->error('You are not authorized to view this order.', 403);
        }

        return $this->success(
            ['order' => $this->customerOrderService->customerPayload($order)],
            'Order retrieved.',
        );
    }

    public function history(Request $request, string $reference): JsonResponse
    {
        $order = Order::query()
            ->with(['customer'])
            ->where('order_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $token = GuestAccessTokenStore::resolveOrderToken($request, $reference);
        if (! Gate::forUser($user)->allows('viewCustomer', [$order, $token])) {
            return $this->error('You are not authorized to view this order history.', 403);
        }

        $payload = $this->customerOrderService->customerPayload($order);

        return $this->success([
            'order_number' => $payload['orderNumber'],
            'status' => $payload['status'],
            'status_label' => $payload['statusLabel'],
            'timeline' => $payload['timeline'],
        ], 'Order tracking history retrieved.');
    }
}
