<?php

use App\Http\Controllers\Api\V1\HealthController;
use App\Support\ApiResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| BoatCraft Internal API v1 Routes
|--------------------------------------------------------------------------
|
| Versioned internal REST API endpoints protected by Laravel Sanctum and
| active Admin authorization. Public customer registration, customer mobile
| auth, and public self-service endpoints are disabled.
|
*/

Route::get('/health', HealthController::class)->name('health');

require __DIR__.'/catalogue.php';
require __DIR__.'/admin.php';

Route::middleware(['auth:sanctum', 'admin.active'])->group(function () {
    Route::get('/user', function (Request $request) {
        return ApiResponse::success($request->user(), 'Authenticated admin retrieved.');
    })->name('user');
});
