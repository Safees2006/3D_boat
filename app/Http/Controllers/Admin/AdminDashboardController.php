<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\IndexAdminDashboardRequest;
use App\Services\Admin\AdminDashboardService;
use Inertia\Inertia;
use Inertia\Response;

class AdminDashboardController extends Controller
{
    public function __construct(
        private AdminDashboardService $dashboardService,
    ) {}

    public function __invoke(IndexAdminDashboardRequest $request): Response
    {
        $validated = $request->validated();

        return Inertia::render('admin/dashboard', [
            'dashboard' => $this->dashboardService->summary(
                $validated['date_from'] ?? null,
                $validated['date_to'] ?? null,
            ),
        ]);
    }
}
