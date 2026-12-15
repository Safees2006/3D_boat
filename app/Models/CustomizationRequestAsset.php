<?php

namespace App\Models;

use App\Enums\CustomizationAssetType;
use Database\Factories\CustomizationRequestAssetFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomizationRequestAsset extends Model
{
    /** @use HasFactory<CustomizationRequestAssetFactory> */
    use HasFactory;

    protected $fillable = [
        'uuid',
        'user_id',
        'draft_id',
        'customization_request_id',
        'asset_type',
        'storage_disk',
        'storage_path',
        'mime_type',
        'file_size',
        'width',
        'height',
        'preview_angle',
        'access_token_hash',
        'expires_at',
    ];

    protected $hidden = [
        'storage_path',
        'access_token_hash',
    ];

    protected function casts(): array
    {
        return [
            'asset_type' => CustomizationAssetType::class,
            'file_size' => 'integer',
            'width' => 'integer',
            'height' => 'integer',
            'expires_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function draft(): BelongsTo
    {
        return $this->belongsTo(BoatCustomizationDraft::class, 'draft_id');
    }

    public function customizationRequest(): BelongsTo
    {
        return $this->belongsTo(CustomizationRequest::class);
    }
}
