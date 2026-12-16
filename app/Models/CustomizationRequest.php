<?php

namespace App\Models;

use App\Enums\CustomizationAssetType;
use App\Enums\CustomizationRequestStatus;
use Database\Factories\CustomizationRequestFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class CustomizationRequest extends Model
{
    /** @use HasFactory<CustomizationRequestFactory> */
    use HasFactory;

    protected $fillable = [
        'reference_number',
        'idempotency_key',
        'user_id',
        'customer_id',
        'boat_model_id',
        'boat_model_asset_id',
        'source_draft_id',
        'model_version',
        'schema_version',
        'configuration',
        'customer_snapshot',
        'boat_snapshot',
        'additional_requirements',
        'status',
        'assigned_to',
        'reviewed_by',
        'reviewed_at',
        'approved_by',
        'approved_at',
        'rejected_by',
        'rejected_at',
        'cancelled_by',
        'cancelled_at',
        'confirmed_at',
        'submitted_at',
        'access_token_hash',
    ];

    protected $hidden = [
        'access_token_hash',
    ];

    protected function casts(): array
    {
        return [
            'schema_version' => 'integer',
            'configuration' => 'array',
            'customer_snapshot' => 'array',
            'boat_snapshot' => 'array',
            'status' => CustomizationRequestStatus::class,
            'confirmed_at' => 'datetime',
            'submitted_at' => 'datetime',
            'reviewed_at' => 'datetime',
            'approved_at' => 'datetime',
            'rejected_at' => 'datetime',
            'cancelled_at' => 'datetime',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class);
    }

    public function boatModel(): BelongsTo
    {
        return $this->belongsTo(BoatModel::class);
    }

    public function boatModelAsset(): BelongsTo
    {
        return $this->belongsTo(BoatModelAsset::class);
    }

    public function sourceDraft(): BelongsTo
    {
        return $this->belongsTo(BoatCustomizationDraft::class, 'source_draft_id');
    }

    public function assets(): HasMany
    {
        return $this->hasMany(CustomizationRequestAsset::class)->orderBy('id');
    }

    public function previewImages(): HasMany
    {
        return $this->assets()->where('asset_type', CustomizationAssetType::PreviewImage->value);
    }

    public function statusHistories(): HasMany
    {
        return $this->hasMany(CustomizationRequestStatusHistory::class)->orderBy('id');
    }

    public function assignedReviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'assigned_to');
    }

    public function reviewer(): BelongsTo
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }

    public function approver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function rejecter(): BelongsTo
    {
        return $this->belongsTo(User::class, 'rejected_by');
    }

    public function canceller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'cancelled_by');
    }

    public function notes(): HasMany
    {
        return $this->hasMany(CustomizationRequestNote::class)->orderBy('created_at')->orderBy('id');
    }

    public function activityLogs(): HasMany
    {
        return $this->hasMany(CustomizationRequestActivityLog::class)->orderBy('created_at')->orderBy('id');
    }

    public function quotations(): HasMany
    {
        return $this->hasMany(Quotation::class)->orderByDesc('id');
    }

    public function order(): HasOne
    {
        return $this->hasOne(Order::class);
    }
}
