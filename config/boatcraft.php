<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Request Reference Number Prefix
    |--------------------------------------------------------------------------
    */
    'reference_prefix' => env('BOATCRAFT_REFERENCE_PREFIX', 'BC'),

    /*
    |--------------------------------------------------------------------------
    | Draft & Temporary Asset Expiration
    |--------------------------------------------------------------------------
    */
    'draft_expiration_days' => (int) env('BOATCRAFT_DRAFT_EXPIRATION_DAYS', 30),
    'temp_asset_expiration_hours' => (int) env('BOATCRAFT_TEMP_ASSET_EXPIRATION_HOURS', 24),

    /*
    |--------------------------------------------------------------------------
    | Upload Validation Limits
    |--------------------------------------------------------------------------
    */
    'max_logo_size_kb' => 5120,
    'max_preview_size_kb' => 8192,
    'max_image_dimension_px' => 4096,
    'min_image_dimension_px' => 16,
    'asset_storage_disk' => 'local',
];
