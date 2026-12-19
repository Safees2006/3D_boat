<?php

namespace App\Models;

use App\Enums\DiscountType;
use App\Enums\OrderStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Order extends Model
{
    protected $fillable = [
        'order_number',
        'quotation_id',
        'quotation_revision_id',
        'customization_request_id',
        'boat_customization_draft_id',
        'design_reference',
        'preview_image_path',
        'customer_id',
        'user_id',
        'boat_model_id',
        'boat_model_asset_id',
        'model_version',
        'schema_version',
        'status',
        'currency',
        'order_date',
        'estimated_production_start_date',
        'actual_production_start_date',
        'estimated_completion_date',
        'actual_completion_date',
        'delivery_date',
        'subtotal',
        'discount_type',
        'discount_value',
        'discount_amount',
        'tax_rate',
        'tax_amount',
        'grand_total',
        'advance_payment',
        'remaining_balance',
        'configuration',
        'customer_snapshot',
        'boat_snapshot',
        'terms_and_conditions',
        'customer_notes',
        'cancellation_reason',
        'access_token_hash',
        'confirmed_at',
        'cancelled_at',
        'delivered_at',
        'created_by',
    ];

    protected $hidden = [
        'access_token_hash',
    ];

    protected function casts(): array
    {
        return [
            'schema_version' => 'integer',
            'status' => OrderStatus::class,
            'order_date' => 'date',
            'estimated_production_start_date' => 'date',
            'actual_production_start_date' => 'date',
            'estimated_completion_date' => 'date',
            'actual_completion_date' => 'date',
            'delivery_date' => 'date',
            'subtotal' => 'decimal:2',
            'discount_type' => DiscountType::class,
            'discount_value' => 'decimal:2',
            'discount_amount' => 'decimal:2',
            'tax_rate' => 'decimal:2',
            'tax_amount' => 'decimal:2',
            'grand_total' => 'decimal:2',
            'advance_payment' => 'decimal:2',
            'remaining_balance' => 'decimal:2',
            'configuration' => 'array',
            'customer_snapshot' => 'array',
            'boat_snapshot' => 'array',
            'confirmed_at' => 'datetime',
            'cancelled_at' => 'datetime',
            'delivered_at' => 'datetime',
        ];
    }

    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class);
    }

    public function quotationRevision(): BelongsTo
    {
        return $this->belongsTo(QuotationRevision::class);
    }

    public function customizationRequest(): BelongsTo
    {
        return $this->belongsTo(CustomizationRequest::class);
    }

    public function savedDesign(): BelongsTo
    {
        return $this->belongsTo(BoatCustomizationDraft::class, 'boat_customization_draft_id');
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
        return $this->hasMany(OrderItem::class)->orderBy('sort_order')->orderBy('id');
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)->orderByDesc('id');
    }

    public function customerVisibleStatusHistories(): HasMany
    {
        return $this->hasMany(OrderStatusHistory::class)
            ->where('customer_visible', true)
            ->orderByDesc('id');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(OrderNote::class)->orderByDesc('id');
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }
}
