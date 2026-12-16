<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class QuotationAcceptance extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'quotation_id',
        'quotation_revision_id',
        'revision_number',
        'customer_id',
        'user_id',
        'accepted_amount',
        'currency',
        'terms_snapshot',
        'confirmed_configuration',
        'confirmed_pricing',
        'confirmed_terms',
        'customer_remarks',
        'accepted_ip',
        'user_agent',
        'idempotency_key',
        'accepted_at',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'revision_number' => 'integer',
            'accepted_amount' => 'decimal:2',
            'confirmed_configuration' => 'boolean',
            'confirmed_pricing' => 'boolean',
            'confirmed_terms' => 'boolean',
            'accepted_at' => 'datetime',
            'created_at' => 'datetime',
        ];
    }

    public function quotation(): BelongsTo
    {
        return $this->belongsTo(Quotation::class);
    }

    public function revision(): BelongsTo
    {
        return $this->belongsTo(QuotationRevision::class, 'quotation_revision_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
