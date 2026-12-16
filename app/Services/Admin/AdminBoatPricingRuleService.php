<?php

namespace App\Services\Admin;

use App\Models\BoatPricingRule;
use App\Models\User;
use App\Support\Money;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Str;

class AdminBoatPricingRuleService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $boatModelId = isset($filters['boat_model_id']) && $filters['boat_model_id'] !== '' ? (string) $filters['boat_model_id'] : null;
        $category = isset($filters['category']) && $filters['category'] !== '' ? (string) $filters['category'] : null;
        $currency = isset($filters['currency']) && $filters['currency'] !== '' ? strtoupper((string) $filters['currency']) : null;
        $status = isset($filters['status']) && $filters['status'] !== '' ? (string) $filters['status'] : null;

        return BoatPricingRule::query()
            ->with(['boatModel:id,name,model_number', 'updater:id,name'])
            ->when($search !== '', function (Builder $query) use ($search) {
                $term = "%{$search}%";
                $query->where(function (Builder $sub) use ($term) {
                    $sub->where('name', 'like', $term)
                        ->orWhere('code', 'like', $term)
                        ->orWhere('description', 'like', $term);
                });
            })
            ->when($boatModelId !== null, function (Builder $query) use ($boatModelId) {
                if ($boatModelId === 'global') {
                    $query->whereNull('boat_model_id');
                } else {
                    $query->where('boat_model_id', (int) $boatModelId);
                }
            })
            ->when($category !== null, fn (Builder $query) => $query->where('category', $category))
            ->when($currency !== null, fn (Builder $query) => $query->where('currency', $currency))
            ->when($status === 'active', fn (Builder $query) => $query->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $query) => $query->where('is_active', false))
            ->orderBy('sort_order')
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data, User $actor): BoatPricingRule
    {
        [$isFree, $unitPrice] = $this->resolvePriceFlags($data);
        $boatModelId = ! empty($data['boat_model_id']) ? (int) $data['boat_model_id'] : null;
        $code = isset($data['code']) && trim((string) $data['code']) !== ''
            ? Str::slug(trim((string) $data['code']), '_')
            : $this->generateUniqueCode((string) $data['category'], (string) $data['name'], $boatModelId);

        $rule = BoatPricingRule::query()->create([
            'boat_model_id' => $boatModelId,
            'category' => (string) $data['category'],
            'code' => $code,
            'name' => trim((string) $data['name']),
            'description' => isset($data['description']) && trim((string) $data['description']) !== ''
                ? trim((string) $data['description'])
                : null,
            'charge_type' => (string) ($data['charge_type'] ?? 'fixed'),
            'currency' => strtoupper((string) ($data['currency'] ?? config('boatcraft.default_currency', 'LKR'))),
            'unit_price' => $unitPrice,
            'is_free' => $isFree,
            'is_optional' => (bool) ($data['is_optional'] ?? false),
            'condition_meta' => is_array($data['condition_meta'] ?? null) ? $data['condition_meta'] : null,
            'sort_order' => (int) ($data['sort_order'] ?? 0),
            'is_active' => (bool) ($data['is_active'] ?? true),
            'created_by' => $actor->id,
            'updated_by' => $actor->id,
        ]);

        return $rule->fresh(['boatModel:id,name,model_number', 'updater:id,name']);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(BoatPricingRule $rule, array $data, User $actor): BoatPricingRule
    {
        $payload = [
            'updated_by' => $actor->id,
        ];

        if (array_key_exists('boat_model_id', $data)) {
            $payload['boat_model_id'] = ! empty($data['boat_model_id']) ? (int) $data['boat_model_id'] : null;
        }
        if (array_key_exists('category', $data)) {
            $payload['category'] = (string) $data['category'];
        }
        if (array_key_exists('code', $data) && trim((string) $data['code']) !== '') {
            $payload['code'] = Str::slug(trim((string) $data['code']), '_');
        }
        if (array_key_exists('name', $data)) {
            $payload['name'] = trim((string) $data['name']);
        }
        if (array_key_exists('description', $data)) {
            $payload['description'] = trim((string) ($data['description'] ?? '')) !== ''
                ? trim((string) $data['description'])
                : null;
        }
        if (array_key_exists('charge_type', $data)) {
            $payload['charge_type'] = (string) $data['charge_type'];
        }
        if (array_key_exists('currency', $data)) {
            $payload['currency'] = strtoupper((string) $data['currency']);
        }
        if (array_key_exists('is_free', $data) || array_key_exists('unit_price', $data)) {
            [$isFree, $unitPrice] = $this->resolvePriceFlags([
                'is_free' => $data['is_free'] ?? $rule->is_free,
                'unit_price' => array_key_exists('unit_price', $data) ? $data['unit_price'] : $rule->unit_price,
            ]);
            $payload['is_free'] = $isFree;
            $payload['unit_price'] = $unitPrice;
        }
        if (array_key_exists('is_optional', $data)) {
            $payload['is_optional'] = (bool) $data['is_optional'];
        }
        if (array_key_exists('condition_meta', $data)) {
            $payload['condition_meta'] = is_array($data['condition_meta']) ? $data['condition_meta'] : null;
        }
        if (array_key_exists('sort_order', $data)) {
            $payload['sort_order'] = (int) $data['sort_order'];
        }
        if (array_key_exists('is_active', $data)) {
            $payload['is_active'] = (bool) $data['is_active'];
        }

        $rule->update($payload);

        return $rule->fresh(['boatModel:id,name,model_number', 'updater:id,name']);
    }

    public function delete(BoatPricingRule $rule): void
    {
        $rule->delete();
    }

    /**
     * Distinguish explicitly free (`is_free=true` -> '0.00') from unconfigured (`unit_price=null`).
     *
     * @param  array<string, mixed>  $data
     * @return array{0: bool, 1: string|null}
     */
    private function resolvePriceFlags(array $data): array
    {
        $isFree = (bool) ($data['is_free'] ?? false);
        if ($isFree) {
            return [true, '0.00'];
        }

        $rawPrice = $data['unit_price'] ?? null;
        if ($rawPrice === null || trim((string) $rawPrice) === '') {
            return [false, null];
        }

        return [false, Money::normalizeDecimal($rawPrice, 2)];
    }

    private function generateUniqueCode(string $category, string $name, ?int $boatModelId): string
    {
        $base = Str::slug($category.'_'.$name, '_');
        if ($base === '') {
            $base = 'pricing_rule';
        }
        $base = substr($base, 0, 50);

        $candidate = $base;
        $suffix = 1;

        while (BoatPricingRule::query()
            ->where('boat_model_id', $boatModelId)
            ->where('code', $candidate)
            ->exists()
        ) {
            $candidate = substr($base, 0, 50 - strlen((string) $suffix) - 1).'_'.$suffix;
            $suffix++;
        }

        return $candidate;
    }
}
