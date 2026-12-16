<?php

namespace App\Models;

use App\Enums\PricingRuleCategory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class BoatPricingRule extends Model
{
    protected $fillable = [
        'boat_model_id',
        'category',
        'code',
        'name',
        'description',
        'charge_type',
        'currency',
        'unit_price',
        'is_free',
        'is_optional',
        'condition_meta',
        'sort_order',
        'is_active',
        'created_by',
        'updated_by',
    ];

    protected function casts(): array
    {
        return [
            'category' => PricingRuleCategory::class,
            'unit_price' => 'decimal:2',
            'is_free' => 'boolean',
            'is_optional' => 'boolean',
            'condition_meta' => 'array',
            'sort_order' => 'integer',
            'is_active' => 'boolean',
        ];
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function quotationItems(): HasMany
    {
        return $this->hasMany(QuotationItem::class, 'pricing_rule_id');
    }
}
