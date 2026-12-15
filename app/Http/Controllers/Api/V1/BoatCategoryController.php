<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\BoatCategoryIndexRequest;
use App\Http\Resources\Api\V1\BoatCategoryResource;
use App\Models\BoatCategory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;

class BoatCategoryController extends ApiController
{
    /**
     * List active boat categories with published model counts.
     */
    public function index(BoatCategoryIndexRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $search = $validated['search'] ?? null;

        $categories = BoatCategory::query()
            ->active()
            ->when($search !== null && trim($search) !== '', function (Builder $query) use ($search) {
                $term = '%'.trim($search).'%';
                $query->where('name', 'like', $term);
            })
            ->withCount([
                'boatModels' => fn (Builder $query) => $query->publiclyVisible(),
            ])
            ->ordered()
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            BoatCategoryResource::collection($categories),
            'Boat categories retrieved.',
        );
    }
}
