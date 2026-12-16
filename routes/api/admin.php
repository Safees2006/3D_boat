<?php

use App\Http\Controllers\Api\V1\Admin\AdminBoatCategoryController;
use App\Http\Controllers\Api\V1\Admin\AdminBoatDefaultConfigurationController;
use App\Http\Controllers\Api\V1\Admin\AdminBoatModelAssetController;
use App\Http\Controllers\Api\V1\Admin\AdminBoatModelController;
use App\Http\Controllers\Api\V1\Admin\AdminBoatPartController;
use App\Http\Controllers\Api\V1\Admin\AdminBoatPricingRuleController;
use App\Http\Controllers\Api\V1\Admin\AdminColorController;
use App\Http\Controllers\Api\V1\Admin\AdminCustomerController;
use App\Http\Controllers\Api\V1\Admin\AdminCustomizationRequestController;
use App\Http\Controllers\Api\V1\Admin\AdminDashboardController;
use App\Http\Controllers\Api\V1\Admin\AdminDesignPatternController;
use App\Http\Controllers\Api\V1\Admin\AdminNotificationController;
use App\Http\Controllers\Api\V1\Admin\AdminOrderController;
use App\Http\Controllers\Api\V1\Admin\AdminQuotationController;
use App\Http\Controllers\Api\V1\Admin\AdminStickerController;
use App\Http\Controllers\Api\V1\Admin\AdminUserController;
use Illuminate\Support\Facades\Route;

