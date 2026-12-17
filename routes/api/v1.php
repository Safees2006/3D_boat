<?php

use App\Http\Controllers\Api\V1\HealthController;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| BoatCraft API v1 Routes
|--------------------------------------------------------------------------
|
| Versioned REST API endpoints consumed by the Flutter mobile application
| and external API clients. All endpoints return the standardized
| ApiResponse JSON envelope and use Sanctum token authentication.
|
*/

Route::get('/health', HealthController::class)->name('health');

require __DIR__.'/auth.php';
require __DIR__.'/catalogue.php';
require __DIR__.'/customization.php';
require __DIR__.'/sales.php';
require __DIR__.'/notifications.php';
require __DIR__.'/admin.php';

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/user', function (Request $request) {
        return ApiResponse::success($request->user(), 'Authenticated user retrieved.');
    })->name('user');

    // Future v1 authenticated module endpoints will be registered here.
});
