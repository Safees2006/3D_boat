<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')
    ->name('api.v1.')
    ->group(base_path('routes/api/v1.php'));

Route::name('api.')
    ->group(function () {
        require base_path('routes/api/auth.php');
        require base_path('routes/api/catalogue.php');
        require base_path('routes/api/customization.php');
        require base_path('routes/api/sales.php');
        require base_path('routes/api/notifications.php');
        require base_path('routes/api/admin.php');
    });

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');
