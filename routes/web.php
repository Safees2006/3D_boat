<?php

use App\Models\BoatCustomizationDraft;
use App\Models\CustomizationRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::middleware(['auth'])->group(function () {
    Route::get('dashboard', function (Request $request) {
        $user = $request->user();

        if ($user !== null && $user->isActiveAdmin()) {
            return redirect()->route('admin.dashboard');
        }

        $savedDraftsCount = $user !== null
            ? BoatCustomizationDraft::query()
                ->where('user_id', $user->id)
                ->where(function ($query) {
                    $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->count()
            : 0;

        $submittedRequestsCount = $user !== null
            ? CustomizationRequest::query()
                ->where('user_id', $user->id)
                ->count()
            : 0;

        return Inertia::render('dashboard', [
            'customerSummary' => [
                'savedDraftsCount' => $savedDraftsCount,
                'submittedRequestsCount' => $submittedRequestsCount,
            ],
        ]);
    })->name('dashboard');
});

require __DIR__.'/customer.php';
require __DIR__.'/admin.php';
require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
