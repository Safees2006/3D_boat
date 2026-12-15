<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminDesignPatternRequest;
use App\Http\Requests\Admin\StoreAdminDesignPatternRequest;
use App\Http\Requests\Admin\SyncAdminDesignPatternCompatibilityRequest;
use App\Http\Requests\Admin\UpdateAdminDesignPatternRequest;
use App\Http\Requests\Admin\UpdateAdminDesignPatternStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminDesignPatternResource;
use App\Models\DesignPattern;
use App\Services\Admin\AdminDesignPatternService;
use Illuminate\Http\JsonResponse;

class AdminDesignPatternController extends ApiController
{
    public function __construct(
        private AdminDesignPatternService $patternService,
    ) {}

    public function index(IndexAdminDesignPatternRequest $request): JsonResponse
    {
        $this->authorize('viewAny', DesignPattern::class);

        $patterns = $this->patternService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminDesignPatternResource::collection($patterns),
            'Design patterns retrieved.',
        );
    }

    public function store(StoreAdminDesignPatternRequest $request): JsonResponse
    {
        $this->authorize('create', DesignPattern::class);

        $pattern = $this->patternService->create(
            $request->validated(),
            $request->file('preview_image'),
            $request->file('mask_image'),
        );

        return $this->created(
            ['design_pattern' => new AdminDesignPatternResource($pattern)],
            'Design pattern created.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $pattern = DesignPattern::query()
            ->with('boatModels:id,name,model_number')
            ->withCount('boatModels')
            ->findOrFail($id);

        $this->authorize('view', $pattern);

        return $this->success(
            ['design_pattern' => new AdminDesignPatternResource($pattern)],
            'Design pattern retrieved.',
        );
    }

    public function update(UpdateAdminDesignPatternRequest $request, int $id): JsonResponse
    {
        $pattern = DesignPattern::query()->findOrFail($id);
        $this->authorize('update', $pattern);

        $validated = $request->validated();
        $updated = $this->patternService->update(
            $pattern,
            $validated,
            $request->file('preview_image'),
            $request->file('mask_image'),
            (bool) ($validated['remove_preview'] ?? false),
            (bool) ($validated['remove_mask'] ?? false),
        );

        return $this->success(
            ['design_pattern' => new AdminDesignPatternResource($updated)],
            'Design pattern updated.',
        );
    }

    public function updateStatus(UpdateAdminDesignPatternStatusRequest $request, int $id): JsonResponse
    {
        $pattern = DesignPattern::query()->findOrFail($id);
        $this->authorize('update', $pattern);

        $updated = $this->patternService->updateStatus($pattern, (bool) $request->validated('is_active'));

        return $this->success(
            ['design_pattern' => new AdminDesignPatternResource($updated)],
            'Design pattern status updated.',
        );
    }

    public function syncCompatibility(SyncAdminDesignPatternCompatibilityRequest $request, int $id): JsonResponse
    {
        $pattern = DesignPattern::query()->findOrFail($id);
        $this->authorize('update', $pattern);

        $entries = array_map(fn ($e) => [
            'boat_model_id' => (int) $e['boat_model_id'],
            'boat_model_asset_id' => isset($e['boat_model_asset_id']) ? (int) $e['boat_model_asset_id'] : null,
        ], $request->validated('entries'));

        $updated = $this->patternService->syncCompatibility($pattern, $entries);

        return $this->success(
            ['design_pattern' => new AdminDesignPatternResource($updated)],
            'Design pattern boat compatibility updated.',
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $pattern = DesignPattern::query()->findOrFail($id);
        $this->authorize('delete', $pattern);

        $this->patternService->delete($pattern);

        return $this->success(null, 'Design pattern deleted.');
    }
}
