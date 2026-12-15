<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminBoatPartRequest;
use App\Http\Requests\Admin\StoreAdminBoatPartRequest;
use App\Http\Requests\Admin\UpdateAdminBoatPartRequest;
use App\Http\Requests\Admin\UpdateAdminBoatPartStatusRequest;
use App\Models\BoatModelAsset;
use App\Models\BoatPart;
use App\Services\Admin\AdminBoatModelAssetService;
use App\Services\Admin\AdminBoatPartService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class AdminBoatPartController extends Controller
{
    public function __construct(
        private AdminBoatPartService $partService,
        private AdminBoatModelAssetService $assetService,
    ) {}

    public function index(IndexAdminBoatPartRequest $request): Response
    {
        $this->authorize('viewAny', BoatPart::class);

        $validated = $request->validated();

        $assets = BoatModelAsset::query()
            ->with('boatModel:id,name,model_number')
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->get();

        $selectedAssetId = isset($validated['boat_model_asset_id'])
            ? (int) $validated['boat_model_asset_id']
            : ($assets->first()?->id ?? 0);

        $selectedAsset = $selectedAssetId > 0
            ? $assets->firstWhere('id', $selectedAssetId) ?? BoatModelAsset::query()->with('boatModel')->find($selectedAssetId)
            : null;

        if ($selectedAsset !== null) {
            $selectedAsset = $this->assetService->ensureInspected($selectedAsset);
            $selectedAsset->loadMissing('boatModel:id,name,model_number');
        }

        $filters = [
            ...$validated,
            'boat_model_asset_id' => $selectedAsset?->id,
        ];

        $perPage = min(max((int) ($validated['per_page'] ?? 25), 1), 100);
        $partsPaginator = $this->partService->paginate($filters, $perPage);

        $parts = $partsPaginator->through(fn (BoatPart $part) => [
            'id' => $part->id,
            'boatModelAssetId' => $part->boat_model_asset_id,
            'partKey' => $part->part_key,
            'displayName' => $part->display_name,
            'meshNames' => $part->mesh_names ?? [],
            'materialNames' => $part->material_names ?? [],
            'defaultColor' => $part->default_color,
            'allowCustomHex' => $part->allow_custom_hex,
            'isCustomizable' => $part->is_customizable,
            'sortOrder' => $part->sort_order,
            'isActive' => $part->is_active,
        ]);

        return Inertia::render('admin/customizable-parts/index', [
            'parts' => $parts,
            'assetOptions' => $assets->map(fn (BoatModelAsset $a) => [
                'id' => $a->id,
                'boatModelId' => $a->boat_model_id,
                'boatModelName' => $a->boatModel?->name ?? 'Boat Model',
                'boatModelNumber' => $a->boatModel?->model_number ?? '',
                'assetVersion' => $a->asset_version,
                'isActive' => $a->is_active,
            ])->values()->all(),
            'selectedAsset' => $selectedAsset ? [
                'id' => $selectedAsset->id,
                'boatModelName' => $selectedAsset->boatModel?->name ?? 'Boat Model',
                'boatModelNumber' => $selectedAsset->boatModel?->model_number ?? '',
                'assetVersion' => $selectedAsset->asset_version,
                'glbUrl' => PublicAssetUrl::web($selectedAsset->glb_path),
                'orientation' => $selectedAsset->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
                'scale' => $selectedAsset->scale ?? 1.0,
                'detectedMeshes' => $selectedAsset->inspection_metadata['meshes'] ?? [],
                'detectedMaterials' => $selectedAsset->inspection_metadata['materials'] ?? [],
            ] : null,
            'filters' => [
                'boat_model_asset_id' => $selectedAsset ? (string) $selectedAsset->id : '',
                'search' => (string) ($validated['search'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
            ],
        ]);
    }

    public function store(StoreAdminBoatPartRequest $request): RedirectResponse
    {
        $this->authorize('create', BoatPart::class);

        $part = $this->partService->create($request->validated());

        return back()->with('success', "Customizable part \"{$part->display_name}\" mapped.");
    }

    public function update(UpdateAdminBoatPartRequest $request, int $id): RedirectResponse
    {
        $part = BoatPart::query()->findOrFail($id);
        $this->authorize('update', $part);

        $updated = $this->partService->update($part, $request->validated());

        return back()->with('success', "Customizable part \"{$updated->display_name}\" updated.");
    }

    public function updateStatus(UpdateAdminBoatPartStatusRequest $request, int $id): RedirectResponse
    {
        $part = BoatPart::query()->findOrFail($id);
        $this->authorize('update', $part);

        $updated = $this->partService->updateStatus($part, (bool) $request->validated('is_active'));
        $label = $updated->is_active ? 'activated' : 'deactivated';

        return back()->with('success', "Part \"{$updated->display_name}\" {$label}.");
    }

    public function seedDefaults(Request $request): RedirectResponse
    {
        $this->authorize('create', BoatPart::class);

        $validated = $request->validate([
            'boat_model_asset_id' => ['required', 'integer', 'exists:boat_model_assets,id'],
        ]);

        $asset = BoatModelAsset::query()->findOrFail((int) $validated['boat_model_asset_id']);
        $count = $this->partService->seedDetectedGroups($asset);

        return back()->with('success', "{$count} customizable part mapping(s) auto-detected from GLB meshes.");
    }

    public function destroy(int $id): RedirectResponse
    {
        $part = BoatPart::query()->findOrFail($id);
        $this->authorize('delete', $part);

        $name = $part->display_name;
        $this->partService->delete($part);

        return back()->with('success', "Customizable part \"{$name}\" removed.");
    }
}
