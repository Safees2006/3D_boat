<?php

use App\Http\Controllers\Api\V1\BoatCategoryController;
use App\Http\Controllers\Api\V1\BoatModelController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth:sanctum', 'admin.active', 'throttle:catalogue-api'])->group(function () {
    Route::get('/boat-categories', [BoatCategoryController::class, 'index'])
        ->name('boat-categories.index');

    Route::get('/boat-models', [BoatModelController::class, 'index'])
        ->name('boat-models.index');

    Route::get('/boat-models/{slug}', [BoatModelController::class, 'show'])
        ->name('boat-models.show');

    Route::get('/boat-models/{slug}/customization-options', [BoatModelController::class, 'customizationOptions'])
        ->name('boat-models.customization-options');

    Route::get('/boat-models/{slug}/default-configuration', [BoatModelController::class, 'defaultConfiguration'])
        ->name('boat-models.default-configuration');

    Route::get('/boat-models/{slug}/design-patterns', [BoatModelController::class, 'designPatterns'])
        ->name('boat-models.design-patterns');

    Route::get('/boat-models/{slug}/stickers', [BoatModelController::class, 'stickers'])
        ->name('boat-models.stickers');
});
