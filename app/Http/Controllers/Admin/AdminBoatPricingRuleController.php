<?php

namespace App\Http\Controllers\Admin;

use App\Enums\PricingRuleCategory;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminBoatPricingRuleRequest;
use App\Http\Requests\Admin\StoreAdminBoatPricingRuleRequest;
use App\Http\Requests\Admin\UpdateAdminBoatPricingRuleRequest;
use App\Models\BoatModel;
use App\Models\BoatPricingRule;
use App\Services\Admin\AdminBoatPricingRuleService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminBoatPricingRuleController extends Controller
{
    public function __construct(
        private AdminBoatPricingRuleService $pricingRuleService,
    ) {}

    public function index(IndexAdminBoatPricingRuleRequest $request): Response
    {
        $this->authorize('viewAny', BoatPricingRule::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->pricingRuleService->paginate($validated, $perPage);

        $rules = $paginator->through(fn (BoatPricingRule $rule) => [
            'id' => $rule->id,
            'boatModelId' => $rule->boat_model_id,
            'boatModelName' => $rule->boatModel?->name,
            'boatModelNumber' => $rule->boatModel?->model_number,
            'category' => $rule->category->value,
            'categoryLabel' => $rule->category->label(),
            'code' => $rule->code,
            'name' => $rule->name,
            'description' => $rule->description,
            'chargeType' => $rule->charge_type,
            'currency' => $rule->currency,
            'unitPrice' => $rule->unit_price !== null ? (string) $rule->unit_price : null,
            'isFree' => $rule->is_free,
            'isPriceConfigured' => $rule->is_free || $rule->unit_price !== null,
            'isOptional' => $rule->is_optional,
            'conditionMeta' => $rule->condition_meta,
            'sortOrder' => $rule->sort_order,
            'isActive' => $rule->is_active,
            'updatedAt' => $rule->updated_at?->toIso8601String(),
        ]);

        $boatModels = BoatModel::query()
            ->orderBy('name')
            ->get(['id', 'name', 'model_number'])
            ->map(fn (BoatModel $m) => [
                'id' => $m->id,
                'name' => $m->name,
                'modelNumber' => $m->model_number,
            ])
            ->values()
            ->all();

        $categories = array_map(
            static fn (PricingRuleCategory $c) => ['value' => $c->value, 'label' => $c->label()],
            PricingRuleCategory::cases(),
        );

        return Inertia::render('admin/pricing-rules/index', [
            'pricingRules' => $rules,
            'boatModels' => $boatModels,
            'categories' => $categories,
            'currencies' => config('boatcraft.supported_currencies', ['LKR', 'USD', 'EUR', 'GBP']),
            'defaultCurrency' => config('boatcraft.default_currency', 'LKR'),
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'boat_model_id' => (string) ($validated['boat_model_id'] ?? ''),
                'category' => (string) ($validated['category'] ?? ''),
                'currency' => (string) ($validated['currency'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
            ],
        ]);
    }

    public function store(StoreAdminBoatPricingRuleRequest $request): RedirectResponse
    {
        $this->authorize('create', BoatPricingRule::class);

        $this->pricingRuleService->create($request->validated(), $request->user());

        return back()->with('success', 'Pricing rule saved.');
    }

    public function update(UpdateAdminBoatPricingRuleRequest $request, int $id): RedirectResponse
    {
        $rule = BoatPricingRule::query()->findOrFail($id);
        $this->authorize('update', $rule);

        $this->pricingRuleService->update($rule, $request->validated(), $request->user());

        return back()->with('success', 'Pricing rule updated.');
    }

    public function destroy(int $id): RedirectResponse
    {
        $rule = BoatPricingRule::query()->findOrFail($id);
        $this->authorize('delete', $rule);

        $this->pricingRuleService->delete($rule);

        return back()->with('success', 'Pricing rule deleted.');
    }
}
