<?php

namespace App\Models;

use Database\Factories\BoatModelAssetFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BoatModelAsset extends Model
{
    /** @use HasFactory<BoatModelAssetFactory> */
    use HasFactory;

    protected $fillable = [
        'boat_model_id',
        'asset_version',
        'glb_path',
        'customization_schema',
        'is_active',
        'notes',
    ];

    protected function casts(): array
    {
        return [
            'customization_schema' => 'array',
            'is_active' => 'boolean',
        ];
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }

    #[Scope]
    protected function active(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }
}
