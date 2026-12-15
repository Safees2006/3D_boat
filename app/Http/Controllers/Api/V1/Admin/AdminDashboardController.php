<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\IndexAdminDashboardRequest;
use App\Services\Admin\AdminDashboardService;
use Illuminate\Http\JsonResponse;

class AdminDashboardController extends ApiController
{
    public function __construct(
        private AdminDashboardService $dashboardService,
    ) {}

    public function index(IndexAdminDashboardRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $summary = $this->dashboardService->summary(
            $validated['date_from'] ?? null,
            $validated['date_to'] ?? null,
        );

        return $this->success($summary, 'Admin dashboard summary retrieved.');
    }
}
