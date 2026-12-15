<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminBoatModelAssetRequest;
use App\Http\Requests\Admin\StoreAdminBoatModelAssetRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelAssetRequest;
use App\Http\Resources\Api\V1\Admin\AdminBoatModelAssetResource;
use App\Models\BoatModelAsset;
use App\Services\Admin\AdminBoatModelAssetService;
use Illuminate\Http\JsonResponse;

class AdminBoatModelAssetController extends ApiController
{
    public function __construct(
        private AdminBoatModelAssetService $assetService,
    ) {}

    public function index(IndexAdminBoatModelAssetRequest $request): JsonResponse
    {
        $this->authorize('viewAny', BoatModelAsset::class);

        $assets = $this->assetService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminBoatModelAssetResource::collection($assets),
            'Boat 3D model assets retrieved.',
        );
    }

    public function store(StoreAdminBoatModelAssetRequest $request): JsonResponse
    {
        $this->authorize('create', BoatModelAsset::class);

        $asset = $this->assetService->upload(
            $request->user(),
            $request->validated(),
            $request->file('glb_file'),
        );

        return $this->created(
            ['asset' => new AdminBoatModelAssetResource($asset)],
            'Boat 3D model asset uploaded and inspected.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $asset = BoatModelAsset::query()
            ->with(['boatModel', 'uploader'])
            ->withCount(['customizationRequests', 'customizationDrafts'])
            ->findOrFail($id);

        $this->authorize('view', $asset);

        $asset = $this->assetService->ensureInspected($asset);
        $asset->load(['boatModel', 'uploader'])->loadCount(['customizationRequests', 'customizationDrafts']);

        return $this->success(
            ['asset' => new AdminBoatModelAssetResource($asset)],
            'Boat 3D model asset retrieved.',
        );
    }

    public function update(UpdateAdminBoatModelAssetRequest $request, int $id): JsonResponse
    {
        $asset = BoatModelAsset::query()->findOrFail($id);
        $this->authorize('update', $asset);

        $updated = $this->assetService->updateSettings($asset, $request->validated());

        return $this->success(
            ['asset' => new AdminBoatModelAssetResource($updated)],
            'Boat 3D model asset updated.',
        );
    }

    public function activate(int $id): JsonResponse
    {
        $asset = BoatModelAsset::query()->findOrFail($id);
        $this->authorize('update', $asset);

        $activated = $this->assetService->activate($asset);

        return $this->success(
            ['asset' => new AdminBoatModelAssetResource($activated)],
            'Boat 3D model asset activated.',
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $asset = BoatModelAsset::query()->findOrFail($id);
        $this->authorize('delete', $asset);

        $this->assetService->delete($asset);

        return $this->success(null, 'Boat 3D model asset deleted.');
    }
}
