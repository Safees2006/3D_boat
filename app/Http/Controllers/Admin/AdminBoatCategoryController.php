<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminBoatCategoryRequest;
use App\Http\Requests\Admin\StoreAdminBoatCategoryRequest;
use App\Http\Requests\Admin\UpdateAdminBoatCategoryRequest;
use App\Http\Requests\Admin\UpdateAdminBoatCategoryStatusRequest;
use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Services\Admin\AdminBoatCategoryService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminBoatCategoryController extends Controller
{
    public function __construct(
        private AdminBoatCategoryService $categoryService,
    ) {}

    public function index(IndexAdminBoatCategoryRequest $request): Response
    {
        $this->authorize('viewAny', BoatCategory::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->categoryService->paginate($validated, $perPage);
        $paginator->load('boatModels:id,boat_category_id,name,slug,model_number,is_active,is_published');

        $categories = $paginator->through(fn (BoatCategory $category) => [
            'id' => $category->id,
            'name' => $category->name,
            'slug' => $category->slug,
            'description' => $category->description,
            'imageUrl' => PublicAssetUrl::web($category->image_path),
            'sortOrder' => $category->sort_order,
            'isActive' => $category->is_active,
            'boatModelsCount' => (int) ($category->boat_models_count ?? 0),
            'boatModels' => $category->boatModels->map(fn (BoatModel $boat) => [
                'id' => $boat->id,
                'name' => $boat->name,
                'slug' => $boat->slug,
                'modelNumber' => $boat->model_number,
                'isActive' => $boat->is_active,
                'isPublished' => $boat->is_published,
            ])->values()->all(),
            'createdAt' => $category->created_at?->toIso8601String(),
            'updatedAt' => $category->updated_at?->toIso8601String(),
        ]);

        return Inertia::render('admin/boat-categories/index', [
            'categories' => $categories,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
                'sort_by' => (string) ($validated['sort_by'] ?? 'sort_order'),
                'sort_dir' => (string) ($validated['sort_dir'] ?? 'asc'),
            ],
        ]);
    }

    public function store(StoreAdminBoatCategoryRequest $request): RedirectResponse
    {
        $this->authorize('create', BoatCategory::class);

        $category = $this->categoryService->create(
            $request->validated(),
            $request->file('image'),
        );

        return back()->with('success', "Boat category \"{$category->name}\" created.");
    }

    public function update(UpdateAdminBoatCategoryRequest $request, int $id): RedirectResponse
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

        return back()->with('success', "Boat category \"{$updated->name}\" updated.");
    }

    public function updateStatus(UpdateAdminBoatCategoryStatusRequest $request, int $id): RedirectResponse
    {
        $category = BoatCategory::query()->findOrFail($id);
        $this->authorize('update', $category);

        $updated = $this->categoryService->updateStatus(
            $category,
            (bool) $request->validated('is_active'),
        );

        $label = $updated->is_active ? 'activated' : 'deactivated';

        return back()->with('success', "Boat category \"{$updated->name}\" {$label}.");
    }

    public function destroy(int $id): RedirectResponse
    {
        $category = BoatCategory::query()->findOrFail($id);
        $this->authorize('delete', $category);

        $name = $category->name;
        $this->categoryService->delete($category);

        return back()->with('success', "Boat category \"{$name}\" deleted.");
    }
}
