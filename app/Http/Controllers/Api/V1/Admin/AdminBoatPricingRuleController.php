<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminBoatPricingRuleRequest;
use App\Http\Requests\Admin\StoreAdminBoatPricingRuleRequest;
use App\Http\Requests\Admin\UpdateAdminBoatPricingRuleRequest;
use App\Http\Resources\Api\V1\Admin\AdminBoatPricingRuleResource;
use App\Models\BoatPricingRule;
use App\Services\Admin\AdminBoatPricingRuleService;
use Illuminate\Http\JsonResponse;

class AdminBoatPricingRuleController extends ApiController
{
    public function __construct(
        private AdminBoatPricingRuleService $pricingRuleService,
    ) {}

    public function index(IndexAdminBoatPricingRuleRequest $request): JsonResponse
    {
        $this->authorize('viewAny', BoatPricingRule::class);

        $rules = $this->pricingRuleService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminBoatPricingRuleResource::collection($rules),
            'Boat pricing rules retrieved.',
        );
    }

    public function store(StoreAdminBoatPricingRuleRequest $request): JsonResponse
    {
        $this->authorize('create', BoatPricingRule::class);

        $rule = $this->pricingRuleService->create($request->validated(), $request->user());

        return $this->created(
            ['pricing_rule' => new AdminBoatPricingRuleResource($rule)],
            'Boat pricing rule created.',
        );
    }

    public function update(UpdateAdminBoatPricingRuleRequest $request, int $id): JsonResponse
    {
        $rule = BoatPricingRule::query()->findOrFail($id);
        $this->authorize('update', $rule);

        $updated = $this->pricingRuleService->update($rule, $request->validated(), $request->user());

        return $this->success(
            ['pricing_rule' => new AdminBoatPricingRuleResource($updated)],
            'Boat pricing rule updated.',
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $rule = BoatPricingRule::query()->findOrFail($id);
        $this->authorize('delete', $rule);

        $this->pricingRuleService->delete($rule);

        return $this->success(null, 'Boat pricing rule deleted.');
    }
}
