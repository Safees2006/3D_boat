<?php

use App\Http\Controllers\Api\V1\CustomizationAssetController;
use App\Http\Controllers\Api\V1\CustomizationDraftController;
use App\Http\Controllers\Api\V1\CustomizationRequestController;
use App\Http\Controllers\Customer\BoatCatalogueController;
use App\Http\Controllers\Customer\BoatConfiguratorController;
use App\Http\Controllers\Customer\BoatCustomizationController;
use App\Http\Controllers\Customer\BoatCustomizationReviewController;
use App\Http\Controllers\Customer\CustomerOrderController;
use App\Http\Controllers\Customer\CustomerQuotationController;
use App\Http\Controllers\Customer\CustomizationAssetAccessController;
use App\Http\Controllers\Customer\CustomizationRequestConfirmationController;
use App\Http\Controllers\Customer\HomeController;
use App\Http\Controllers\Customer\MobileBoatCustomizationController;
use App\Http\Controllers\Customer\SavedDesignsController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Customer Routes
|--------------------------------------------------------------------------
|
| Customer-facing Inertia web routes for browsing the boat catalogue,
| customizing boats in 3D, reviewing configurations, managing saved
| drafts, and submitting customization requests.
|
*/

Route::get('/', HomeController::class)->name('home');

Route::get('/boats', [BoatCatalogueController::class, 'index'])
    ->name('boats.index');

Route::get('/boats/{slug}', [BoatCatalogueController::class, 'show'])
    ->name('boats.show');

Route::get('/boats/{slug}/customize', BoatCustomizationController::class)
    ->name('boats.customize');

Route::get('/boats/{slug}/customize/review', BoatCustomizationReviewController::class)
    ->name('boats.customize.review');

Route::get('/saved-designs', SavedDesignsController::class)
    ->name('saved-designs.index');

Route::get('/customization-requests/{reference}/confirmation', [CustomizationRequestConfirmationController::class, 'show'])
    ->name('customization-requests.confirmation');

Route::get('/customization-requests/{reference}/pdf', [CustomizationRequestConfirmationController::class, 'pdf'])
    ->name('customization-requests.pdf');

// Customer Quotations & Order Tracking
Route::get('/quotations/{reference}', [CustomerQuotationController::class, 'show'])
    ->name('customer.quotations.show');
Route::get('/quotations/{reference}/pdf', [CustomerQuotationController::class, 'pdf'])
    ->name('customer.quotations.pdf');
Route::middleware('throttle:customization-writes')->group(function () {
    Route::post('/quotations/{reference}/accept', [CustomerQuotationController::class, 'accept'])
        ->name('customer.quotations.accept');
    Route::post('/quotations/{reference}/decline', [CustomerQuotationController::class, 'decline'])
        ->name('customer.quotations.decline');
    Route::post('/quotations/{reference}/request-changes', [CustomerQuotationController::class, 'requestChanges'])
        ->name('customer.quotations.request-changes');
});
Route::get('/orders/{reference}', [CustomerOrderController::class, 'show'])
    ->name('customer.orders.show');

Route::get('/customization-assets/{uuid}', [CustomizationAssetAccessController::class, 'show'])
    ->name('customization-assets.show');

Route::get('/customization-assets/{uuid}/signed', [CustomizationAssetAccessController::class, 'signed'])
    ->middleware('signed')
    ->name('customization-assets.signed');

Route::prefix('web')->name('web.')->group(function () {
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

    Route::delete('/customization-drafts/{draft}', [CustomizationDraftController::class, 'destroy'])
        ->name('customization-drafts.destroy');
});

Route::get('/boat-configurator', BoatConfiguratorController::class)
    ->name('boat-configurator');

// Mobile WebView 3D Configurator & Scoped Session Launch
Route::prefix('mobile')->name('mobile.')->group(function () {
    Route::get('/webview-launch', [MobileBoatCustomizationController::class, 'launch'])
        ->name('webview-launch');
    Route::get('/boats/{slug}/customize', [MobileBoatCustomizationController::class, 'show'])
        ->name('boats.customize');
});
