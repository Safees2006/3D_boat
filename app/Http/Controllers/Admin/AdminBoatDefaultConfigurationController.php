<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\StoreAdminBoatDefaultConfigurationRequest;
use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModelAsset;
use App\Services\Admin\AdminBoatDefaultConfigurationService;
use App\Services\BoatConfiguratorOptionsService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminBoatDefaultConfigurationController extends Controller
{
    public function __construct(
        private AdminBoatDefaultConfigurationService $defaultConfigService,
        private BoatConfiguratorOptionsService $optionsService,
    ) {}

    public function show(?int $assetId = null): Response
    {
        $this->authorize('viewAny', BoatDefaultConfiguration::class);

        $assets = BoatModelAsset::query()
            ->with('boatModel:id,name,slug,model_number')
            ->orderByDesc('is_active')
            ->orderByDesc('id')
            ->get();

        $selectedAsset = $assetId !== null
            ? $assets->firstWhere('id', $assetId) ?? BoatModelAsset::query()->with('boatModel')->findOrFail($assetId)
            : $assets->first();

        $resolved = $selectedAsset ? $this->defaultConfigService->resolveForAsset($selectedAsset) : null;

        return Inertia::render('admin/default-configurations/show', [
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
                'boatModelId' => $selectedAsset->boat_model_id,
                'boatModelName' => $selectedAsset->boatModel?->name ?? 'Boat Model',
                'boatModelSlug' => $selectedAsset->boatModel?->slug ?? '',
                'boatModelNumber' => $selectedAsset->boatModel?->model_number ?? '',
                'assetVersion' => $selectedAsset->asset_version,
                'glbUrl' => PublicAssetUrl::web($selectedAsset->glb_path),
                'assetScale' => $selectedAsset->scale ?? 1.0,
                'assetOrientation' => $selectedAsset->orientation ?? ['rotationX' => 0, 'rotationY' => 0, 'rotationZ' => 0],
                'parts' => $this->optionsService->resolveParts($selectedAsset),
                'designPatterns' => $selectedAsset->boatModel
                    ? $this->optionsService->resolveDesignPatterns($selectedAsset->boatModel, $selectedAsset, false)
                    : [],
                'stickers' => $selectedAsset->boatModel
                    ? $this->optionsService->resolveStickers($selectedAsset->boatModel, $selectedAsset, false)
                    : [],
            ] : null,
            'defaultConfig' => $resolved,
        ]);
    }

    public function upsert(StoreAdminBoatDefaultConfigurationRequest $request, int $assetId): RedirectResponse
    {
        $this->authorize('create', BoatDefaultConfiguration::class);

        $asset = BoatModelAsset::query()->with('boatModel')->findOrFail($assetId);
        $validated = $request->validated();

        $this->defaultConfigService->upsertForAsset(
            $asset,
            $validated['configuration'],
            (string) $validated['default_camera_view'],
            $request->user(),
        );

        return back()->with('success', "Default 3D configuration saved for {$asset->boatModel->name} (v{$asset->asset_version}).");
    }

    public function destroy(int $assetId): RedirectResponse
    {
        $this->authorize('create', BoatDefaultConfiguration::class);

        $asset = BoatModelAsset::query()->findOrFail($assetId);
        $this->defaultConfigService->resetForAsset($asset);

        return back()->with('success', 'Default boat configuration reset to asset schema defaults.');
    }
}
