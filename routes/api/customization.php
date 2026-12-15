<?php

use App\Http\Controllers\Api\V1\CustomizationAssetController;
use App\Http\Controllers\Api\V1\CustomizationDraftController;
use App\Http\Controllers\Api\V1\CustomizationRequestController;
use Illuminate\Support\Facades\Route;

Route::post('/customization-assets', [CustomizationAssetController::class, 'store'])
    ->middleware('throttle:customization-uploads')
    ->name('customization-assets.store');

Route::middleware('throttle:customization-writes')->group(function () {
    Route::post('/customization-drafts', [CustomizationDraftController::class, 'store'])
        ->name('customization-drafts.store');

    Route::put('/customization-drafts/{draft}', [CustomizationDraftController::class, 'update'])
        ->name('customization-drafts.update');

    Route::post('/customization-requests', [CustomizationRequestController::class, 'store'])
        ->name('customization-requests.store');
});

Route::get('/customization-drafts/{draft}', [CustomizationDraftController::class, 'show'])
    ->name('customization-drafts.show');

Route::delete('/customization-drafts/{draft}', [CustomizationDraftController::class, 'destroy'])
    ->name('customization-drafts.destroy');

Route::get('/customization-requests', [CustomizationRequestController::class, 'index'])
    ->middleware('auth:sanctum')
    ->name('customization-requests.index');

Route::get('/customization-requests/{reference}', [CustomizationRequestController::class, 'show'])
    ->name('customization-requests.show');
