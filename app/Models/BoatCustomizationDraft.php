<?php

namespace App\Models;

use App\Enums\CustomizationAssetType;
use Database\Factories\BoatCustomizationDraftFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BoatCustomizationDraft extends Model
{
    /** @use HasFactory<BoatCustomizationDraftFactory> */
    use HasFactory;

    protected $fillable = [
        'user_id',
        'customer_id',
        'boat_model_id',
        'boat_model_asset_id',
        'title',
        'configuration',
        'schema_version',
        'model_version',
        'access_token_hash',
        'expires_at',
    ];

    protected $hidden = [
        'access_token_hash',
    ];

    protected function casts(): array
    {
        return [
            'configuration' => 'array',
            'schema_version' => 'integer',
            'expires_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }

    public function boatModelAsset(): BelongsTo
    {
        return $this->belongsTo(BoatModelAsset::class);
    }

    public function assets(): HasMany
    {
        return $this->hasMany(CustomizationRequestAsset::class, 'draft_id');
    }

    public function customLogos(): HasMany
    {
        return $this->assets()->where('asset_type', CustomizationAssetType::CustomLogo->value);
    }

    public function isExpired(): bool
    {
        return $this->expires_at !== null && $this->expires_at->isPast();
    }
}
