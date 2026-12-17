<?php

namespace App\Services\Admin;

use App\Enums\CustomizationAssetType;
use App\Enums\CustomizationRequestStatus;
use App\Models\BoatModelAsset;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestActivityLog;
use App\Models\CustomizationRequestNote;
use App\Models\CustomizationRequestStatusHistory;
use App\Models\User;
use App\Notifications\CustomerRequestStatusNotification;
use App\Support\BoatPresenter;
use App\Support\PublicAssetUrl;
use Carbon\Carbon;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminCustomizationRequestService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function filteredQuery(array $filters, User $viewer): Builder
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = isset($filters['status']) ? trim((string) $filters['status']) : '';
        $boatModelId = $filters['boat_model_id'] ?? null;
        $assignedTo = $filters['assigned_to'] ?? null;
        $assignedToMe = filter_var($filters['assigned_to_me'] ?? false, FILTER_VALIDATE_BOOLEAN);
        $dateFrom = isset($filters['date_from']) && $filters['date_from'] !== ''
            ? Carbon::parse((string) $filters['date_from'])->startOfDay()
            : null;
        $dateTo = isset($filters['date_to']) && $filters['date_to'] !== ''
            ? Carbon::parse((string) $filters['date_to'])->endOfDay()
            : null;

        $driver = DB::connection()->getDriverName();

        return CustomizationRequest::query()
            ->when($search !== '', function (Builder $query) use ($search, $driver) {
                $like = '%'.addcslashes(strtolower($search), '%_\\').'%';
                $rawLike = '%'.addcslashes($search, '%_\\').'%';

                $query->where(function (Builder $sub) use ($like, $rawLike, $driver) {
                    $sub->where('reference_number', 'like', $rawLike)
                        ->orWhereHas('customer', function (Builder $cust) use ($like, $rawLike) {
                            $cust->whereRaw('LOWER(full_name) LIKE ?', [$like])
                                ->orWhere('phone_number', 'like', $rawLike);
                        })
                        ->orWhereHas('boatModel', function (Builder $boat) use ($like, $rawLike) {
                            $boat->whereRaw('LOWER(name) LIKE ?', [$like])
                                ->orWhere('model_number', 'like', $rawLike);
                        });

                    if ($driver === 'sqlite') {
                        $sub->orWhereRaw("LOWER(COALESCE(json_extract(configuration, '$.boatName.text'), '')) LIKE ?", [$like])
                            ->orWhereRaw("LOWER(COALESCE(json_extract(customer_snapshot, '$.full_name'), '')) LIKE ?", [$like])
                            ->orWhereRaw("COALESCE(json_extract(customer_snapshot, '$.phone_number'), '') LIKE ?", [$rawLike]);
                    } else {
                        $sub->orWhereRaw("LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(configuration, '$.boatName.text')), '')) LIKE ?", [$like])
                            ->orWhereRaw("LOWER(COALESCE(JSON_UNQUOTE(JSON_EXTRACT(customer_snapshot, '$.full_name')), '')) LIKE ?", [$like])
                            ->orWhereRaw("COALESCE(JSON_UNQUOTE(JSON_EXTRACT(customer_snapshot, '$.phone_number')), '') LIKE ?", [$rawLike]);
                    }
                });
            })
            ->when($status !== '', fn (Builder $q) => $q->where('status', $status))
            ->when($boatModelId !== null && $boatModelId !== '', fn (Builder $q) => $q->where('boat_model_id', (int) $boatModelId))
            ->when($assignedToMe, fn (Builder $q) => $q->where('assigned_to', $viewer->id))
            ->when(! $assignedToMe && $assignedTo !== null && $assignedTo !== '', function (Builder $q) use ($assignedTo) {
                if ((string) $assignedTo === 'unassigned') {
                    $q->whereNull('assigned_to');
                } else {
                    $q->where('assigned_to', (int) $assignedTo);
                }
            })
            ->when($dateFrom !== null, fn (Builder $q) => $q->where('submitted_at', '>=', $dateFrom))
            ->when($dateTo !== null, fn (Builder $q) => $q->where('submitted_at', '<=', $dateTo));
    }

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, User $viewer, int $perPage = 15): LengthAwarePaginator
    {
        $sortBy = (string) ($filters['sort_by'] ?? 'submitted_at');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = ['submitted_at', 'reference_number', 'status', 'updated_at'];
        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'submitted_at';
        }

        return $this->filteredQuery($filters, $viewer)
            ->with(['customer', 'boatModel', 'assignedReviewer', 'previewImages'])
            ->orderBy($sortBy, $sortDir)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Transition a customization request through validated administrative statuses
     * inside an atomic locked database transaction.
     */
    public function transitionStatus(
        CustomizationRequest $record,
        CustomizationRequestStatus $nextStatus,
        User $actor,
        ?string $reason = null,
        ?string $expectedCurrentStatus = null,
    ): CustomizationRequest {
        if (! $actor->isActiveAdmin()) {
            throw new AuthorizationException('You do not have permission to set this request status.');
        }

        $trimmedReason = $reason !== null ? trim($reason) : '';
        if ($nextStatus->requiresReason() && $trimmedReason === '') {
            throw ValidationException::withMessages([
                'reason' => ["A reason is required when marking a request as {$nextStatus->label()}."],
            ]);
        }

        $updated = DB::transaction(function () use ($record, $nextStatus, $actor, $trimmedReason, $expectedCurrentStatus): CustomizationRequest {
            /** @var CustomizationRequest $locked */
            $locked = CustomizationRequest::query()
                ->whereKey($record->id)
                ->lockForUpdate()
                ->firstOrFail();

            $currentStatus = $locked->status;

            if ($expectedCurrentStatus !== null && $expectedCurrentStatus !== '' && $currentStatus->value !== $expectedCurrentStatus) {
                throw ValidationException::withMessages([
                    'status' => ['This customization request was updated by another administrator. Refresh and try again.'],
                ]);
            }

            if (! $currentStatus->canTransitionTo($nextStatus)) {
                throw ValidationException::withMessages([
                    'status' => ["Cannot transition request from {$currentStatus->label()} to {$nextStatus->label()}."],
                ]);
            }

            $now = now();
            $updates = ['status' => $nextStatus];

            match ($nextStatus) {
                CustomizationRequestStatus::UnderReview => $updates += [
                    'reviewed_by' => $actor->id,
                    'reviewed_at' => $locked->reviewed_at ?? $now,
                ],
                CustomizationRequestStatus::Approved => $updates += [
                    'approved_by' => $actor->id,
                    'approved_at' => $now,
                ],
                CustomizationRequestStatus::Rejected => $updates += [
                    'rejected_by' => $actor->id,
                    'rejected_at' => $now,
                ],
                CustomizationRequestStatus::Cancelled => $updates += [
                    'cancelled_by' => $actor->id,
                    'cancelled_at' => $now,
                ],
                default => null,
            };

            $locked->update($updates);

            $remarks = $trimmedReason !== ''
                ? $trimmedReason
                : "Status updated from {$currentStatus->label()} to {$nextStatus->label()}.";

            CustomizationRequestStatusHistory::create([
                'customization_request_id' => $locked->id,
                'previous_status' => $currentStatus,
                'new_status' => $nextStatus,
                'changed_by_user_id' => $actor->id,
                'remarks' => $remarks,
                'created_at' => $now,
            ]);

            CustomizationRequestActivityLog::create([
                'customization_request_id' => $locked->id,
                'actor_user_id' => $actor->id,
                'event_type' => 'status_changed',
                'description' => "{$actor->name} changed status from {$currentStatus->label()} to {$nextStatus->label()}.",
                'metadata' => [
                    'previous_status' => $currentStatus->value,
                    'new_status' => $nextStatus->value,
                    'reason' => $trimmedReason !== '' ? $trimmedReason : null,
                ],
                'created_at' => $now,
            ]);

            return $locked->fresh([
                'user',
                'customer.user',
                'boatModel.category',
                'boatModelAsset',
                'assignedReviewer',
                'reviewer',
                'approver',
                'rejecter',
                'canceller',
                'assets',
                'statusHistories.changedBy',
                'notes.author',
                'activityLogs.actor',
            ]);
        });

        $customerUser = $updated->user ?? $updated->customer?->user;
        if ($customerUser !== null && ! $customerUser->isAdmin() && $customerUser->is_active) {
            $customerUser->notify(new CustomerRequestStatusNotification($updated, $nextStatus, $trimmedReason !== '' ? $trimmedReason : null));
        }

        return $updated;
    }

    public function assignReviewer(
        CustomizationRequest $record,
        ?User $assignee,
        User $actor,
    ): CustomizationRequest {
        if (! $actor->isActiveAdmin()) {
            throw new AuthorizationException('You do not have permission to assign reviewers.');
        }

        if ($assignee !== null && ! $assignee->isActiveAdmin()) {
            throw ValidationException::withMessages([
                'assigned_to' => ['Only active administrative users may be assigned as reviewers.'],
            ]);
        }

        return DB::transaction(function () use ($record, $assignee, $actor): CustomizationRequest {
            /** @var CustomizationRequest $locked */
            $locked = CustomizationRequest::query()
                ->with('assignedReviewer:id,name')
                ->whereKey($record->id)
                ->lockForUpdate()
                ->firstOrFail();

            $previousId = $locked->assigned_to;
            $previousName = $locked->assignedReviewer?->name;

            $locked->update([
                'assigned_to' => $assignee?->id,
            ]);

            if ($previousId !== $assignee?->id) {
                $description = $assignee !== null
                    ? "{$actor->name} assigned reviewer {$assignee->name}."
                    : "{$actor->name} removed reviewer assignment".($previousName ? " ({$previousName})" : '').'.';

                CustomizationRequestActivityLog::create([
                    'customization_request_id' => $locked->id,
                    'actor_user_id' => $actor->id,
                    'event_type' => $assignee !== null ? 'reviewer_assigned' : 'reviewer_unassigned',
                    'description' => $description,
                    'metadata' => [
                        'previous_assigned_to' => $previousId,
                        'new_assigned_to' => $assignee?->id,
                    ],
                    'created_at' => now(),
                ]);
            }

            return $locked->fresh([
                'assignedReviewer',
                'activityLogs.actor',
            ]);
        });
    }

    public function addNote(CustomizationRequest $record, User $author, string $content): CustomizationRequestNote
    {
        if (! $author->isActiveAdmin()) {
            throw new AuthorizationException('You do not have permission to add internal notes.');
        }

        $trimmed = trim($content);

        return DB::transaction(function () use ($record, $author, $trimmed): CustomizationRequestNote {
            $note = CustomizationRequestNote::create([
                'customization_request_id' => $record->id,
                'user_id' => $author->id,
                'content' => $trimmed,
                'is_edited' => false,
            ]);

            CustomizationRequestActivityLog::create([
                'customization_request_id' => $record->id,
                'actor_user_id' => $author->id,
                'event_type' => 'note_added',
                'description' => "{$author->name} added an internal note.",
                'metadata' => ['note_id' => $note->id],
                'created_at' => now(),
            ]);

            return $note->load('author:id,name,email');
        });
    }

    public function updateNote(CustomizationRequestNote $note, User $actor, string $content): CustomizationRequestNote
    {
        if (! $actor->isActiveAdmin()) {
            throw new AuthorizationException('You do not have permission to edit internal notes.');
        }

        $trimmed = trim($content);

        return DB::transaction(function () use ($note, $actor, $trimmed): CustomizationRequestNote {
            $note->update([
                'content' => $trimmed,
                'is_edited' => true,
            ]);

            CustomizationRequestActivityLog::create([
                'customization_request_id' => $note->customization_request_id,
                'actor_user_id' => $actor->id,
                'event_type' => 'note_updated',
                'description' => "{$actor->name} updated an internal note.",
                'metadata' => ['note_id' => $note->id],
                'created_at' => now(),
            ]);

            return $note->fresh('author:id,name,email');
        });
    }

    /**
     * Build the full read-only admin detail view payload, ensuring the exact historical
     * GLB model asset is restored without silent substitution.
     *
     * @return array<string, mixed>
     */
    public function buildDetailPayload(CustomizationRequest $record, User $viewer): array
    {
        $record->loadMissing([
            'customer',
            'boatModel.category',
            'boatModelAsset',
            'assignedReviewer:id,name,email',
            'reviewer:id,name',
            'approver:id,name',
            'rejecter:id,name',
            'canceller:id,name',
            'assets',
            'statusHistories.changedBy:id,name',
            'notes.author:id,name,email',
            'activityLogs.actor:id,name',
            'quotations:id,customization_request_id,quotation_number,status,grand_total,currency,current_revision_number',
            'order:id,customization_request_id,order_number,status',
        ]);

        $historicalAsset = $record->boatModelAsset;
        $boatModel = $record->boatModel;

        $assetAvailable = $historicalAsset instanceof BoatModelAsset && $historicalAsset->glb_path !== '';
        $assetError = null;
        if (! $assetAvailable) {
            $assetError = "The original 3D GLB asset version ({$record->model_version}) referenced by this request is unavailable and was not substituted.";
        }

        if ($boatModel !== null) {
            $boatModel->setRelation('activeAsset', $historicalAsset);
            $configuratorModel = [
                ...BoatPresenter::configuratorModel($boatModel),
                'modelVersion' => $record->model_version,
                'modelUrl' => $assetAvailable ? PublicAssetUrl::web($historicalAsset->glb_path) : null,
                'assetAvailable' => $assetAvailable,
            ];
        } else {
            $schema = $historicalAsset?->customization_schema ?? [];
            $configuratorModel = [
                'slug' => $record->boat_snapshot['slug'] ?? 'unavailable',
                'modelVersion' => $record->model_version,
                'name' => $record->boat_snapshot['name'] ?? 'Fishing Boat',
                'modelNumber' => $record->boat_snapshot['model_number'] ?? 'N/A',
                'category' => $record->boat_snapshot['category'] ?? 'FRP Fishing Boat',
                'modelUrl' => $assetAvailable ? PublicAssetUrl::web($historicalAsset->glb_path) : null,
                'assetAvailable' => $assetAvailable,
                'dimensions' => [
                    'lengthMeters' => $record->boat_snapshot['dimensions']['length'] ?? 5.3,
                    'beamMeters' => $record->boat_snapshot['dimensions']['width'] ?? 2.09,
                    'heightMeters' => $record->boat_snapshot['dimensions']['height'] ?? 1.44,
                ],
                'defaultColors' => $schema['default_colors'] ?? [],
                'supportedPatterns' => $schema['supported_patterns'] ?? [],
                'parts' => $schema['parts'] ?? [],
                'features' => $schema['features'] ?? [],
            ];
        }

        $logoAsset = $record->assets->firstWhere('asset_type', CustomizationAssetType::CustomLogo);
        $previewAssets = $record->assets
            ->where('asset_type', CustomizationAssetType::PreviewImage)
            ->map(fn ($asset) => [
                'uuid' => $asset->uuid,
                'angle' => $asset->preview_angle ?? 'perspective',
                'mimeType' => $asset->mime_type,
                'width' => $asset->width,
                'height' => $asset->height,
                'fileSize' => $asset->file_size,
                'url' => route('admin.customization-requests.asset-preview', [
                    'reference' => $record->reference_number,
                    'uuid' => $asset->uuid,
                ], false),
                'downloadUrl' => route('admin.customization-requests.asset-download', [
                    'reference' => $record->reference_number,
                    'uuid' => $asset->uuid,
                ], false),
            ])
            ->values()
            ->all();

        $allowedTransitions = collect($record->status->allowedTransitions())
            ->map(fn (CustomizationRequestStatus $next) => [
                'status' => $next->value,
                'label' => $next->label(),
                'requiresReason' => $next->requiresReason(),
            ])
            ->values()
            ->all();

        return [
            'id' => $record->id,
            'referenceNumber' => $record->reference_number,
            'status' => $record->status->value,
            'statusLabel' => $record->status->label(),
            'submittedAt' => $record->submitted_at?->toIso8601String(),
            'confirmedAt' => $record->confirmed_at?->toIso8601String(),
            'updatedAt' => $record->updated_at?->toIso8601String(),
            'modelVersion' => $record->model_version,
            'schemaVersion' => $record->schema_version,
            'assetError' => $assetError,
            'configuratorModel' => $configuratorModel,
            'customerId' => $record->customer_id,
            'customer' => $record->customer ? [
                'id' => $record->customer->id,
                'fullName' => $record->customer->full_name,
                'phoneNumber' => $record->customer->phone_number,
                'email' => $record->customer->email,
                'address' => $record->customer->address,
            ] : null,
            'customerSnapshot' => $record->customer_snapshot,
            'boatSnapshot' => $record->boat_snapshot,
            'boatSpecifications' => $record->boatModel?->specifications,
            'additionalRequirements' => $record->additional_requirements,
            'configuration' => $record->configuration,
            'assignedReviewer' => $record->assignedReviewer ? [
                'id' => $record->assignedReviewer->id,
                'name' => $record->assignedReviewer->name,
                'email' => $record->assignedReviewer->email,
            ] : null,
            'auditMeta' => [
                'reviewedBy' => $record->reviewer?->name,
                'reviewedAt' => $record->reviewed_at?->toIso8601String(),
                'approvedBy' => $record->approver?->name,
                'approvedAt' => $record->approved_at?->toIso8601String(),
                'rejectedBy' => $record->rejecter?->name,
                'rejectedAt' => $record->rejected_at?->toIso8601String(),
                'cancelledBy' => $record->canceller?->name,
                'cancelledAt' => $record->cancelled_at?->toIso8601String(),
            ],
            'previews' => $previewAssets,
            'customLogo' => $logoAsset ? [
                'uuid' => $logoAsset->uuid,
                'mimeType' => $logoAsset->mime_type,
                'width' => $logoAsset->width,
                'height' => $logoAsset->height,
                'fileSize' => $logoAsset->file_size,
                'url' => route('admin.customization-requests.asset-preview', [
                    'reference' => $record->reference_number,
                    'uuid' => $logoAsset->uuid,
                ], false),
                'downloadUrl' => route('admin.customization-requests.asset-download', [
                    'reference' => $record->reference_number,
                    'uuid' => $logoAsset->uuid,
                ], false),
            ] : null,
            'pdfDownloadUrl' => route('admin.customization-requests.pdf', [
                'reference' => $record->reference_number,
            ], false),
            'allowedTransitions' => $allowedTransitions,
            'notes' => $record->notes->map(fn (CustomizationRequestNote $note) => [
                'id' => $note->id,
                'content' => $note->content,
                'isEdited' => $note->is_edited,
                'author' => $note->author ? [
                    'id' => $note->author->id,
                    'name' => $note->author->name,
                    'email' => $note->author->email,
                ] : null,
                'createdAt' => $note->created_at?->toIso8601String(),
                'updatedAt' => $note->updated_at?->toIso8601String(),
            ])->values()->all(),
            'statusHistories' => $record->statusHistories->map(fn (CustomizationRequestStatusHistory $history) => [
                'id' => $history->id,
                'previousStatus' => $history->previous_status?->value,
                'previousStatusLabel' => $history->previous_status?->label(),
                'newStatus' => $history->new_status->value,
                'newStatusLabel' => $history->new_status->label(),
                'changedBy' => $history->changedBy?->name ?? 'Customer / System',
                'remarks' => $history->remarks,
                'createdAt' => $history->created_at?->toIso8601String(),
            ])->values()->all(),
            'activityLogs' => $record->activityLogs->map(fn (CustomizationRequestActivityLog $log) => [
                'id' => $log->id,
                'eventType' => $log->event_type,
                'description' => $log->description,
                'metadata' => $log->metadata,
                'actorName' => $log->actor?->name ?? 'Customer / System',
                'createdAt' => $log->created_at?->toIso8601String(),
            ])->values()->all(),
            'canCreateQuotation' => $record->status === CustomizationRequestStatus::Approved,
            'quotations' => $record->quotations->map(fn ($q) => [
                'id' => $q->id,
                'quotationNumber' => $q->quotation_number,
                'status' => $q->status->value,
                'statusLabel' => $q->status->label(),
                'grandTotal' => (string) $q->grand_total,
                'currency' => $q->currency,
                'revisionNumber' => $q->current_revision_number,
            ])->values()->all(),
            'linkedOrder' => $record->order ? [
                'id' => $record->order->id,
                'orderNumber' => $record->order->order_number,
                'status' => $record->order->status->value,
                'statusLabel' => $record->order->status->label(),
            ] : null,
        ];
    }

    /**
     * Stream filtered customization requests to CSV while sanitizing cells against
     * spreadsheet formula injection.
     *
     * @param  array<string, mixed>  $filters
     */
    public function streamCsvExport(array $filters, User $viewer): StreamedResponse
    {
        $filename = 'boatcraft-customization-requests-'.now()->format('Ymd-His').'.csv';

        $rows = $this->filteredQuery($filters, $viewer)
            ->with(['customer', 'boatModel', 'assignedReviewer'])
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->cursor();

        return response()->streamDownload(function () use ($rows): void {
            $handle = fopen('php://output', 'wb');
            if ($handle === false) {
                return;
            }

            fputcsv($handle, [
                'Reference Number',
                'Status',
                'Customer Name',
                'Phone Number',
                'Email',
                'Boat Model',
                'Model Number',
                'Boat Name',
                'Design Pattern',
                'Hull Main Color',
                'Assigned Reviewer',
                'Submitted At',
            ]);

            foreach ($rows as $record) {
                fputcsv($handle, [
                    $this->sanitizeCsvCell($record->reference_number),
                    $this->sanitizeCsvCell($record->status->label()),
                    $this->sanitizeCsvCell((string) ($record->customer_snapshot['full_name'] ?? $record->customer?->full_name ?? '')),
                    $this->sanitizeCsvCell((string) ($record->customer_snapshot['phone_number'] ?? $record->customer?->phone_number ?? '')),
                    $this->sanitizeCsvCell((string) ($record->customer_snapshot['email'] ?? $record->customer?->email ?? '')),
                    $this->sanitizeCsvCell((string) ($record->boat_snapshot['name'] ?? $record->boatModel?->name ?? '')),
                    $this->sanitizeCsvCell((string) ($record->boat_snapshot['model_number'] ?? $record->boatModel?->model_number ?? '')),
                    $this->sanitizeCsvCell((string) ($record->configuration['boatName']['text'] ?? '')),
                    $this->sanitizeCsvCell((string) ($record->configuration['designPattern']['patternId'] ?? '')),
                    $this->sanitizeCsvCell((string) ($record->configuration['colors']['Hull_Main'] ?? '')),
                    $this->sanitizeCsvCell((string) ($record->assignedReviewer?->name ?? 'Unassigned')),
                    $this->sanitizeCsvCell($record->submitted_at?->toIso8601String() ?? ''),
                ]);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    private function sanitizeCsvCell(string $value): string
    {
        if ($value === '') {
            return '';
        }

        $firstChar = $value[0];
        if (in_array($firstChar, ['=', '+', '-', '@', "\t", "\r"], true)) {
            return "'".$value;
        }

        return $value;
    }
}
