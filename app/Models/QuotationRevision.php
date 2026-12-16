<?php

namespace App\Models;

use App\Enums\DiscountType;
use App\Enums\QuotationStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;

class QuotationRevision extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'quotation_id',
        'revision_number',
        'status',
        'currency',
        'quotation_date',
        'valid_until',
        'estimated_completion_date',
        'customer_snapshot',
        'boat_snapshot',
        'configuration',
        'boat_model_asset_id',
        'model_version',
        'items_snapshot',
        'subtotal',
        'discount_type',
        'discount_value',
        'discount_amount',
        'tax_rate',
        'tax_amount',
        'grand_total',
        'terms_and_conditions',
        'customer_notes',
        'revision_reason',
        'is_superseded',
        'created_by',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'revision_number' => 'integer',
            'status' => QuotationStatus::class,
            'quotation_date' => 'date',
            'valid_until' => 'date',
            'estimated_completion_date' => 'date',
            'customer_snapshot' => 'array',
            'boat_snapshot' => 'array',
            'configuration' => 'array',
            'items_snapshot' => 'array',
            'subtotal' => 'decimal:2',
            'discount_type' => DiscountType::class,
            'discount_value' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_rate' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'grand_total' => 'decimal:2',
            'is_superseded' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class);
    }

    public function boatModelAsset(): BelongsTo
    {
        return $this->belongsTo(BoatModelAsset::class);
    }

    public function acceptance(): HasOne
    {
        return $this->hasOne(QuotationAcceptance::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
