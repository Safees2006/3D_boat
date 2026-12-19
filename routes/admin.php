<?php

use App\Http\Controllers\Admin\AdminBoatCategoryController;
use App\Http\Controllers\Admin\AdminBoatDefaultConfigurationController;
use App\Http\Controllers\Admin\AdminBoatModelAssetController;
use App\Http\Controllers\Admin\AdminBoatModelController;
use App\Http\Controllers\Admin\AdminBoatPartController;
use App\Http\Controllers\Admin\AdminBoatPricingRuleController;
use App\Http\Controllers\Admin\AdminColorController;
use App\Http\Controllers\Admin\AdminCustomerController;
use App\Http\Controllers\Admin\AdminCustomizationRequestController;
use App\Http\Controllers\Admin\AdminDashboardController;
use App\Http\Controllers\Admin\AdminDesignPatternController;
use App\Http\Controllers\Admin\AdminLogoController;
use App\Http\Controllers\Admin\AdminNotificationController;
use App\Http\Controllers\Admin\AdminOrderController;
use App\Http\Controllers\Admin\AdminProfileController;
use App\Http\Controllers\Admin\AdminQuotationController;
use App\Http\Controllers\Admin\AdminSavedDesignController;
use App\Http\Controllers\Admin\AdminStickerController;
use App\Http\Controllers\Admin\AdminStudioController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Admin\Auth\AdminAuthenticatedSessionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Administration Web Routes (/admin/*)
|--------------------------------------------------------------------------
*/

Route::prefix('admin')->name('admin.')->group(function () {
    Route::get('/', fn () => redirect()->route('admin.dashboard'))->name('root');

    Route::get('login', [AdminAuthenticatedSessionController::class, 'create'])
        ->name('login');
    Route::post('login', [AdminAuthenticatedSessionController::class, 'store'])
        ->name('login.store');

    Route::middleware(['auth', 'admin.active'])->group(function () {
        Route::post('logout', [AdminAuthenticatedSessionController::class, 'destroy'])
            ->name('logout');

        Route::get('dashboard', AdminDashboardController::class)
            ->name('dashboard');

        // Boat Customization Studio (New Customization & Edit Saved Design)
        Route::get('studio', [AdminStudioController::class, 'index'])
            ->name('studio.index');
        Route::post('studio/save', [AdminStudioController::class, 'saveDesign'])
            ->name('studio.save');
        Route::post('studio/logos', [AdminStudioController::class, 'uploadLogo'])
            ->name('studio.logos.store');
        Route::post('studio/export/pdf', [AdminStudioController::class, 'exportPdf'])
            ->name('studio.export.pdf');
        Route::post('studio/export/zip', [AdminStudioController::class, 'exportZip'])
            ->name('studio.export.zip');

        // Saved Designs
        Route::get('saved-designs', [AdminSavedDesignController::class, 'index'])
            ->name('saved-designs.index');
        Route::get('saved-designs/{id}', [AdminSavedDesignController::class, 'show'])
            ->name('saved-designs.show');
        Route::patch('saved-designs/{id}', [AdminSavedDesignController::class, 'update'])
            ->name('saved-designs.update');
        Route::post('saved-designs/{id}/duplicate', [AdminSavedDesignController::class, 'duplicate'])
            ->name('saved-designs.duplicate');
        Route::post('saved-designs/{id}/archive', [AdminSavedDesignController::class, 'archive'])
            ->name('saved-designs.archive');
        Route::post('saved-designs/{id}/restore', [AdminSavedDesignController::class, 'restore'])
            ->name('saved-designs.restore');
        Route::get('saved-designs/{id}/export/json', [AdminSavedDesignController::class, 'exportJson'])
            ->name('saved-designs.export.json');
        Route::get('saved-designs/{id}/export/pdf', [AdminSavedDesignController::class, 'exportPdf'])
            ->name('saved-designs.export.pdf');
        Route::match(['get', 'post'], 'saved-designs/{id}/export/zip', [AdminSavedDesignController::class, 'exportZip'])
            ->name('saved-designs.export.zip');
        Route::get('saved-designs/{id}/assets/{uuid}', [AdminSavedDesignController::class, 'streamAsset'])
            ->name('saved-designs.asset-preview');

        // Customization Requests
        Route::get('customization-requests', [AdminCustomizationRequestController::class, 'index'])
            ->name('customization-requests.index');

        Route::get('customization-requests/export', [AdminCustomizationRequestController::class, 'exportCsv'])
            ->name('customization-requests.export');

        Route::get('customization-requests/{reference}', [AdminCustomizationRequestController::class, 'show'])
            ->name('customization-requests.show');

        Route::patch('customization-requests/{reference}/status', [AdminCustomizationRequestController::class, 'updateStatus'])
            ->name('customization-requests.status');

        Route::patch('customization-requests/{reference}/assignment', [AdminCustomizationRequestController::class, 'assignReviewer'])
            ->name('customization-requests.assignment');

        Route::post('customization-requests/{reference}/notes', [AdminCustomizationRequestController::class, 'storeNote'])
            ->name('customization-requests.notes.store');

        Route::patch('customization-requests/{reference}/notes/{note}', [AdminCustomizationRequestController::class, 'updateNote'])
            ->name('customization-requests.notes.update');

        Route::get('customization-requests/{reference}/pdf', [AdminCustomizationRequestController::class, 'downloadPdf'])
            ->name('customization-requests.pdf');

        Route::get('customization-requests/{reference}/assets/{uuid}', [AdminCustomizationRequestController::class, 'streamAsset'])
            ->name('customization-requests.asset-preview');

        Route::get('customization-requests/{reference}/assets/{uuid}/download', [AdminCustomizationRequestController::class, 'downloadAsset'])
            ->name('customization-requests.asset-download');

        // Customers
        Route::get('customers', [AdminCustomerController::class, 'index'])
            ->name('customers.index');

        Route::post('customers', [AdminCustomerController::class, 'store'])
            ->name('customers.store');

        Route::get('customers/{id}', [AdminCustomerController::class, 'show'])
            ->name('customers.show');

        Route::patch('customers/{id}', [AdminCustomerController::class, 'update'])
            ->name('customers.update');

        Route::delete('customers/{id}', [AdminCustomerController::class, 'destroy'])
            ->name('customers.destroy');

        // Boat Management: Categories
        Route::get('boat-categories', [AdminBoatCategoryController::class, 'index'])
            ->name('boat-categories.index');
        Route::post('boat-categories', [AdminBoatCategoryController::class, 'store'])
            ->name('boat-categories.store');
        Route::patch('boat-categories/{id}', [AdminBoatCategoryController::class, 'update'])
            ->name('boat-categories.update');
        Route::patch('boat-categories/{id}/status', [AdminBoatCategoryController::class, 'updateStatus'])
            ->name('boat-categories.status');
        Route::delete('boat-categories/{id}', [AdminBoatCategoryController::class, 'destroy'])
            ->name('boat-categories.destroy');

        // Boat Management: Boat Models
        Route::get('boat-models', [AdminBoatModelController::class, 'index'])
            ->name('boat-models.index');
        Route::get('boat-models/{id}', [AdminBoatModelController::class, 'show'])
            ->name('boat-models.show');
        Route::post('boat-models', [AdminBoatModelController::class, 'store'])
            ->name('boat-models.store');
        Route::patch('boat-models/{id}', [AdminBoatModelController::class, 'update'])
            ->name('boat-models.update');
        Route::patch('boat-models/{id}/status', [AdminBoatModelController::class, 'updateStatus'])
            ->name('boat-models.status');
        Route::patch('boat-models/{id}/publish', [AdminBoatModelController::class, 'updatePublish'])
            ->name('boat-models.publish');
        Route::post('boat-models/{id}/images', [AdminBoatModelController::class, 'storeImages'])
            ->name('boat-models.images.store');
        Route::patch('boat-models/{id}/images/reorder', [AdminBoatModelController::class, 'reorderImages'])
            ->name('boat-models.images.reorder');
        Route::delete('boat-models/{id}/images/{imageId}', [AdminBoatModelController::class, 'destroyImage'])
            ->name('boat-models.images.destroy');
        Route::delete('boat-models/{id}', [AdminBoatModelController::class, 'destroy'])
            ->name('boat-models.destroy');

        // Boat Management: 3D Models
        Route::get('3d-models', [AdminBoatModelAssetController::class, 'index'])
            ->name('3d-models.index');
        Route::get('3d-models/{id}', [AdminBoatModelAssetController::class, 'show'])
            ->name('3d-models.show');
        Route::post('3d-models', [AdminBoatModelAssetController::class, 'store'])
            ->name('3d-models.store');
        Route::patch('3d-models/{id}', [AdminBoatModelAssetController::class, 'update'])
            ->name('3d-models.update');
        Route::patch('3d-models/{id}/activate', [AdminBoatModelAssetController::class, 'activate'])
            ->name('3d-models.activate');
        Route::delete('3d-models/{id}', [AdminBoatModelAssetController::class, 'destroy'])
            ->name('3d-models.destroy');

        // Boat Management: Customizable Parts
        Route::get('customizable-parts', [AdminBoatPartController::class, 'index'])
            ->name('customizable-parts.index');
        Route::post('customizable-parts', [AdminBoatPartController::class, 'store'])
            ->name('customizable-parts.store');
        Route::post('customizable-parts/seed-defaults', [AdminBoatPartController::class, 'seedDefaults'])
            ->name('customizable-parts.seed-defaults');
        Route::patch('customizable-parts/{id}', [AdminBoatPartController::class, 'update'])
            ->name('customizable-parts.update');
        Route::patch('customizable-parts/{id}/status', [AdminBoatPartController::class, 'updateStatus'])
            ->name('customizable-parts.status');
        Route::delete('customizable-parts/{id}', [AdminBoatPartController::class, 'destroy'])
            ->name('customizable-parts.destroy');

        // Boat Management: Colours
        Route::get('colours', [AdminColorController::class, 'index'])
            ->name('colours.index');
        Route::post('colours', [AdminColorController::class, 'store'])
            ->name('colours.store');
        Route::post('colours/assign-part', [AdminColorController::class, 'assignPart'])
            ->name('colours.assign-part');
        Route::patch('colours/{id}', [AdminColorController::class, 'update'])
            ->name('colours.update');
        Route::patch('colours/{id}/status', [AdminColorController::class, 'updateStatus'])
            ->name('colours.status');
        Route::delete('colours/{id}', [AdminColorController::class, 'destroy'])
            ->name('colours.destroy');

        // Boat Management: Design Patterns
        Route::get('design-patterns', [AdminDesignPatternController::class, 'index'])
            ->name('design-patterns.index');
        Route::post('design-patterns', [AdminDesignPatternController::class, 'store'])
            ->name('design-patterns.store');
        Route::post('design-patterns/seed-templates', [AdminDesignPatternController::class, 'seedTemplates'])
            ->name('design-patterns.seed-templates');
        Route::patch('design-patterns/{id}', [AdminDesignPatternController::class, 'update'])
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
        Route::post('stickers/seed-defaults', [AdminStickerController::class, 'seedDefaults'])
            ->name('stickers.seed-defaults');
        Route::patch('stickers/{id}', [AdminStickerController::class, 'update'])
            ->name('stickers.update');
        Route::patch('stickers/{id}/status', [AdminStickerController::class, 'updateStatus'])
            ->name('stickers.status');
        Route::post('stickers/{id}/compatibility', [AdminStickerController::class, 'syncCompatibility'])
            ->name('stickers.compatibility');
        Route::delete('stickers/{id}', [AdminStickerController::class, 'destroy'])
            ->name('stickers.destroy');

        // Boat Management: Default Configurations
        Route::get('default-configurations/{assetId?}', [AdminBoatDefaultConfigurationController::class, 'show'])
            ->name('default-configurations.show');
        Route::put('default-configurations/{assetId}', [AdminBoatDefaultConfigurationController::class, 'upsert'])
            ->name('default-configurations.upsert');
        Route::delete('default-configurations/{assetId}', [AdminBoatDefaultConfigurationController::class, 'destroy'])
            ->name('default-configurations.destroy');

        // Boat Management: Logos
        Route::get('logos', [AdminLogoController::class, 'index'])
            ->name('logos.index');
        Route::post('logos', [AdminLogoController::class, 'store'])
            ->name('logos.store');
        Route::patch('logos/{id}', [AdminLogoController::class, 'update'])
            ->name('logos.update');
        Route::patch('logos/{id}/status', [AdminLogoController::class, 'updateStatus'])
            ->name('logos.status');
        Route::delete('logos/{id}', [AdminLogoController::class, 'destroy'])
            ->name('logos.destroy');
        Route::get('logos/{uuid}/file', [AdminLogoController::class, 'streamFile'])
            ->name('logos.file');

        // Sales & Pricing: Boat Pricing Rules
        Route::get('pricing-rules', [AdminBoatPricingRuleController::class, 'index'])
            ->name('pricing-rules.index');
        Route::post('pricing-rules', [AdminBoatPricingRuleController::class, 'store'])
            ->name('pricing-rules.store');
        Route::patch('pricing-rules/{id}', [AdminBoatPricingRuleController::class, 'update'])
            ->name('pricing-rules.update');
        Route::delete('pricing-rules/{id}', [AdminBoatPricingRuleController::class, 'destroy'])
            ->name('pricing-rules.destroy');

        // Sales: Quotations
        Route::get('quotations', [AdminQuotationController::class, 'index'])
            ->name('quotations.index');
        Route::get('quotations/create/{reference}', [AdminQuotationController::class, 'create'])
            ->name('quotations.create');
        Route::post('quotations', [AdminQuotationController::class, 'store'])
            ->name('quotations.store');
        Route::get('quotations/{id}', [AdminQuotationController::class, 'show'])
            ->name('quotations.show');
        Route::patch('quotations/{id}', [AdminQuotationController::class, 'update'])
            ->name('quotations.update');
        Route::post('quotations/{id}/send', [AdminQuotationController::class, 'send'])
            ->name('quotations.send');
        Route::post('quotations/{id}/share-link', [AdminQuotationController::class, 'regenerateLink'])
            ->name('quotations.share-link');
        Route::post('quotations/{id}/revise', [AdminQuotationController::class, 'revise'])
            ->name('quotations.revise');
        Route::post('quotations/{id}/cancel', [AdminQuotationController::class, 'cancel'])
            ->name('quotations.cancel');
        Route::get('quotations/{id}/pdf', [AdminQuotationController::class, 'pdf'])
            ->name('quotations.pdf');
        Route::post('quotations/{id}/convert-to-order', [AdminQuotationController::class, 'convertToOrder'])
            ->name('quotations.convert-to-order');

        // Sales: Orders
        Route::get('orders', [AdminOrderController::class, 'index'])
            ->name('orders.index');
        Route::get('orders/create', [AdminOrderController::class, 'create'])
            ->name('orders.create');
        Route::post('orders', [AdminOrderController::class, 'store'])
            ->name('orders.store');
        Route::get('orders/{id}', [AdminOrderController::class, 'show'])
            ->name('orders.show');
        Route::patch('orders/{id}/status', [AdminOrderController::class, 'updateStatus'])
            ->name('orders.status');
        Route::patch('orders/{id}/payment', [AdminOrderController::class, 'updatePayment'])
            ->name('orders.payment');
        Route::post('orders/{id}/notes', [AdminOrderController::class, 'storeNote'])
            ->name('orders.notes.store');
        Route::post('orders/{id}/tracking-link', [AdminOrderController::class, 'regenerateTrackingLink'])
            ->name('orders.tracking-link');

        // System Users (all active Admins manage Admin accounts)
        Route::get('users', [AdminUserController::class, 'index'])
            ->name('users.index');

        Route::post('users', [AdminUserController::class, 'store'])
            ->name('users.store');

        Route::patch('users/{id}', [AdminUserController::class, 'update'])
            ->name('users.update');

        Route::patch('users/{id}/status', [AdminUserController::class, 'updateStatus'])
            ->name('users.status');

        // Profile & Settings
        Route::get('profile', [AdminProfileController::class, 'show'])
            ->name('profile');
        Route::patch('profile', [AdminProfileController::class, 'updateProfile'])
            ->name('profile.update');
        Route::put('profile/password', [AdminProfileController::class, 'updatePassword'])
            ->name('profile.password');
        Route::get('settings', [AdminProfileController::class, 'show'])
            ->name('settings');

        // Admin Notifications
        Route::patch('notifications/{id}/read', [AdminNotificationController::class, 'markAsRead'])
            ->name('notifications.read');
        Route::post('notifications/read-all', [AdminNotificationController::class, 'markAllAsRead'])
            ->name('notifications.read-all');
    });
});
