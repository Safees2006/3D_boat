<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminStickerRequest;
use App\Http\Requests\Admin\StoreAdminStickerRequest;
use App\Http\Requests\Admin\SyncAdminStickerCompatibilityRequest;
use App\Http\Requests\Admin\UpdateAdminStickerRequest;
use App\Http\Requests\Admin\UpdateAdminStickerStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminStickerResource;
use App\Models\Sticker;
use App\Services\Admin\AdminStickerService;
use Illuminate\Http\JsonResponse;

class AdminStickerController extends ApiController
{
    public function __construct(
        private AdminStickerService $stickerService,
    ) {}

    public function index(IndexAdminStickerRequest $request): JsonResponse
    {
        $this->authorize('viewAny', Sticker::class);

        $stickers = $this->stickerService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminStickerResource::collection($stickers),
            'Boat stickers retrieved.',
        );
    }

    public function store(StoreAdminStickerRequest $request): JsonResponse
    {
        $this->authorize('create', Sticker::class);

        $sticker = $this->stickerService->create(
            $request->validated(),
            $request->file('image'),
        );

        return $this->created(
            ['sticker' => new AdminStickerResource($sticker)],
            'Boat sticker created.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $sticker = Sticker::query()
            ->with('boatModels:id,name,model_number')
            ->withCount('boatModels')
            ->findOrFail($id);

        $this->authorize('view', $sticker);

        return $this->success(
            ['sticker' => new AdminStickerResource($sticker)],
            'Boat sticker retrieved.',
        );
    }

    public function update(UpdateAdminStickerRequest $request, int $id): JsonResponse
    {
        $sticker = Sticker::query()->findOrFail($id);
        $this->authorize('update', $sticker);

        $validated = $request->validated();
        $updated = $this->stickerService->update(
            $sticker,
            $validated,
            $request->file('image'),
            (bool) ($validated['remove_image'] ?? false),
        );

        return $this->success(
            ['sticker' => new AdminStickerResource($updated)],
            'Boat sticker updated.',
        );
    }

    public function updateStatus(UpdateAdminStickerStatusRequest $request, int $id): JsonResponse
    {
        $sticker = Sticker::query()->findOrFail($id);
        $this->authorize('update', $sticker);

        $updated = $this->stickerService->updateStatus($sticker, (bool) $request->validated('is_active'));

        return $this->success(
            ['sticker' => new AdminStickerResource($updated)],
            'Boat sticker status updated.',
        );
    }

    public function syncCompatibility(SyncAdminStickerCompatibilityRequest $request, int $id): JsonResponse
    {
        $sticker = Sticker::query()->findOrFail($id);
        $this->authorize('update', $sticker);

        $entries = array_map(fn ($e) => [
            'boat_model_id' => (int) $e['boat_model_id'],
            'boat_model_asset_id' => isset($e['boat_model_asset_id']) ? (int) $e['boat_model_asset_id'] : null,
        ], $request->validated('entries'));

        $updated = $this->stickerService->syncCompatibility($sticker, $entries);

        return $this->success(
            ['sticker' => new AdminStickerResource($updated)],
            'Boat sticker compatibility updated.',
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $sticker = Sticker::query()->findOrFail($id);
        $this->authorize('delete', $sticker);

        $this->stickerService->delete($sticker);

        return $this->success(null, 'Boat sticker deleted.');
    }
}
