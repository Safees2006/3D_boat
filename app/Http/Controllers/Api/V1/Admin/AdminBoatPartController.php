<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminBoatPartRequest;
use App\Http\Requests\Admin\StoreAdminBoatPartRequest;
use App\Http\Requests\Admin\UpdateAdminBoatPartRequest;
use App\Http\Requests\Admin\UpdateAdminBoatPartStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminBoatPartResource;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Services\Admin\AdminBoatPartService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminBoatPartController extends ApiController
{
    public function __construct(
        private AdminBoatPartService $partService,
    ) {}

    public function index(IndexAdminBoatPartRequest $request): JsonResponse
    {
        $this->authorize('viewAny', BoatPart::class);

        $parts = $this->partService->paginate(
            $request->validated(),
            $this->resolvePerPage($request, 25),
        );

        return $this->paginated(
            AdminBoatPartResource::collection($parts),
            'Boat customizable parts retrieved.',
        );
    }

    public function store(StoreAdminBoatPartRequest $request): JsonResponse
    {
        $this->authorize('create', BoatPart::class);

        $part = $this->partService->create($request->validated());

        return $this->created(
            ['part' => new AdminBoatPartResource($part)],
            'Boat customizable part created.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $part = BoatPart::query()->with('asset.boatModel:id,name,model_number')->findOrFail($id);
        $this->authorize('view', $part);

        return $this->success(
            ['part' => new AdminBoatPartResource($part)],
            'Boat customizable part retrieved.',
        );
    }

    public function update(UpdateAdminBoatPartRequest $request, int $id): JsonResponse
    {
        $part = BoatPart::query()->findOrFail($id);
        $this->authorize('update', $part);

        $updated = $this->partService->update($part, $request->validated());

        return $this->success(
            ['part' => new AdminBoatPartResource($updated)],
            'Boat customizable part updated.',
        );
    }

    public function updateStatus(UpdateAdminBoatPartStatusRequest $request, int $id): JsonResponse
    {
        $part = BoatPart::query()->findOrFail($id);
        $this->authorize('update', $part);

        $updated = $this->partService->updateStatus($part, (bool) $request->validated('is_active'));

        return $this->success(
            ['part' => new AdminBoatPartResource($updated)],
            'Boat customizable part status updated.',
        );
    }

    public function seedDefaults(Request $request): JsonResponse
    {
        $this->authorize('create', BoatPart::class);

        $validated = $request->validate([
            'boat_model_asset_id' => ['required', 'integer', 'exists:boat_model_assets,id'],
        ]);

        $asset = BoatModelAsset::query()->findOrFail((int) $validated['boat_model_asset_id']);
        $count = $this->partService->seedDetectedGroups($asset);

        return $this->success(
            ['created_count' => $count],
            "{$count} customizable part mapping(s) created from detected GLB meshes.",
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $part = BoatPart::query()->findOrFail($id);
        $this->authorize('delete', $part);

        $this->partService->delete($part);

        return $this->success(null, 'Boat customizable part deleted.');
    }
}
