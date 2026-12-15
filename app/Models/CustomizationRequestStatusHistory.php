<?php

namespace App\Models;

use App\Enums\CustomizationRequestStatus;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CustomizationRequestStatusHistory extends Model
{
    public const UPDATED_AT = null;

    protected $fillable = [
        'customization_request_id',
        'previous_status',
        'new_status',
        'changed_by_user_id',
        'remarks',
        'created_at',
    ];

    protected function casts(): array
    {
        return [
            'previous_status' => CustomizationRequestStatus::class,
            'new_status' => CustomizationRequestStatus::class,
            'created_at' => 'datetime',
        ];
    }

    public function customizationRequest(): BelongsTo
    {
        return $this->belongsTo(CustomizationRequest::class);
    }

    public function changedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'changed_by_user_id');
    }
}
