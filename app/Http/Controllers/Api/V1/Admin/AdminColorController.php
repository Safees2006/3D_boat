<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\AssignAdminPartColorsRequest;
use App\Http\Requests\Admin\IndexAdminColorRequest;
use App\Http\Requests\Admin\StoreAdminColorRequest;
use App\Http\Requests\Admin\UpdateAdminColorRequest;
use App\Http\Requests\Admin\UpdateAdminColorStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminBoatPartResource;
use App\Http\Resources\Api\V1\Admin\AdminColorResource;
use App\Models\BoatPart;
use App\Models\Color;
use App\Services\Admin\AdminColorService;
use Illuminate\Http\JsonResponse;

class AdminColorController extends ApiController
{
    public function __construct(
        private AdminColorService $colorService,
    ) {}

    public function index(IndexAdminColorRequest $request): JsonResponse
    {
        $this->authorize('viewAny', Color::class);

        $colors = $this->colorService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminColorResource::collection($colors),
            'Boat colours retrieved.',
        );
    }

    public function store(StoreAdminColorRequest $request): JsonResponse
    {
        $this->authorize('create', Color::class);

        $color = $this->colorService->create($request->validated());

        return $this->created(
            ['color' => new AdminColorResource($color)],
            'Boat colour created.',
        );
    }

    public function show(int $id): JsonResponse
    {
        $color = Color::query()->withCount('boatParts')->findOrFail($id);
        $this->authorize('view', $color);

        return $this->success(
            ['color' => new AdminColorResource($color)],
            'Boat colour retrieved.',
        );
    }

    public function update(UpdateAdminColorRequest $request, int $id): JsonResponse
    {
        $color = Color::query()->findOrFail($id);
        $this->authorize('update', $color);

        $updated = $this->colorService->update($color, $request->validated());

        return $this->success(
            ['color' => new AdminColorResource($updated)],
            'Boat colour updated.',
        );
    }

    public function updateStatus(UpdateAdminColorStatusRequest $request, int $id): JsonResponse
    {
        $color = Color::query()->findOrFail($id);
        $this->authorize('update', $color);

        $updated = $this->colorService->updateStatus($color, (bool) $request->validated('is_active'));

        return $this->success(
            ['color' => new AdminColorResource($updated)],
            'Boat colour status updated.',
        );
    }

    public function assignPart(AssignAdminPartColorsRequest $request): JsonResponse
    {
        $this->authorize('create', Color::class);

        $validated = $request->validated();
        $part = BoatPart::query()->findOrFail((int) $validated['boat_part_id']);

        $updatedPart = $this->colorService->assignToPart(
            $part,
            array_map('intval', $validated['color_ids']),
            (bool) $validated['allow_custom_hex'],
        );

        return $this->success(
            [
                'part' => new AdminBoatPartResource($updatedPart),
                'assigned_color_ids' => $updatedPart->colors->pluck('id')->values()->all(),
            ],
            'Compatible colours assigned to part.',
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $color = Color::query()->findOrFail($id);
        $this->authorize('delete', $color);

        $this->colorService->delete($color);

        return $this->success(null, 'Boat colour deleted.');
    }
}
