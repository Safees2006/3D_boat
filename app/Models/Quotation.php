<?php

namespace App\Models;

use App\Enums\DiscountType;
use App\Enums\QuotationStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class Quotation extends Model
{
    protected $fillable = [
        'quotation_number',
        'customization_request_id',
        'customer_id',
        'user_id',
        'boat_model_id',
        'boat_model_asset_id',
        'model_version',
        'schema_version',
        'current_revision_number',
        'status',
        'currency',
        'quotation_date',
        'valid_until',
        'estimated_completion_date',
        'subtotal',
        'discount_type',
        'discount_value',
        'discount_amount',
        'tax_rate',
        'tax_amount',
        'grand_total',
        'configuration',
        'customer_snapshot',
        'boat_snapshot',
        'terms_and_conditions',
        'customer_notes',
        'private_notes',
        'access_token_hash',
        'issued_at',
        'accepted_at',
        'declined_at',
        'expired_at',
        'cancelled_at',
        'converted_at',
        'created_by',
        'updated_by',
    ];

    protected $hidden = [
        'access_token_hash',
    ];

    protected function casts(): array
    {
        return [
            'schema_version' => 'integer',
            'current_revision_number' => 'integer',
            'status' => QuotationStatus::class,
            'quotation_date' => 'date',
            'valid_until' => 'date',
            'estimated_completion_date' => 'date',
            'subtotal' => 'decimal:2',
            'discount_type' => DiscountType::class,
            'discount_value' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_rate' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'grand_total' => 'decimal:2',
            'configuration' => 'array',
            'customer_snapshot' => 'array',
            'boat_snapshot' => 'array',
            'issued_at' => 'datetime',
            'accepted_at' => 'datetime',
            'declined_at' => 'datetime',
            'expired_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'converted_at' => 'datetime',
        ];
    }

    public function customizationRequest(): BelongsTo
    {
        return $this->belongsTo(CustomizationRequest::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }

    public function boatModelAsset(): BelongsTo
    {
        return $this->belongsTo(BoatModelAsset::class);
    }

    public function items(): HasMany
    {
        return $this->hasMany(QuotationItem::class)->orderBy('sort_order')->orderBy('id');
    }

    public function revisions(): HasMany
    {
        return $this->hasMany(QuotationRevision::class)->orderByDesc('revision_number');
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(QuotationStatusHistory::class)->orderByDesc('id');
    }

    public function acceptances(): HasMany
    {
        return $this->hasMany(QuotationAcceptance::class)->orderByDesc('id');
    }

    public function deliveries(): HasMany
    {
        return $this->hasMany(QuotationDelivery::class)->orderByDesc('id');
    }

    public function order(): HasOne
    {
        return $this->hasOne(Order::class);
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public function updater(): BelongsTo
    {
        return $this->belongsTo(User::class, 'updated_by');
    }

    public function isExpiredByDate(): bool
    {
        return $this->valid_until !== null && $this->valid_until->endOfDay()->isPast();
    }
}
