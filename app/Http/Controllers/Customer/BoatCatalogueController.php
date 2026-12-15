<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Support\BoatPresenter;
use App\Support\PublicAssetUrl;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BoatCatalogueController extends Controller
{
    /**
     * Display the public boat catalogue with search, filtering, and pagination.
     */
    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:100'],
            'category' => ['nullable', 'string', 'max:120'],
            'size' => ['nullable', 'string', 'in:small,medium,large'],
        ]);

        $search = $validated['search'] ?? '';
        $category = $validated['category'] ?? '';
        $size = $validated['size'] ?? '';

        $boats = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'activeAsset'])
            ->filterSearch($search !== '' ? $search : null)
            ->filterCategory($category !== '' ? $category : null)
            ->filterSize($size !== '' ? $size : null)
            ->ordered()
            ->paginate(9)
            ->withQueryString()
            ->through(fn (BoatModel $boat) => BoatPresenter::card($boat));

        $categories = BoatCategory::query()
            ->active()
            ->withCount([
                'boatModels' => fn (Builder $query) => $query->publiclyVisible(),
            ])
            ->ordered()
            ->get()
            ->map(fn (BoatCategory $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'slug' => $item->slug,
                'imageUrl' => PublicAssetUrl::web($item->image_path),
                'boatModelsCount' => $item->boat_models_count,
            ])
            ->values()
            ->all();

        return Inertia::render('customer/boats/index', [
            'boats' => $boats,
            'categories' => $categories,
            'filters' => [
                'search' => $search,
                'category' => $category,
                'size' => $size,
            ],
        ]);
    }

    /**
     * Display details and verified specifications for a published boat model.
     */
    public function show(string $slug): Response
    {
        $boat = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'images', 'activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        $relatedBoats = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'activeAsset'])
            ->where('id', '!=', $boat->id)
            ->orderByRaw(
                'CASE WHEN boat_category_id = ? THEN 0 ELSE 1 END',
                [$boat->boat_category_id],
            )
            ->ordered()
            ->limit(3)
            ->get()
            ->map(fn (BoatModel $item) => BoatPresenter::card($item))
            ->values()
            ->all();

        return Inertia::render('customer/boats/show', [
            'boat' => BoatPresenter::detail($boat),
            'relatedBoats' => $relatedBoats,
        ]);
    }
}
