<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AssignAdminPartColorsRequest;
use App\Http\Requests\Admin\IndexAdminColorRequest;
use App\Http\Requests\Admin\StoreAdminColorRequest;
use App\Http\Requests\Admin\UpdateAdminColorRequest;
use App\Http\Requests\Admin\UpdateAdminColorStatusRequest;
use App\Models\BoatPart;
use App\Models\Color;
use App\Services\Admin\AdminColorService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminColorController extends Controller
{
    public function __construct(
        private AdminColorService $colorService,
    ) {}

    public function index(IndexAdminColorRequest $request): Response
    {
        $this->authorize('viewAny', Color::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->colorService->paginate($validated, $perPage);

        $colors = $paginator->through(fn (Color $color) => [
            'id' => $color->id,
            'name' => $color->name,
            'code' => $color->code,
            'hexCode' => $color->hex_code,
            'description' => $color->description,
            'sortOrder' => $color->sort_order,
            'isActive' => $color->is_active,
            'boatPartsCount' => (int) ($color->boat_parts_count ?? 0),
        ]);

        $allActiveColors = Color::query()
            ->active()
            ->ordered()
            ->get(['id', 'name', 'code', 'hex_code'])
            ->map(fn (Color $c) => [
                'id' => $c->id,
                'name' => $c->name,
                'code' => $c->code,
                'hexCode' => $c->hex_code,
            ])
            ->values()
            ->all();

        $boatParts = BoatPart::query()
            ->with(['asset.boatModel:id,name,model_number', 'colors:id'])
            ->ordered()
            ->get()
            ->map(fn (BoatPart $part) => [
                'id' => $part->id,
                'partKey' => $part->part_key,
                'displayName' => $part->display_name,
                'boatModelName' => $part->asset?->boatModel?->name ?? 'Boat Model',
                'assetVersion' => $part->asset?->asset_version ?? '',
                'allowCustomHex' => $part->allow_custom_hex,
                'assignedColorIds' => $part->colors->pluck('id')->map(fn ($id) => (int) $id)->values()->all(),
            ])
            ->values()
            ->all();

        return Inertia::render('admin/colours/index', [
            'colors' => $colors,
            'activePalette' => $allActiveColors,
            'boatParts' => $boatParts,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
            ],
        ]);
    }

    public function store(StoreAdminColorRequest $request): RedirectResponse
    {
        $this->authorize('create', Color::class);

        $color = $this->colorService->create($request->validated());

        return back()->with('success', "Colour \"{$color->name}\" ({$color->hex_code}) created.");
    }

    public function update(UpdateAdminColorRequest $request, int $id): RedirectResponse
    {
        $color = Color::query()->findOrFail($id);
        $this->authorize('update', $color);

        $updated = $this->colorService->update($color, $request->validated());

        return back()->with('success', "Colour \"{$updated->name}\" updated.");
    }

    public function updateStatus(UpdateAdminColorStatusRequest $request, int $id): RedirectResponse
    {
        $color = Color::query()->findOrFail($id);
        $this->authorize('update', $color);

        $updated = $this->colorService->updateStatus($color, (bool) $request->validated('is_active'));
        $label = $updated->is_active ? 'activated' : 'deactivated';

        return back()->with('success', "Colour \"{$updated->name}\" {$label}.");
    }

    public function assignPart(AssignAdminPartColorsRequest $request): RedirectResponse
    {
        $this->authorize('create', Color::class);

        $validated = $request->validated();
        $part = BoatPart::query()->findOrFail((int) $validated['boat_part_id']);

        $this->colorService->assignToPart(
            $part,
            array_map('intval', $validated['color_ids']),
            (bool) $validated['allow_custom_hex'],
        );

        return back()->with('success', "Compatible colours saved for part \"{$part->display_name}\".");
    }

    public function destroy(int $id): RedirectResponse
    {
        $color = Color::query()->findOrFail($id);
        $this->authorize('delete', $color);

        $name = $color->name;
        $this->colorService->delete($color);

        return back()->with('success', "Colour \"{$name}\" deleted.");
    }
}
