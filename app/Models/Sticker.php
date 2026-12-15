<?php

namespace App\Models;

use Database\Factories\StickerFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Sticker extends Model
{
    /** @use HasFactory<StickerFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'code',
        'category',
        'image_path',
        'default_scale',
        'default_rotation',
        'supports_color_customization',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'default_scale' => 'float',
            'default_rotation' => 'integer',
            'supports_color_customization' => 'boolean',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function boatModels(): BelongsToMany
    {
        return $this->belongsToMany(BoatModel::class, 'boat_model_stickers')
            ->withPivot('boat_model_asset_id')
            ->withTimestamps();
    }

    #[Scope]
    protected function active(Builder $query): Builder
    {
        return $query->where('is_active', true);
    }

    #[Scope]
    protected function ordered(Builder $query): Builder
    {
        return $query->orderBy('sort_order')->orderBy('id');
    }
}
