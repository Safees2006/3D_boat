<?php

namespace App\Models;

use Database\Factories\BoatPartFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class BoatPart extends Model
{
    /** @use HasFactory<BoatPartFactory> */
    use HasFactory;

    protected $fillable = [
        'boat_model_asset_id',
        'part_key',
        'display_name',
        'mesh_names',
        'material_names',
        'default_color',
        'allow_custom_hex',
        'is_customizable',
        'sort_order',
        'is_active',
    ];

    protected function casts(): array
    {
        return [
            'mesh_names' => 'array',
            'material_names' => 'array',
            'allow_custom_hex' => 'boolean',
            'is_customizable' => 'boolean',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function asset(): BelongsTo
    {
        return $this->belongsTo(BoatModelAsset::class, 'boat_model_asset_id');
    }

    public function colors(): BelongsToMany
    {
        return $this->belongsToMany(Color::class, 'boat_part_colors')
            ->orderBy('sort_order')
            ->orderBy('id');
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
