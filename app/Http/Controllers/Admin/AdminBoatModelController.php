<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminBoatModelRequest;
use App\Http\Requests\Admin\ReorderAdminBoatModelImagesRequest;
use App\Http\Requests\Admin\StoreAdminBoatModelImagesRequest;
use App\Http\Requests\Admin\StoreAdminBoatModelRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelPublishRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelStatusRequest;
use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelImage;
use App\Services\Admin\AdminBoatModelService;
use App\Services\Admin\BoatPublishingValidator;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminBoatModelController extends Controller
{
    public function __construct(
        private AdminBoatModelService $boatModelService,
        private BoatPublishingValidator $publishingValidator,
    ) {}

    public function index(IndexAdminBoatModelRequest $request): Response
    {
        $this->authorize('viewAny', BoatModel::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->boatModelService->paginate($validated, $perPage);

        $boatModels = $paginator->through(fn (BoatModel $boat) => [
            'id' => $boat->id,
            'boatCategoryId' => $boat->boat_category_id,
            'categoryName' => $boat->category?->name ?? 'Uncategorized',
            'categoryActive' => (bool) ($boat->category?->is_active ?? false),
            'name' => $boat->name,
            'slug' => $boat->slug,
            'modelNumber' => $boat->model_number,
            'description' => $boat->description,
            'length' => $boat->length,
            'width' => $boat->width,
            'height' => $boat->height,
            'measurementUnit' => $boat->measurement_unit,
            'material' => $boat->material,
            'capacity' => $boat->capacity,
            'engineCompatibility' => $boat->engine_compatibility,
            'specifications' => $boat->specifications,
            'thumbnailUrl' => PublicAssetUrl::web($boat->thumbnail_path),
            'activeAssetVersion' => $boat->activeAsset?->asset_version,
            'assetsCount' => (int) ($boat->assets_count ?? 0),
            'imagesCount' => (int) ($boat->images_count ?? 0),
            'customizationRequestsCount' => (int) ($boat->customization_requests_count ?? 0),
            'isActive' => $boat->is_active,
            'isPublished' => $boat->is_published,
            'isFeatured' => $boat->is_featured,
            'sortOrder' => $boat->sort_order,
            'createdAt' => $boat->created_at?->toIso8601String(),
        ]);

        $categories = BoatCategory::query()
            ->ordered()
            ->get(['id', 'name', 'is_active'])
            ->map(fn (BoatCategory $cat) => [
                'id' => $cat->id,
                'name' => $cat->name,
                'isActive' => $cat->is_active,
            ])
            ->values()
            ->all();

        return Inertia::render('admin/boat-models/index', [
            'boatModels' => $boatModels,
            'categories' => $categories,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'boat_category_id' => isset($validated['boat_category_id']) ? (string) $validated['boat_category_id'] : '',
                'status' => (string) ($validated['status'] ?? ''),
                'sort_by' => (string) ($validated['sort_by'] ?? 'sort_order'),
                'sort_dir' => (string) ($validated['sort_dir'] ?? 'asc'),
            ],
        ]);
    }

    public function show(int $id): Response
    {
        $boat = BoatModel::query()
            ->with(['category:id,name,slug,is_active', 'images', 'activeAsset', 'assets'])
            ->withCount(['assets', 'images', 'customizationRequests', 'customizationDrafts'])
            ->findOrFail($id);

        $this->authorize('view', $boat);

        $categories = BoatCategory::query()
            ->ordered()
            ->get(['id', 'name', 'is_active'])
            ->map(fn (BoatCategory $cat) => [
                'id' => $cat->id,
                'name' => $cat->name,
                'isActive' => $cat->is_active,
            ])
            ->values()
            ->all();

        return Inertia::render('admin/boat-models/show', [
            'boat' => [
                'id' => $boat->id,
                'boatCategoryId' => $boat->boat_category_id,
                'category' => $boat->category ? [
                    'id' => $boat->category->id,
                    'name' => $boat->category->name,
                    'slug' => $boat->category->slug,
                    'isActive' => $boat->category->is_active,
                ] : null,
                'name' => $boat->name,
                'slug' => $boat->slug,
                'modelNumber' => $boat->model_number,
                'description' => $boat->description,
                'length' => $boat->length,
                'width' => $boat->width,
                'height' => $boat->height,
                'measurementUnit' => $boat->measurement_unit,
                'material' => $boat->material,
                'capacity' => $boat->capacity,
                'engineCompatibility' => $boat->engine_compatibility,
                'specifications' => $boat->specifications,
                'thumbnailUrl' => PublicAssetUrl::web($boat->thumbnail_path),
                'isActive' => $boat->is_active,
                'isPublished' => $boat->is_published,
                'isFeatured' => $boat->is_featured,
                'sortOrder' => $boat->sort_order,
                'customizationRequestsCount' => (int) ($boat->customization_requests_count ?? 0),
                'customizationDraftsCount' => (int) ($boat->customization_drafts_count ?? 0),
                'activeAsset' => $boat->activeAsset ? [
                    'id' => $boat->activeAsset->id,
                    'assetVersion' => $boat->activeAsset->asset_version,
                    'glbUrl' => PublicAssetUrl::web($boat->activeAsset->glb_path),
                    'notes' => $boat->activeAsset->notes,
                ] : null,
                'assetsCount' => (int) ($boat->assets_count ?? 0),
                'images' => $boat->images->map(fn (BoatModelImage $img) => [
                    'id' => $img->id,
                    'imageUrl' => PublicAssetUrl::web($img->image_path),
                    'altText' => $img->alt_text,
                    'isPrimary' => $img->is_primary,
                    'sortOrder' => $img->sort_order,
                ])->values()->all(),
                'createdAt' => $boat->created_at?->toIso8601String(),
                'updatedAt' => $boat->updated_at?->toIso8601String(),
            ],
            'categories' => $categories,
            'publishChecklist' => $this->publishingValidator->checklist($boat),
        ]);
    }

    public function store(StoreAdminBoatModelRequest $request): RedirectResponse
    {
        $this->authorize('create', BoatModel::class);

        $boat = $this->boatModelService->create(
            $request->validated(),
            $request->file('thumbnail'),
            $request->file('images', []),
        );

        return back()->with('success', "Boat model \"{$boat->name}\" ({$boat->model_number}) created.");
    }

    public function update(UpdateAdminBoatModelRequest $request, int $id): RedirectResponse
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

        return back()->with('success', "Boat model \"{$updated->name}\" updated.");
    }

    public function updateStatus(UpdateAdminBoatModelStatusRequest $request, int $id): RedirectResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $updated = $this->boatModelService->updateStatus(
            $boat,
            (bool) $request->validated('is_active'),
        );

        $label = $updated->is_active ? 'activated' : 'deactivated';

        return back()->with('success', "Boat model \"{$updated->name}\" {$label}.");
    }

    public function updatePublish(UpdateAdminBoatModelPublishRequest $request, int $id): RedirectResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $updated = $this->boatModelService->updatePublish(
            $boat,
            (bool) $request->validated('is_published'),
        );

        $label = $updated->is_published ? 'published to catalogue' : 'unpublished (draft)';

        return back()->with('success', "Boat model \"{$updated->name}\" {$label}.");
    }

    public function storeImages(StoreAdminBoatModelImagesRequest $request, int $id): RedirectResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $created = $this->boatModelService->addImages(
            $boat,
            $request->file('images', []),
            $request->validated('alt_text'),
        );

        $count = count($created);

        return back()->with('success', "{$count} boat image(s) added.");
    }

    public function reorderImages(ReorderAdminBoatModelImagesRequest $request, int $id): RedirectResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $validated = $request->validated();
        $this->boatModelService->reorderImages(
            $boat,
            array_map('intval', $validated['image_ids']),
            isset($validated['primary_image_id']) ? (int) $validated['primary_image_id'] : null,
        );

        return back()->with('success', 'Boat image order updated.');
    }

    public function destroyImage(int $id, int $imageId): RedirectResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('update', $boat);

        $image = BoatModelImage::query()->findOrFail($imageId);
        $this->boatModelService->deleteImage($boat, $image);

        return back()->with('success', 'Boat image removed.');
    }

    public function destroy(int $id): RedirectResponse
    {
        $boat = BoatModel::query()->findOrFail($id);
        $this->authorize('delete', $boat);

        $name = $boat->name;
        $this->boatModelService->delete($boat);

        return redirect()
            ->route('admin.boat-models.index')
            ->with('success', "Boat model \"{$name}\" permanently deleted.");
    }
}
