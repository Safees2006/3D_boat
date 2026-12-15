<?php

namespace App\Services\Admin;

use App\Models\BoatPart;
use App\Models\Color;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class AdminColorService
{
    public function __construct(
        private AdminBoatPartService $partService,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = (string) ($filters['status'] ?? '');

        return Color::query()
            ->withCount('boatParts')
            ->when($status === 'active', fn (Builder $q) => $q->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $q) => $q->where('is_active', false))
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('name', 'like', $like)
                        ->orWhere('code', 'like', $like)
                        ->orWhere('hex_code', 'like', $like);
                });
            })
            ->ordered()
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Color
    {
        return Color::query()->create([
            'name' => trim((string) $data['name']),
            'code' => strtoupper(trim((string) $data['code'])),
            'hex_code' => strtoupper(trim((string) $data['hex_code'])),
            'description' => isset($data['description']) && trim((string) $data['description']) !== ''
                ? trim((string) $data['description'])
                : null,
            'sort_order' => (int) ($data['sort_order'] ?? 0),
            'is_active' => (bool) ($data['is_active'] ?? true),
        ])->loadCount('boatParts');
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(Color $color, array $data): Color
    {
        $color->update([
            'name' => trim((string) $data['name']),
            'code' => strtoupper(trim((string) $data['code'])),
            'hex_code' => strtoupper(trim((string) $data['hex_code'])),
            'description' => array_key_exists('description', $data)
                ? (trim((string) ($data['description'] ?? '')) !== '' ? trim((string) $data['description']) : null)
                : $color->description,
            'sort_order' => (int) ($data['sort_order'] ?? $color->sort_order),
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $color->is_active,
        ]);

        // Historical submitted customization requests preserve exact stored HEX values in configuration snapshots;
        // sync only future active asset schemas referencing this colour.
        $this->syncReferencingAssets($color);

        return $color->fresh()->loadCount('boatParts');
    }

    public function updateStatus(Color $color, bool $isActive): Color
    {
        $color->update(['is_active' => $isActive]);
        $this->syncReferencingAssets($color);

        return $color->fresh()->loadCount('boatParts');
    }

    /**
     * Assign compatible global colours and custom HEX toggle to a specific customizable boat part.
     *
     * @param  list<int>  $colorIds
     */
    public function assignToPart(BoatPart $part, array $colorIds, bool $allowCustomHex): BoatPart
    {
        return DB::transaction(function () use ($part, $colorIds, $allowCustomHex) {
            $part->colors()->sync($colorIds);
            $part->update(['allow_custom_hex' => $allowCustomHex]);

            $this->partService->syncAssetCustomizationSchema($part->asset()->firstOrFail());

            return $part->fresh(['colors', 'asset.boatModel:id,name,model_number']);
        });
    }

    public function delete(Color $color): void
    {
        $partsCount = $color->boatParts()->count();
        if ($partsCount > 0) {
            throw ValidationException::withMessages([
                'color' => [
                    "Cannot delete colour \"{$color->name}\" while it is assigned to {$partsCount} boat part(s). Unassign or deactivate it instead.",
                ],
            ]);
        }

        $color->delete();
    }

    private function syncReferencingAssets(Color $color): void
    {
        $parts = $color->boatParts()->with('asset')->get();
        $assets = $parts->pluck('asset')->filter()->unique('id');

        foreach ($assets as $asset) {
            $this->partService->syncAssetCustomizationSchema($asset);
        }
    }
}
