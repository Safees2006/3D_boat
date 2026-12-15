<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminBoatModelAssetRequest;
use App\Http\Requests\Admin\StoreAdminBoatModelAssetRequest;
use App\Http\Requests\Admin\UpdateAdminBoatModelAssetRequest;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Services\Admin\AdminBoatModelAssetService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminBoatModelAssetController extends Controller
{
    public function __construct(
        private AdminBoatModelAssetService $assetService,
    ) {}

    public function index(IndexAdminBoatModelAssetRequest $request): Response
    {
        $this->authorize('viewAny', BoatModelAsset::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->assetService->paginate($validated, $perPage);

        $assets = $paginator->through(fn (BoatModelAsset $asset) => [
            'id' => $asset->id,
            'boatModelId' => $asset->boat_model_id,
            'boatModelName' => $asset->boatModel?->name ?? 'Unknown Boat',
            'boatModelNumber' => $asset->boatModel?->model_number ?? '',
            'assetVersion' => $asset->asset_version,
            'glbUrl' => PublicAssetUrl::web($asset->glb_path),
            'fileSize' => $asset->file_size,
            'orientation' => $asset->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
            'scale' => $asset->scale ?? 1.0,
            'meshCount' => (int) ($asset->inspection_metadata['mesh_count'] ?? 0),
            'materialCount' => (int) ($asset->inspection_metadata['material_count'] ?? 0),
            'hasUvMap' => (bool) ($asset->inspection_metadata['has_uv_map'] ?? false),
            'isActive' => $asset->is_active,
            'notes' => $asset->notes,
            'uploaderName' => $asset->uploader?->name ?? 'System Seeder',
            'customizationRequestsCount' => (int) ($asset->customization_requests_count ?? 0),
            'customizationDraftsCount' => (int) ($asset->customization_drafts_count ?? 0),
            'createdAt' => $asset->created_at?->toIso8601String(),
        ]);

        $boatModels = BoatModel::query()
            ->ordered()
            ->get(['id', 'name', 'model_number'])
            ->map(fn (BoatModel $boat) => [
                'id' => $boat->id,
                'name' => $boat->name,
                'modelNumber' => $boat->model_number,
            ])
            ->values()
            ->all();

        return Inertia::render('admin/3d-models/index', [
            'assets' => $assets,
            'boatModels' => $boatModels,
            'maxGlbSizeKb' => (int) config('boatcraft.max_glb_size_kb', 25600),
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'boat_model_id' => isset($validated['boat_model_id']) ? (string) $validated['boat_model_id'] : '',
                'status' => (string) ($validated['status'] ?? ''),
            ],
        ]);
    }

    public function show(int $id): Response
    {
        $asset = BoatModelAsset::query()
            ->with(['boatModel:id,name,slug,model_number,is_published', 'uploader:id,name,email'])
            ->withCount(['customizationRequests', 'customizationDrafts'])
            ->findOrFail($id);

        $this->authorize('view', $asset);

        $asset = $this->assetService->ensureInspected($asset);
        $asset->load(['boatModel:id,name,slug,model_number,is_published', 'uploader:id,name,email'])
            ->loadCount(['customizationRequests', 'customizationDrafts']);

        $versions = BoatModelAsset::query()
            ->where('boat_model_id', $asset->boat_model_id)
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->get(['id', 'asset_version', 'is_active', 'created_at'])
            ->map(fn (BoatModelAsset $v) => [
                'id' => $v->id,
                'assetVersion' => $v->asset_version,
                'isActive' => $v->is_active,
                'createdAt' => $v->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        return Inertia::render('admin/3d-models/show', [
            'asset' => [
                'id' => $asset->id,
                'boatModelId' => $asset->boat_model_id,
                'boatModel' => $asset->boatModel ? [
                    'id' => $asset->boatModel->id,
                    'name' => $asset->boatModel->name,
                    'slug' => $asset->boatModel->slug,
                    'modelNumber' => $asset->boatModel->model_number,
                    'isPublished' => $asset->boatModel->is_published,
                ] : null,
                'assetVersion' => $asset->asset_version,
                'glbUrl' => PublicAssetUrl::web($asset->glb_path),
                'fileSize' => $asset->file_size,
                'orientation' => $asset->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
                'scale' => $asset->scale ?? 1.0,
                'inspectionMetadata' => $asset->inspection_metadata,
                'isActive' => $asset->is_active,
                'notes' => $asset->notes,
                'uploaderName' => $asset->uploader?->name ?? 'System Seeder',
                'customizationRequestsCount' => (int) ($asset->customization_requests_count ?? 0),
                'customizationDraftsCount' => (int) ($asset->customization_drafts_count ?? 0),
                'createdAt' => $asset->created_at?->toIso8601String(),
                'updatedAt' => $asset->updated_at?->toIso8601String(),
            ],
            'versions' => $versions,
        ]);
    }

    public function store(StoreAdminBoatModelAssetRequest $request): RedirectResponse
    {
        $this->authorize('create', BoatModelAsset::class);

        $asset = $this->assetService->upload(
            $request->user(),
            $request->validated(),
            $request->file('glb_file'),
        );

        return redirect()
            ->route('admin.3d-models.show', ['id' => $asset->id])
            ->with('success', "3D GLB asset v{$asset->asset_version} uploaded and inspected.");
    }

    public function update(UpdateAdminBoatModelAssetRequest $request, int $id): RedirectResponse
    {
        $asset = BoatModelAsset::query()->findOrFail($id);
        $this->authorize('update', $asset);

        $updated = $this->assetService->updateSettings($asset, $request->validated());

        return back()->with('success', "3D asset v{$updated->asset_version} orientation & notes updated.");
    }

    public function activate(int $id): RedirectResponse
    {
        $asset = BoatModelAsset::query()->findOrFail($id);
        $this->authorize('update', $asset);

        $activated = $this->assetService->activate($asset);

        return back()->with('success', "3D asset v{$activated->asset_version} is now the active version for future customers.");
    }

    public function destroy(int $id): RedirectResponse
    {
        $asset = BoatModelAsset::query()->findOrFail($id);
        $this->authorize('delete', $asset);

        $version = $asset->asset_version;
        $this->assetService->delete($asset);

        return redirect()
            ->route('admin.3d-models.index')
            ->with('success', "3D asset v{$version} deleted.");
    }
}
