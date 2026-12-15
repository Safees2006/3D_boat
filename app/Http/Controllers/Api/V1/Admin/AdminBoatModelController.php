<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminBoatModelRequest;
use App\Http\Requests\Admin\ReorderAdminBoatModelImagesRequest;
use App\Http\Requests\Admin\StoreAdminBoatModelImagesRequest;
use App\Http\Requests\Admin\StoreAdminBoatModelRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelPublishRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminBoatModelResource;
use App\Models\BoatModel;
use App\Models\BoatModelImage;
use App\Services\Admin\AdminBoatModelService;
use App\Services\Admin\BoatPublishingValidator;
use Illuminate\Http\JsonResponse;

class AdminBoatModelController extends ApiController
{
    public function __construct(
        private AdminBoatModelService $boatModelService,
        private BoatPublishingValidator $publishingValidator,
    ) {}

    public function index(IndexAdminBoatModelRequest $request): JsonResponse
    {
        $this->authorize('viewAny', BoatModel::class);

        $boats = $this->boatModelService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminBoatModelResource::collection($boats),
            'Boat models retrieved.',
        );
    }

    public function store(StoreAdminBoatModelRequest $request): JsonResponse
    {
        $this->authorize('create', BoatModel::class);

        $boat = $this->boatModelService->create(
            $request->validated(),
            $request->file('thumbnail'),
            $request->file('images', []),
        );

        return $this->created(
            ['boat_model' => new AdminBoatModelResource($boat)],
            'Boat model created.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $boat = BoatModel::query()
            ->with(['category', 'images', 'activeAsset'])
            ->withCount(['assets', 'images', 'customizationRequests'])
            ->findOrFail($id);

        $this->authorize('view', $boat);

        return $this->success(
            ['boat_model' => new AdminBoatModelResource($boat)],
            'Boat model retrieved.',
        );
    }

    public function update(UpdateAdminBoatModelRequest $request, int $id): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $validated = $request->validated();
        $updated = $this->boatModelService->update(
            $boat,
            $validated,
            $request->file('thumbnail'),
            (bool) ($validated['remove_thumbnail'] ?? false),
        );

        return $this->success(
            ['boat_model' => new AdminBoatModelResource($updated)],
            'Boat model updated.',
        );
    }

    public function updateStatus(UpdateAdminBoatModelStatusRequest $request, int $id): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $updated = $this->boatModelService->updateStatus(
            $boat,
            (bool) $request->validated('is_active'),
        );

        return $this->success(
            ['boat_model' => new AdminBoatModelResource($updated)],
            'Boat model status updated.',
        );
    }

    public function updatePublish(UpdateAdminBoatModelPublishRequest $request, int $id): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $updated = $this->boatModelService->updatePublish(
            $boat,
            (bool) $request->validated('is_published'),
        );

        return $this->success(
            ['boat_model' => new AdminBoatModelResource($updated)],
            'Boat model publish status updated.',
        );
    }

    public function publishCheck(int $id): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('view', $boat);

        return $this->success(
            ['checklist' => $this->publishingValidator->checklist($boat)],
            'Boat model publishing readiness evaluated.',
        );
    }

    public function storeImages(StoreAdminBoatModelImagesRequest $request, int $id): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $this->boatModelService->addImages(
            $boat,
            $request->file('images', []),
            $request->validated('alt_text'),
        );

        $boat->load(['category', 'images', 'activeAsset'])->loadCount(['assets', 'images', 'customizationRequests']);

        return $this->created(
            ['boat_model' => new AdminBoatModelResource($boat)],
            'Boat model images uploaded.',
        );
    }

    public function reorderImages(ReorderAdminBoatModelImagesRequest $request, int $id): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $validated = $request->validated();
        $updated = $this->boatModelService->reorderImages(
            $boat,
            array_map('intval', $validated['image_ids']),
            isset($validated['primary_image_id']) ? (int) $validated['primary_image_id'] : null,
        );

        $updated->load(['category', 'activeAsset'])->loadCount(['assets', 'images', 'customizationRequests']);

        return $this->success(
            ['boat_model' => new AdminBoatModelResource($updated)],
            'Boat model images reordered.',
        );
    }

    public function destroyImage(int $id, int $imageId): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $image = BoatModelImage::query()->findOrFail($imageId);
        $this->boatModelService->deleteImage($boat, $image);

        return $this->success(null, 'Boat model image removed.');
    }

    public function destroy(int $id): JsonResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('delete', $boat);

        $this->boatModelService->delete($boat);

        return $this->success(null, 'Boat model deleted.');
    }
}
