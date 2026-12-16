<?php

namespace App\Models;

use Database\Factories\BoatModelFactory;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class BoatModel extends Model
{
    /** @use HasFactory<BoatModelFactory> */
    use HasFactory;

    protected $fillable = [
        'boat_category_id',
        'name',
        'slug',
        'model_number',
        'description',
        'length',
        'width',
        'height',
        'measurement_unit',
        'material',
        'capacity',
        'engine_compatibility',
        'specifications',
        'thumbnail_path',
        'is_active',
        'is_published',
        'is_featured',
        'sort_order',
    ];

    protected function casts(): array
    {
        return [
            'length' => 'float',
            'width' => 'float',
            'height' => 'float',
            'specifications' => 'array',
            'is_active' => 'boolean',
            'is_published' => 'boolean',
            'is_featured' => 'boolean',
            'sort_order' => 'integer',
        ];
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(BoatCategory::class, 'boat_category_id');
    }

    public function images(): HasMany
    {
        return $this->hasMany(BoatModelImage::class)
            ->orderByDesc('is_primary')
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    public function assets(): HasMany
    {
        return $this->hasMany(BoatModelAsset::class)->orderByDesc('id');
    }

    public function activeAsset(): HasOne
    {
        return $this->hasOne(BoatModelAsset::class)
            ->where('is_active', true)
            ->latestOfMany();
    }

    public function customizationRequests(): HasMany
    {
        return $this->hasMany(CustomizationRequest::class);
    }

    public function customizationDrafts(): HasMany
    {
        return $this->hasMany(BoatCustomizationDraft::class);
    }

    public function designPatterns(): BelongsToMany
    {
        return $this->belongsToMany(DesignPattern::class, 'boat_model_design_patterns')
            ->withPivot('boat_model_asset_id')
            ->withTimestamps();
    }

    public function stickers(): BelongsToMany
    {
        return $this->belongsToMany(Sticker::class, 'boat_model_stickers')
            ->withPivot('boat_model_asset_id')
            ->withTimestamps();
    }

    public function pricingRules(): HasMany
    {
        return $this->hasMany(BoatPricingRule::class)->orderBy('sort_order')->orderBy('id');
    }

    public function quotations(): HasMany
    {
        return $this->hasMany(Quotation::class);
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    #[Scope]
    protected function publiclyVisible(Builder $query): Builder
    {
        return $query
            ->where('is_active', true)
            ->where('is_published', true)
            ->whereHas('category', fn (Builder $categoryQuery) => $categoryQuery->where('is_active', true));
    }

    #[Scope]
    protected function featured(Builder $query): Builder
    {
        return $query->where('is_featured', true);
    }

    #[Scope]
    protected function ordered(Builder $query): Builder
    {
        return $query->orderBy('sort_order')->orderBy('id');
    }

    #[Scope]
    protected function filterSearch(Builder $query, ?string $search): Builder
    {
        if ($search === null || trim($search) === '') {
            return $query;
        }

        $term = '%'.trim($search).'%';

        return $query->where(function (Builder $sub) use ($term) {
            $sub->where('name', 'like', $term)
                ->orWhere('model_number', 'like', $term);
        });
    }

    #[Scope]
    protected function filterCategory(Builder $query, ?string $categorySlug): Builder
    {
        if ($categorySlug === null || trim($categorySlug) === '') {
            return $query;
        }

        return $query->whereHas('category', function (Builder $sub) use ($categorySlug) {
            $sub->where('slug', trim($categorySlug));
        });
    }

    #[Scope]
    protected function filterSize(Builder $query, ?string $size): Builder
    {
        return match ($size) {
            'small' => $query->whereNotNull('length')->where('length', '<', 5.5),
            'medium' => $query->whereNotNull('length')->whereBetween('length', [5.5, 8.0]),
            'large' => $query->whereNotNull('length')->where('length', '>', 8.0),
            default => $query,
        };
    }
}
