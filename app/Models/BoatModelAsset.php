<?php

namespace App\Models;

use Database\Factories\BoatModelAssetFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class BoatModelAsset extends Model
{
    /** @use HasFactory<BoatModelAssetFactory> */
    use HasFactory;

    protected $fillable = [
        'boat_model_id',
        'uploaded_by',
        'asset_version',
        'glb_path',
        'file_size',
        'orientation',
        'scale',
        'customization_schema',
        'inspection_metadata',
        'is_active',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
            'orientation' => 'array',
            'scale' => 'float',
            'customization_schema' => 'array',
            'inspection_metadata' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }

    public function uploader(): BelongsTo
    {
        return $this->belongsTo(User::class, 'uploaded_by');
    }

    public function customizationRequests(): HasMany
    {
        return $this->hasMany(CustomizationRequest::class);
    }

    public function customizationDrafts(): HasMany
    {
        return $this->hasMany(BoatCustomizationDraft::class);
    }

    public function parts(): HasMany
    {
        return $this->hasMany(BoatPart::class, 'boat_model_asset_id')->orderBy('sort_order')->orderBy('id');
    }

    public function defaultConfiguration(): HasOne
    {
        return $this->hasOne(BoatDefaultConfiguration::class, 'boat_model_asset_id');
    }

    #[Scope]
    protected function active(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
