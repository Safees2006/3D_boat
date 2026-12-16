<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuotationItem extends Model
{
    protected $fillable = [
        'quotation_id',
        'pricing_rule_id',
        'item_type',
        'description',
        'quantity',
        'unit_rate',
        'amount',
        'sort_order',
        'is_manual',
    ];

    protected function casts(): array
    {
        return [
            'quantity' => 'decimal:2',
            'unit_rate' => 'decimal:2',
            'amount' => 'decimal:2',
            'sort_order' => 'integer',
            'is_manual' => 'boolean',
        ];
    }

    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class);
    }

    public function pricingRule(): BelongsTo
    {
        return $this->belongsTo(BoatPricingRule::class, 'pricing_rule_id');
    }
}
