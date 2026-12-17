<?php

use App\Http\Controllers\Api\V1\CustomerNotificationController;
use Illuminate\Support\Facades\Route;

Route::middleware('auth:sanctum')->prefix('notifications')->name('notifications.')->group(function () {
    Route::get('/', [CustomerNotificationController::class, 'index'])->name('index');
    Route::get('/unread-count', [CustomerNotificationController::class, 'unreadCount'])->name('unread-count');
    Route::post('/read-all', [CustomerNotificationController::class, 'markAllRead'])->name('read-all');
    Route::post('/{notification}/read', [CustomerNotificationController::class, 'markRead'])->name('read');
});
