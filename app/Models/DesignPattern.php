<?php

namespace App\Models;

use Database\Factories\DesignPatternFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class DesignPattern extends Model
{
    /** @use HasFactory<DesignPatternFactory> */
    use HasFactory;

    protected $fillable = [
        'name',
        'code',
        'description',
        'preview_image_path',
        'renderer_type',
        'mask_image_path',
        'renderer_config',
        'primary_default_color',
        'secondary_default_color',
        'accent_default_color',
        'customizable_channels',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'renderer_config' => 'array',
            'customizable_channels' => 'array',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function boatModels(): BelongsToMany
    {
        return $this->belongsToMany(BoatModel::class, 'boat_model_design_patterns')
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
