<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminStickerRequest;
use App\Http\Requests\Admin\StoreAdminStickerRequest;
use App\Http\Requests\Admin\SyncAdminStickerCompatibilityRequest;
use App\Http\Requests\Admin\UpdateAdminStickerRequest;
use App\Http\Requests\Admin\UpdateAdminStickerStatusRequest;
use App\Models\BoatModel;
use App\Models\Sticker;
use App\Services\Admin\AdminStickerService;
use App\Services\BoatConfiguratorOptionsService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminStickerController extends Controller
{
    public function __construct(
        private AdminStickerService $stickerService,
        private BoatConfiguratorOptionsService $optionsService,
    ) {}

    public function index(IndexAdminStickerRequest $request): Response
    {
        $this->authorize('viewAny', Sticker::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->stickerService->paginate($validated, $perPage);

        $stickers = $paginator->through(fn (Sticker $sticker) => [
            'id' => $sticker->id,
            'name' => $sticker->name,
            'code' => $sticker->code,
            'category' => $sticker->category,
            'imageUrl' => PublicAssetUrl::web($sticker->image_path),
            'defaultScale' => $sticker->default_scale,
            'defaultRotation' => $sticker->default_rotation,
            'supportsColorCustomization' => $sticker->supports_color_customization,
            'sortOrder' => $sticker->sort_order,
            'isActive' => $sticker->is_active,
            'boatModelsCount' => (int) ($sticker->boat_models_count ?? 0),
            'compatibleBoatIds' => $sticker->boatModels->pluck('id')->map(fn ($id) => (int) $id)->values()->all(),
        ]);

        $boatModels = BoatModel::query()
            ->with('activeAsset.parts.colors')
            ->ordered()
            ->get()
            ->map(function (BoatModel $boat) {
                $asset = $boat->activeAsset;

                return [
                    'id' => $boat->id,
                    'name' => $boat->name,
                    'modelNumber' => $boat->model_number,
                    'glbUrl' => PublicAssetUrl::web($asset?->glb_path),
                    'assetScale' => $asset?->scale ?? 1.0,
                    'assetOrientation' => $asset?->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
                    'parts' => $asset ? $this->optionsService->resolveParts($asset) : [],
                ];
            })
            ->values()
            ->all();

        return Inertia::render('admin/stickers/index', [
            'stickers' => $stickers,
            'categories' => AdminStickerService::BUILT_IN_CATEGORIES,
            'boatModels' => $boatModels,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'category' => (string) ($validated['category'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
                'boat_model_id' => isset($validated['boat_model_id']) ? (string) $validated['boat_model_id'] : '',
            ],
        ]);
    }

    public function store(StoreAdminStickerRequest $request): RedirectResponse
    {
        $this->authorize('create', Sticker::class);

        $sticker = $this->stickerService->create(
            $request->validated(),
            $request->file('image'),
        );

        return back()->with('success', "Sticker \"{$sticker->name}\" uploaded.");
    }

    public function update(UpdateAdminStickerRequest $request, int $id): RedirectResponse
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

        return back()->with('success', "Sticker \"{$updated->name}\" updated.");
    }

    public function updateStatus(UpdateAdminStickerStatusRequest $request, int $id): RedirectResponse
    {
        $sticker = Sticker::query()->findOrFail($id);
        $this->authorize('update', $sticker);

        $updated = $this->stickerService->updateStatus($sticker, (bool) $request->validated('is_active'));
        $label = $updated->is_active ? 'activated' : 'deactivated';

        return back()->with('success', "Sticker \"{$updated->name}\" {$label}.");
    }

    public function syncCompatibility(SyncAdminStickerCompatibilityRequest $request, int $id): RedirectResponse
    {
        $sticker = Sticker::query()->findOrFail($id);
        $this->authorize('update', $sticker);

        $entries = array_map(fn ($e) => [
            'boat_model_id' => (int) $e['boat_model_id'],
            'boat_model_asset_id' => isset($e['boat_model_asset_id']) ? (int) $e['boat_model_asset_id'] : null,
        ], $request->validated('entries'));

        $this->stickerService->syncCompatibility($sticker, $entries);

        return back()->with('success', "Boat compatibility updated for sticker \"{$sticker->name}\".");
    }

    public function seedDefaults(): RedirectResponse
    {
        $this->authorize('create', Sticker::class);

        $count = $this->stickerService->seedBuiltInStickers();

        return back()->with('success', "{$count} built-in marine sticker(s) imported.");
    }

    public function destroy(int $id): RedirectResponse
    {
        $sticker = Sticker::query()->findOrFail($id);
        $this->authorize('delete', $sticker);

        $name = $sticker->name;
        $this->stickerService->delete($sticker);

        return back()->with('success', "Sticker \"{$name}\" deleted.");
    }
}
