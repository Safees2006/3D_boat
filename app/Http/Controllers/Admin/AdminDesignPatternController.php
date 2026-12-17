<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminDesignPatternRequest;
use App\Http\Requests\Admin\StoreAdminDesignPatternRequest;
use App\Http\Requests\Admin\SyncAdminDesignPatternCompatibilityRequest;
use App\Http\Requests\Admin\UpdateAdminDesignPatternRequest;
use App\Http\Requests\Admin\UpdateAdminDesignPatternStatusRequest;
use App\Models\BoatModel;
use App\Models\DesignPattern;
use App\Services\Admin\AdminDesignPatternService;
use App\Services\BoatConfiguratorOptionsService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminDesignPatternController extends Controller
{
    public function __construct(
        private AdminDesignPatternService $patternService,
        private BoatConfiguratorOptionsService $optionsService,
    ) {}

    public function index(IndexAdminDesignPatternRequest $request): Response
    {
        $this->authorize('viewAny', DesignPattern::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->patternService->paginate($validated, $perPage);

        $patterns = $paginator->through(fn (DesignPattern $pattern) => [
            'id' => $pattern->id,
            'name' => $pattern->name,
            'code' => $pattern->code,
            'description' => $pattern->description,
            'previewImageUrl' => PublicAssetUrl::web($pattern->preview_image_path),
            'rendererType' => $pattern->renderer_type,
            'maskImageUrl' => PublicAssetUrl::web($pattern->mask_image_path),
            'primaryDefaultColor' => $pattern->primary_default_color,
            'secondaryDefaultColor' => $pattern->secondary_default_color,
            'accentDefaultColor' => $pattern->accent_default_color,
            'customizableChannels' => $pattern->customizable_channels ?? ['primary' => true, 'secondary' => true, 'accent' => true],
            'sortOrder' => $pattern->sort_order,
            'isActive' => $pattern->is_active,
            'boatModelsCount' => (int) ($pattern->boat_models_count ?? 0),
            'compatibleBoatIds' => $pattern->boatModels->pluck('id')->map(fn ($id) => (int) $id)->values()->all(),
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
                    'activeAssetId' => $asset?->id,
                    'glbUrl' => PublicAssetUrl::web($asset?->glb_path),
                    'hasUvMap' => (bool) ($asset?->inspection_metadata['has_uv_map'] ?? false),
                    'assetScale' => $asset?->scale ?? 1.0,
                    'assetOrientation' => $asset?->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
                    'parts' => $asset ? $this->optionsService->resolveParts($asset) : [],
                ];
            })
            ->values()
            ->all();

        return Inertia::render('admin/design-patterns/index', [
            'patterns' => $patterns,
            'boatModels' => $boatModels,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
                'renderer_type' => (string) ($validated['renderer_type'] ?? ''),
                'boat_model_id' => isset($validated['boat_model_id']) ? (string) $validated['boat_model_id'] : '',
            ],
        ]);
    }

    public function store(StoreAdminDesignPatternRequest $request): RedirectResponse
    {
        $this->authorize('create', DesignPattern::class);

        $pattern = $this->patternService->create(
            $request->validated(),
            $request->file('preview_image'),
            $request->file('mask_image'),
        );

        return back()->with('success', "Design pattern \"{$pattern->name}\" created.");
    }

    public function update(UpdateAdminDesignPatternRequest $request, int $id): RedirectResponse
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

        return back()->with('success', "Design pattern \"{$updated->name}\" updated.");
    }

    public function updateStatus(UpdateAdminDesignPatternStatusRequest $request, int $id): RedirectResponse
    {
        $pattern = DesignPattern::query()->findOrFail($id);
        $this->authorize('update', $pattern);

        $updated = $this->patternService->updateStatus($pattern, (bool) $request->validated('is_active'));
        $label = $updated->is_active ? 'activated' : 'deactivated';

        return back()->with('success', "Design pattern \"{$updated->name}\" {$label}.");
    }

    public function syncCompatibility(SyncAdminDesignPatternCompatibilityRequest $request, int $id): RedirectResponse
    {
        $pattern = DesignPattern::query()->findOrFail($id);
        $this->authorize('update', $pattern);

        $entries = array_map(fn ($e) => [
            'boat_model_id' => (int) $e['boat_model_id'],
            'boat_model_asset_id' => isset($e['boat_model_asset_id']) ? (int) $e['boat_model_asset_id'] : null,
        ], $request->validated('entries'));

        $this->patternService->syncCompatibility($pattern, $entries);

        return back()->with('success', "Boat model compatibility saved for \"{$pattern->name}\".");
    }

    public function seedTemplates(): RedirectResponse
    {
        $this->authorize('create', DesignPattern::class);

        $count = $this->patternService->seedInitialTemplates();

        return back()->with('success', "{$count} built-in Sri Lankan boat pattern template(s) imported.");
    }

    public function destroy(int $id): RedirectResponse
    {
        $pattern = DesignPattern::query()->findOrFail($id);
        $this->authorize('delete', $pattern);

        $name = $pattern->name;
        $this->patternService->delete($pattern);

        return back()->with('success', "Design pattern \"{$name}\" deleted.");
    }
}
