<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\StoreAdminBoatDefaultConfigurationRequest;
use App\Http\Resources\Api\V1\Admin\AdminBoatDefaultConfigurationResource;
use App\Models\BoatDefaultConfiguration;
use App\Models\BoatModelAsset;
use App\Services\Admin\AdminBoatDefaultConfigurationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminBoatDefaultConfigurationController extends ApiController
{
    public function __construct(
        private AdminBoatDefaultConfigurationService $defaultConfigService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', BoatDefaultConfiguration::class);

        $configs = BoatDefaultConfiguration::query()
            ->with(['boatModel:id,name,slug,model_number', 'asset:id,asset_version', 'updater:id,name'])
            ->orderByDesc('updated_at')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            AdminBoatDefaultConfigurationResource::collection($configs),
            'Default boat configurations retrieved.',
        );
    }

    public function show(int $assetId): JsonResponse
    {
        $this->authorize('viewAny', BoatDefaultConfiguration::class);

        $asset = BoatModelAsset::query()->findOrFail($assetId);
        $resolved = $this->defaultConfigService->resolveForAsset($asset);

        return $this->success($resolved, 'Default boat configuration resolved.');
    }

    public function upsert(StoreAdminBoatDefaultConfigurationRequest $request, int $assetId): JsonResponse
    {
        $this->authorize('create', BoatDefaultConfiguration::class);

        $asset = BoatModelAsset::query()->with('boatModel')->findOrFail($assetId);
        $validated = $request->validated();

        $saved = $this->defaultConfigService->upsertForAsset(
            $asset,
            $validated['configuration'],
            (string) $validated['default_camera_view'],
            $request->user(),
        );

        return $this->success(
            ['default_configuration' => new AdminBoatDefaultConfigurationResource($saved)],
            'Default boat configuration saved.',
        );
    }

    public function destroy(int $assetId): JsonResponse
    {
        $this->authorize('create', BoatDefaultConfiguration::class);

        $asset = BoatModelAsset::query()->findOrFail($assetId);
        $this->defaultConfigService->resetForAsset($asset);

        return $this->success(null, 'Default boat configuration reset.');
    }
}
