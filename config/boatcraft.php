<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Request, Quotation & Order Reference Number Prefixes
    |--------------------------------------------------------------------------
    */
    'reference_prefix' => env('BOATCRAFT_REFERENCE_PREFIX', 'BC'),
    'saved_design_prefix' => env('BOATCRAFT_SAVED_DESIGN_PREFIX', 'DES'),
    'quotation_prefix' => env('BOATCRAFT_QUOTATION_PREFIX', 'QT'),
    'order_prefix' => env('BOATCRAFT_ORDER_PREFIX', 'ORD'),

    /*
    |--------------------------------------------------------------------------
    | Pricing, Currency & Quotation Defaults
    |--------------------------------------------------------------------------
    */
    'default_currency' => strtoupper((string) env('BOATCRAFT_DEFAULT_CURRENCY', 'LKR')),
    'supported_currencies' => ['LKR', 'USD', 'EUR', 'GBP'],
    'default_tax_rate' => env('BOATCRAFT_DEFAULT_TAX_RATE') !== null && env('BOATCRAFT_DEFAULT_TAX_RATE') !== ''
        ? (string) env('BOATCRAFT_DEFAULT_TAX_RATE')
        : null,
    'default_quotation_validity_days' => (int) env('BOATCRAFT_QUOTATION_VALIDITY_DAYS', 14),

    /*
    |--------------------------------------------------------------------------
    | Draft, Temporary Asset & Mobile Session Expiration
    |--------------------------------------------------------------------------
    */
    'draft_expiration_days' => (int) env('BOATCRAFT_DRAFT_EXPIRATION_DAYS', 30),
    'temp_asset_expiration_hours' => (int) env('BOATCRAFT_TEMP_ASSET_EXPIRATION_HOURS', 24),
    'mobile_token_expiration_days' => (int) env('BOATCRAFT_MOBILE_TOKEN_EXPIRATION_DAYS', 30),
    'mobile_webview_code_ttl_seconds' => (int) env('BOATCRAFT_MOBILE_WEBVIEW_CODE_TTL_SECONDS', 60),

    /*
    |--------------------------------------------------------------------------
    | Upload Validation Limits
    |--------------------------------------------------------------------------
    */
    'max_logo_size_kb' => 5120,
    'max_preview_size_kb' => 8192,
    'max_image_dimension_px' => 4096,
    'min_image_dimension_px' => 16,
    'max_glb_size_kb' => (int) env('BOATCRAFT_MAX_GLB_SIZE_KB', 25600),
    'max_glb_meshes' => 256,
    'max_glb_materials' => 256,
    'asset_storage_disk' => 'local',

    /*
    |--------------------------------------------------------------------------
    | Initial Admin Seed Configuration (No hardcoded fallback secret)
    |--------------------------------------------------------------------------
    */
    'admin' => [
        'name' => env('BOATCRAFT_ADMIN_NAME', 'BoatCraft Admin'),
        'email' => env('BOATCRAFT_ADMIN_EMAIL'),
        'password' => env('BOATCRAFT_ADMIN_PASSWORD'),
        'phone_number' => env('BOATCRAFT_ADMIN_PHONE'),
    ],
];
