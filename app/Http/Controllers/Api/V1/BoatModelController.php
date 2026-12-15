<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\BoatModelIndexRequest;
use App\Http\Resources\Api\V1\BoatCustomizationOptionsResource;
use App\Http\Resources\Api\V1\BoatModelDetailResource;
use App\Http\Resources\Api\V1\BoatModelResource;
use App\Models\BoatModel;
use App\Services\BoatConfiguratorOptionsService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

class BoatModelController extends ApiController
{
    public function __construct(
        private BoatConfiguratorOptionsService $optionsService,
    ) {}

    /**
     * List active and published boat models with search, filtering, and pagination.
     */
    public function index(BoatModelIndexRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $models = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'activeAsset'])
            ->filterSearch($validated['search'] ?? null)
            ->filterCategory($validated['category'] ?? null)
            ->filterSize($validated['size'] ?? null)
            ->when(array_key_exists('featured', $validated), function (Builder $query) use ($validated) {
                $query->where('is_featured', (bool) $validated['featured']);
            })
            ->ordered()
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            BoatModelResource::collection($models),
            'Boat models retrieved.',
        );
    }

    /**
     * Retrieve full details for an active and published boat model.
     */
    public function show(string $slug): JsonResponse
    {
        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'images', 'activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        return $this->success(
            new BoatModelDetailResource($boatModel),
            'Boat model details retrieved.',
        );
    }

    /**
     * Retrieve 3D asset and customization schema options for a boat model.
     */
    public function customizationOptions(string $slug): JsonResponse
    {
        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->with(['activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        return $this->success(
            new BoatCustomizationOptionsResource($boatModel),
            'Boat customization options retrieved.',
        );
    }

    /**
     * Retrieve the saved default customization configuration for the boat's active 3D asset.
     */
    public function defaultConfiguration(string $slug): JsonResponse
    {
        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->with(['activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        $options = $this->optionsService->resolveForBoat($boatModel, $boatModel->activeAsset, true);

        return $this->success(
            [
                'boat_model_slug' => $boatModel->slug,
                'model_version' => $boatModel->activeAsset?->asset_version ?? 'unavailable',
                'default_camera_view' => $options['default_camera_view'],
                'default_configuration' => $options['default_configuration'],
            ],
            'Boat default configuration retrieved.',
        );
    }

    /**
     * Retrieve active compatible design patterns for a published boat model.
     */
    public function designPatterns(string $slug): JsonResponse
    {
        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->with(['activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        return $this->success(
            [
                'boat_model_slug' => $boatModel->slug,
                'design_patterns' => $this->optionsService->resolveDesignPatterns(
                    $boatModel,
                    $boatModel->activeAsset,
                    true,
                ),
            ],
            'Compatible design patterns retrieved.',
        );
    }

    /**
     * Retrieve active compatible stickers for a published boat model.
     */
    public function stickers(string $slug): JsonResponse
    {
        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->with(['activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        return $this->success(
            [
                'boat_model_slug' => $boatModel->slug,
                'stickers' => $this->optionsService->resolveStickers(
                    $boatModel,
                    $boatModel->activeAsset,
                    true,
                ),
            ],
            'Compatible stickers retrieved.',
        );
    }
}
