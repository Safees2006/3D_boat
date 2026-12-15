<?php

namespace App\Models;

use Database\Factories\BoatModelImageFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BoatModelImage extends Model
{
    /** @use HasFactory<BoatModelImageFactory> */
    use HasFactory;

    protected $fillable = [
        'boat_model_id',
        'image_path',
        'alt_text',
        'is_primary',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'is_primary' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }
}
