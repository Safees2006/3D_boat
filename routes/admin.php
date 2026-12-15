<?php

use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Administration Routes
|--------------------------------------------------------------------------
|
| Administration dashboard Inertia web routes (boat models, 3D assets,
| materials, accessories, and customization request management).
|
| Role-based authorization middleware and admin routes will be added
| incrementally in subsequent phases.
|
*/

Route::prefix('admin')
    ->name('admin.')
    ->middleware(['auth'])
    ->group(function () {
        // Admin module routes will be registered here.
    });
