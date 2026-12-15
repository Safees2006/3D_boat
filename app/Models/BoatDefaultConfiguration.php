<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BoatDefaultConfiguration extends Model
{
    protected $fillable = [
        'boat_model_id',
        'boat_model_asset_id',
        'configuration',
        'default_camera_view',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'configuration' => 'array',
        ];
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }

    public function asset(): BelongsTo
    {
        return $this->belongsTo(BoatModelAsset::class, 'boat_model_asset_id');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }
}
