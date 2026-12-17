<?php

use App\Http\Controllers\Api\V1\CustomerAuthController;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->name('auth.')->group(function () {
    Route::middleware('throttle:mobile-auth')->group(function () {
        Route::post('/register', [CustomerAuthController::class, 'register'])->name('register');
        Route::post('/login', [CustomerAuthController::class, 'login'])->name('login');
        Route::post('/forgot-password', [CustomerAuthController::class, 'forgotPassword'])->name('forgot-password');
        Route::post('/reset-password', [CustomerAuthController::class, 'resetPassword'])->name('reset-password');
    });

    Route::middleware('auth:sanctum')->group(function () {
        Route::get('/me', [CustomerAuthController::class, 'me'])->name('me');
        Route::patch('/me', [CustomerAuthController::class, 'updateProfile'])->name('me.update');
        Route::post('/logout', [CustomerAuthController::class, 'logout'])->name('logout');
        Route::post('/logout-all', [CustomerAuthController::class, 'logoutAll'])->name('logout-all');
    });
});