Route::prefix('admin')
    ->name('admin.')
    ->middleware(['auth:sanctum', 'admin.active', 'throttle:admin-api'])
    ->group(function () {
        Route::get('dashboard', [AdminDashboardController::class, 'index'])
            ->name('dashboard');

        // Customization Requests
        Route::get('customization-requests', [AdminCustomizationRequestController::class, 'index'])
            ->name('customization-requests.index');

        Route::get('customization-requests/{reference}', [AdminCustomizationRequestController::class, 'show'])
            ->name('customization-requests.show');

        Route::patch('customization-requests/{reference}/status', [AdminCustomizationRequestController::class, 'updateStatus'])
            ->name('customization-requests.status');

        Route::patch('customization-requests/{reference}/assignment', [AdminCustomizationRequestController::class, 'assignReviewer'])
            ->name('customization-requests.assignment');

        Route::get('customization-requests/{reference}/history', [AdminCustomizationRequestController::class, 'history'])
            ->name('customization-requests.history');

        Route::get('customization-requests/{reference}/notes', [AdminCustomizationRequestController::class, 'notes'])
            ->name('customization-requests.notes.index');

        Route::post('customization-requests/{reference}/notes', [AdminCustomizationRequestController::class, 'storeNote'])
            ->name('customization-requests.notes.store');

        // Customers
        Route::get('customers', [AdminCustomerController::class, 'index'])
            ->name('customers.index');

        Route::get('customers/{id}', [AdminCustomerController::class, 'show'])
            ->name('customers.show');

        Route::patch('customers/{id}', [AdminCustomerController::class, 'update'])
            ->name('customers.update');

        Route::get('customers/{id}/customization-requests', [AdminCustomerController::class, 'customizationRequests'])
            ->name('customers.requests');

        // Boat Management: Categories
        Route::get('boat-categories', [AdminBoatCategoryController::class, 'index'])
            ->name('boat-categories.index');
        Route::post('boat-categories', [AdminBoatCategoryController::class, 'store'])
            ->name('boat-categories.store');
        Route::get('boat-categories/{id}', [AdminBoatCategoryController::class, 'show'])
            ->name('boat-categories.show');
        Route::match(['put', 'patch'], 'boat-categories/{id}', [AdminBoatCategoryController::class, 'update'])
            ->name('boat-categories.update');
        Route::patch('boat-categories/{id}/status', [AdminBoatCategoryController::class, 'updateStatus'])
            ->name('boat-categories.status');
        Route::delete('boat-categories/{id}', [AdminBoatCategoryController::class, 'destroy'])
            ->name('boat-categories.destroy');

        // Boat Management: Boat Models
        Route::get('boat-models', [AdminBoatModelController::class, 'index'])
            ->name('boat-models.index');
        Route::post('boat-models', [AdminBoatModelController::class, 'store'])
            ->name('boat-models.store');
        Route::get('boat-models/{id}', [AdminBoatModelController::class, 'show'])
            ->name('boat-models.show');
        Route::match(['put', 'patch'], 'boat-models/{id}', [AdminBoatModelController::class, 'update'])
            ->name('boat-models.update');
        Route::patch('boat-models/{id}/status', [AdminBoatModelController::class, 'updateStatus'])
            ->name('boat-models.status');
        Route::patch('boat-models/{id}/publish', [AdminBoatModelController::class, 'updatePublish'])
            ->name('boat-models.publish');
        Route::get('boat-models/{id}/publish-check', [AdminBoatModelController::class, 'publishCheck'])
            ->name('boat-models.publish-check');
        Route::post('boat-models/{id}/images', [AdminBoatModelController::class, 'storeImages'])
            ->name('boat-models.images.store');
        Route::patch('boat-models/{id}/images/reorder', [AdminBoatModelController::class, 'reorderImages'])
            ->name('boat-models.images.reorder');
        Route::delete('boat-models/{id}/images/{imageId}', [AdminBoatModelController::class, 'destroyImage'])
            ->name('boat-models.images.destroy');
        Route::delete('boat-models/{id}', [AdminBoatModelController::class, 'destroy'])
            ->name('boat-models.destroy');

        // Boat Management: 3D Model Assets
        Route::get('boat-model-assets', [AdminBoatModelAssetController::class, 'index'])
            ->name('boat-model-assets.index');
        Route::post('boat-model-assets', [AdminBoatModelAssetController::class, 'store'])
            ->name('boat-model-assets.store');
        Route::get('boat-model-assets/{id}', [AdminBoatModelAssetController::class, 'show'])
            ->name('boat-model-assets.show');
        Route::match(['put', 'patch'], 'boat-model-assets/{id}', [AdminBoatModelAssetController::class, 'update'])
            ->name('boat-model-assets.update');
        Route::patch('boat-model-assets/{id}/activate', [AdminBoatModelAssetController::class, 'activate'])
            ->name('boat-model-assets.activate');
        Route::delete('boat-model-assets/{id}', [AdminBoatModelAssetController::class, 'destroy'])
            ->name('boat-model-assets.destroy');

        // Boat Management: Customizable Parts
        Route::get('boat-parts', [AdminBoatPartController::class, 'index'])
            ->name('boat-parts.index');
        Route::post('boat-parts', [AdminBoatPartController::class, 'store'])
            ->name('boat-parts.store');
        Route::post('boat-parts/seed-defaults', [AdminBoatPartController::class, 'seedDefaults'])
            ->name('boat-parts.seed-defaults');
        Route::get('boat-parts/{id}', [AdminBoatPartController::class, 'show'])
            ->name('boat-parts.show');
        Route::match(['put', 'patch'], 'boat-parts/{id}', [AdminBoatPartController::class, 'update'])
            ->name('boat-parts.update');
        Route::patch('boat-parts/{id}/status', [AdminBoatPartController::class, 'updateStatus'])
            ->name('boat-parts.status');
        Route::delete('boat-parts/{id}', [AdminBoatPartController::class, 'destroy'])
            ->name('boat-parts.destroy');

        // Boat Management: Colours
        Route::get('colors', [AdminColorController::class, 'index'])
            ->name('colors.index');
        Route::post('colors', [AdminColorController::class, 'store'])
            ->name('colors.store');
        Route::post('colors/assign-part', [AdminColorController::class, 'assignPart'])
            ->name('colors.assign-part');
        Route::get('colors/{id}', [AdminColorController::class, 'show'])
            ->name('colors.show');
        Route::match(['put', 'patch'], 'colors/{id}', [AdminColorController::class, 'update'])
            ->name('colors.update');
        Route::patch('colors/{id}/status', [AdminColorController::class, 'updateStatus'])
            ->name('colors.status');
        Route::delete('colors/{id}', [AdminColorController::class, 'destroy'])
            ->name('colors.destroy');

        // Boat Management: Design Patterns
        Route::get('design-patterns', [AdminDesignPatternController::class, 'index'])
            ->name('design-patterns.index');
        Route::post('design-patterns', [AdminDesignPatternController::class, 'store'])
            ->name('design-patterns.store');
        Route::get('design-patterns/{id}', [AdminDesignPatternController::class, 'show'])
            ->name('design-patterns.show');
        Route::match(['put', 'patch'], 'design-patterns/{id}', [AdminDesignPatternController::class, 'update'])
            ->name('design-patterns.update');
        Route::patch('design-patterns/{id}/status', [AdminDesignPatternController::class, 'updateStatus'])
            ->name('design-patterns.status');
        Route::post('design-patterns/{id}/compatibility', [AdminDesignPatternController::class, 'syncCompatibility'])
            ->name('design-patterns.compatibility');
        Route::delete('design-patterns/{id}', [AdminDesignPatternController::class, 'destroy'])
            ->name('design-patterns.destroy');

        // Boat Management: Stickers
        Route::get('stickers', [AdminStickerController::class, 'index'])
            ->name('stickers.index');
        Route::post('stickers', [AdminStickerController::class, 'store'])
            ->name('stickers.store');
        Route::get('stickers/{id}', [AdminStickerController::class, 'show'])
            ->name('stickers.show');
        Route::match(['put', 'patch'], 'stickers/{id}', [AdminStickerController::class, 'update'])
            ->name('stickers.update');
        Route::patch('stickers/{id}/status', [AdminStickerController::class, 'updateStatus'])
            ->name('stickers.status');
        Route::post('stickers/{id}/compatibility', [AdminStickerController::class, 'syncCompatibility'])
            ->name('stickers.compatibility');
        Route::delete('stickers/{id}', [AdminStickerController::class, 'destroy'])
            ->name('stickers.destroy');

        // Boat Management: Default Configurations
        Route::get('boat-default-configurations', [AdminBoatDefaultConfigurationController::class, 'index'])
            ->name('boat-default-configurations.index');
        Route::get('boat-default-configurations/{assetId}', [AdminBoatDefaultConfigurationController::class, 'show'])
            ->name('boat-default-configurations.show');
        Route::match(['post', 'put'], 'boat-default-configurations/{assetId}', [AdminBoatDefaultConfigurationController::class, 'upsert'])
            ->name('boat-default-configurations.upsert');
        Route::delete('boat-default-configurations/{assetId}', [AdminBoatDefaultConfigurationController::class, 'destroy'])
            ->name('boat-default-configurations.destroy');

        // Boat Pricing Rules
        Route::get('boat-pricing-rules', [AdminBoatPricingRuleController::class, 'index'])
            ->name('boat-pricing-rules.index');
        Route::post('boat-pricing-rules', [AdminBoatPricingRuleController::class, 'store'])
            ->name('boat-pricing-rules.store');
        Route::match(['put', 'patch'], 'boat-pricing-rules/{id}', [AdminBoatPricingRuleController::class, 'update'])
            ->name('boat-pricing-rules.update');
        Route::delete('boat-pricing-rules/{id}', [AdminBoatPricingRuleController::class, 'destroy'])
            ->name('boat-pricing-rules.destroy');

        // Admin Quotations
        Route::get('quotations', [AdminQuotationController::class, 'index'])
            ->name('quotations.index');
        Route::post('quotations', [AdminQuotationController::class, 'store'])
            ->name('quotations.store');
        Route::get('quotations/{id}', [AdminQuotationController::class, 'show'])
            ->name('quotations.show');
        Route::match(['put', 'patch'], 'quotations/{id}', [AdminQuotationController::class, 'update'])
            ->name('quotations.update');
        Route::post('quotations/{id}/send', [AdminQuotationController::class, 'send'])
            ->name('quotations.send');
        Route::post('quotations/{id}/revise', [AdminQuotationController::class, 'revise'])
            ->name('quotations.revise');
        Route::post('quotations/{id}/cancel', [AdminQuotationController::class, 'cancel'])
            ->name('quotations.cancel');
        Route::get('quotations/{id}/history', [AdminQuotationController::class, 'history'])
            ->name('quotations.history');
        Route::get('quotations/{id}/pdf', [AdminQuotationController::class, 'pdf'])
            ->name('quotations.pdf');
        Route::post('quotations/{id}/convert-to-order', [AdminQuotationController::class, 'convertToOrder'])
            ->name('quotations.convert-to-order');

        // Admin Orders
        Route::get('orders', [AdminOrderController::class, 'index'])
            ->name('orders.index');
        Route::get('orders/{id}', [AdminOrderController::class, 'show'])
            ->name('orders.show');
        Route::patch('orders/{id}/status', [AdminOrderController::class, 'updateStatus'])
            ->name('orders.status');
        Route::get('orders/{id}/history', [AdminOrderController::class, 'history'])
            ->name('orders.history');
        Route::post('orders/{id}/notes', [AdminOrderController::class, 'storeNote'])
            ->name('orders.notes.store');

        // System Users (all active Admins create & manage Admin accounts)
        Route::get('users', [AdminUserController::class, 'index'])
            ->name('users.index');

        Route::post('users', [AdminUserController::class, 'store'])
            ->name('users.store');

        Route::get('users/{id}', [AdminUserController::class, 'show'])
            ->name('users.show');

        Route::patch('users/{id}', [AdminUserController::class, 'update'])
            ->name('users.update');

        Route::patch('users/{id}/status', [AdminUserController::class, 'updateStatus'])
            ->name('users.status');

        // Notifications
        Route::get('notifications', [AdminNotificationController::class, 'index'])
            ->name('notifications.index');

        Route::patch('notifications/{id}/read', [AdminNotificationController::class, 'markAsRead'])
            ->name('notifications.read');

        Route::post('notifications/read-all', [AdminNotificationController::class, 'markAllAsRead'])
            ->name('notifications.read-all');
    });
