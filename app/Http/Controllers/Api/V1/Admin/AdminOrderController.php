<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminOrderRequest;
use App\Http\Requests\Admin\StoreAdminOrderNoteRequest;
use App\Http\Requests\Admin\UpdateAdminOrderStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminOrderResource;
use App\Models\Order;
use App\Services\Admin\AdminOrderService;
use Illuminate\Http\JsonResponse;

class AdminOrderController extends ApiController
{
    public function __construct(
        private AdminOrderService $orderService,
    ) {}

    public function index(IndexAdminOrderRequest $request): JsonResponse
    {
        $this->authorize('viewAny', Order::class);

        $orders = $this->orderService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminOrderResource::collection($orders),
            'Orders retrieved.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('view', $order);

        return $this->success(
            ['order' => $this->orderService->detailPayload($order)],
            'Order retrieved.',
        );
    }

    public function updateStatus(UpdateAdminOrderStatusRequest $request, int $id): JsonResponse
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('updateStatus', $order);

        $updated = $this->orderService->updateStatus($order, $request->validated(), $request->user());

        return $this->success(
            ['order' => new AdminOrderResource($updated)],
            'Order status updated.',
        );
    }

    public function history(int $id): JsonResponse
    {
        $order = Order::query()
            ->with(['statusHistories.changedBy:id,name', 'notes.author:id,name,email'])
            ->findOrFail($id);
        $this->authorize('view', $order);

        $detail = $this->orderService->detailPayload($order);

        return $this->success([
            'status_histories' => $detail['statusHistories'],
            'notes' => $detail['notes'],
        ], 'Order history retrieved.');
    }

    public function storeNote(StoreAdminOrderNoteRequest $request, int $id): JsonResponse
    {
        $order = Order::query()->findOrFail($id);
        $this->authorize('addNote', $order);

        $note = $this->orderService->addNote($order, $request->user(), (string) $request->validated('content'));

        return $this->created([
            'note' => [
                'id' => $note->id,
                'content' => $note->content,
                'is_edited' => $note->is_edited,
                'author_name' => $note->author?->name ?? 'Admin',
                'created_at' => $note->created_at?->toIso8601String(),
            ],
        ], 'Order note added.');
    }
}
