<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminBoatCategoryRequest;
use App\Http\Requests\Admin\StoreAdminBoatCategoryRequest;
use App\Http\Requests\Admin\UpdateAdminBoatCategoryRequest;
use App\Http\Requests\Admin\UpdateAdminBoatCategoryStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminBoatCategoryResource;
use App\Models\BoatCategory;
use App\Services\Admin\AdminBoatCategoryService;
use Illuminate\Http\JsonResponse;

class AdminBoatCategoryController extends ApiController
{
    public function __construct(
        private AdminBoatCategoryService $categoryService,
    ) {}

    public function index(IndexAdminBoatCategoryRequest $request): JsonResponse
    {
        $this->authorize('viewAny', BoatCategory::class);

        $categories = $this->categoryService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminBoatCategoryResource::collection($categories),
            'Boat categories retrieved.',
        );
    }

    public function store(StoreAdminBoatCategoryRequest $request): JsonResponse
    {
        $this->authorize('create', BoatCategory::class);

        $category = $this->categoryService->create(
            $request->validated(),
            $request->file('image'),
        )->loadCount('boatModels');

        return $this->created(
            ['category' => new AdminBoatCategoryResource($category)],
            'Boat category created.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $category = BoatCategory::query()
            ->withCount('boatModels')
            ->with('boatModels:id,boat_category_id,name,slug,model_number,is_active,is_published')
            ->findOrFail($id);

        $this->authorize('view', $category);

        return $this->success(
            ['category' => new AdminBoatCategoryResource($category)],
            'Boat category retrieved.',
        );
    }

    public function update(UpdateAdminBoatCategoryRequest $request, int $id): JsonResponse
    {
        $category = BoatCategory::query()->findOrFail($id);
        $this->authorize('update', $category);

        $validated = $request->validated();
        $updated = $this->categoryService->update(
            $category,
            $validated,
            $request->file('image'),
            (bool) ($validated['remove_image'] ?? false),
        );

        return $this->success(
            ['category' => new AdminBoatCategoryResource($updated)],
            'Boat category updated.',
        );
    }

    public function updateStatus(UpdateAdminBoatCategoryStatusRequest $request, int $id): JsonResponse
    {
        $category = BoatCategory::query()->findOrFail($id);
        $this->authorize('update', $category);

        $updated = $this->categoryService->updateStatus(
            $category,
            (bool) $request->validated('is_active'),
        );

        return $this->success(
            ['category' => new AdminBoatCategoryResource($updated)],
            'Boat category status updated.',
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $category = BoatCategory::query()->findOrFail($id);
        $this->authorize('delete', $category);

        $this->categoryService->delete($category);

        return $this->success(null, 'Boat category deleted.');
    }
}
