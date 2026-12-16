<?php

use App\Http\Controllers\Api\V1\CustomerOrderController;
use App\Http\Controllers\Api\V1\CustomerQuotationController;
use Illuminate\Support\Facades\Route;

Route::get('/quotations', [CustomerQuotationController::class, 'index'])
    ->middleware('auth:sanctum')
    ->name('quotations.index');

Route::get('/quotations/{reference}', [CustomerQuotationController::class, 'show'])
    ->name('quotations.show');

Route::get('/quotations/{reference}/pdf', [CustomerQuotationController::class, 'pdf'])
    ->name('quotations.pdf');

Route::middleware('throttle:customization-writes')->group(function () {
    Route::post('/quotations/{reference}/accept', [CustomerQuotationController::class, 'accept'])
        ->name('quotations.accept');

    Route::post('/quotations/{reference}/decline', [CustomerQuotationController::class, 'decline'])
        ->name('quotations.decline');

    Route::post('/quotations/{reference}/request-changes', [CustomerQuotationController::class, 'requestChanges'])
        ->name('quotations.request-changes');
});

Route::get('/orders', [CustomerOrderController::class, 'index'])
    ->middleware('auth:sanctum')
    ->name('orders.index');

Route::get('/orders/{reference}', [CustomerOrderController::class, 'show'])
    ->name('orders.show');

Route::get('/orders/{reference}/history', [CustomerOrderController::class, 'history'])
    ->name('orders.history');
