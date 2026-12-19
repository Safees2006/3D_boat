<?php

namespace App\Services\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Enums\QuotationStatus;
use App\Models\CustomizationRequest;
use App\Models\Quotation;
use App\Models\QuotationDelivery;
use App\Models\QuotationRevision;
use App\Models\QuotationStatusHistory;
use App\Models\User;
use App\Notifications\CustomerQuotationNotification;
use App\Services\BoatPricingCalculatorService;
use App\Services\RequestReferenceGenerator;
use App\Support\GuestAccessTokenStore;
use App\Support\HistoricalModelPayload;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;

class AdminQuotationService
{
    public function __construct(
        private RequestReferenceGenerator $referenceGenerator,
        private BoatPricingCalculatorService $calculator,
    ) {}

    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $status = isset($filters['status']) && $filters['status'] !== '' ? (string) $filters['status'] : null;
        $customerId = isset($filters['customer_id']) && $filters['customer_id'] !== '' ? (int) $filters['customer_id'] : null;
        $boatModelId = isset($filters['boat_model_id']) && $filters['boat_model_id'] !== '' ? (int) $filters['boat_model_id'] : null;
        $dateFrom = isset($filters['date_from']) && $filters['date_from'] !== '' ? Carbon::parse((string) $filters['date_from'])->toDateString() : null;
        $dateTo = isset($filters['date_to']) && $filters['date_to'] !== '' ? Carbon::parse((string) $filters['date_to'])->toDateString() : null;
        $sortBy = (string) ($filters['sort_by'] ?? 'quotation_date');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSort = ['quotation_number', 'quotation_date', 'valid_until', 'grand_total', 'status', 'created_at'];
        if (! in_array($sortBy, $allowedSort, true)) {
            $sortBy = 'quotation_date';
        }

        return Quotation::query()
            ->with([
                'customizationRequest:id,reference_number',
                'customer:id,full_name,phone_number',
                'boatModel:id,name,model_number',
                'order:id,quotation_id,order_number,status',
            ])
            ->when($search !== '', function (Builder $query) use ($search) {
                $term = "%{$search}%";
                $query->where(function (Builder $sub) use ($term) {
                    $sub->where('quotation_number', 'like', $term)
                        ->orWhereHas('customizationRequest', fn (Builder $rq) => $rq->where('reference_number', 'like', $term))
                        ->orWhereHas('customer', function (Builder $cq) use ($term) {
                            $cq->where('full_name', 'like', $term)
                                ->orWhere('phone_number', 'like', $term);
                        })
                        ->orWhereHas('boatModel', fn (Builder $bq) => $bq->where('name', 'like', $term)->orWhere('model_number', 'like', $term));
                });
            })
            ->when($status !== null, fn (Builder $query) => $query->where('status', $status))
            ->when($customerId !== null, fn (Builder $query) => $query->where('customer_id', $customerId))
            ->when($boatModelId !== null, fn (Builder $query) => $query->where('boat_model_id', $boatModelId))
            ->when($dateFrom !== null, fn (Builder $query) => $query->where('quotation_date', '>=', $dateFrom))
            ->when($dateTo !== null, fn (Builder $query) => $query->where('quotation_date', '<=', $dateTo))
            ->orderBy($sortBy, $sortDir)
            ->orderBy('id', $sortDir)
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Prepare pre-filled suggested pricing and historical preview context for creating a quotation.
     *
     * @return array<string, mixed>
     */
    public function prepareCreatePayload(CustomizationRequest $requestRecord, ?string $currency = null): array
    {
        if ($requestRecord->status !== CustomizationRequestStatus::Approved) {
            throw ValidationException::withMessages([
                'customization_request_id' => ['Quotations can only be created from Approved customization requests.'],
            ]);
        }

        $requestRecord->loadMissing(['customer', 'boatModel.category', 'boatModelAsset', 'assets']);
        $targetCurrency = strtoupper($currency ?: (string) config('boatcraft.default_currency', 'LKR'));
        $suggestions = $this->calculator->suggestForRequest($requestRecord, $targetCurrency);

        $historical = HistoricalModelPayload::build(
            requestRecord: $requestRecord,
            historicalAsset: $requestRecord->boatModelAsset,
            boatModel: $requestRecord->boatModel,
            modelVersion: $requestRecord->model_version,
            boatSnapshot: is_array($requestRecord->boat_snapshot) ? $requestRecord->boat_snapshot : [],
            useSignedCustomerUrls: false,
        );

        return [
            'request' => [
                'id' => $requestRecord->id,
                'referenceNumber' => $requestRecord->reference_number,
                'status' => $requestRecord->status->value,
                'statusLabel' => $requestRecord->status->label(),
                'modelVersion' => $requestRecord->model_version,
                'customerSnapshot' => $requestRecord->customer_snapshot,
                'boatSnapshot' => $requestRecord->boat_snapshot,
                'configuration' => $requestRecord->configuration,
                'additionalRequirements' => $requestRecord->additional_requirements,
                ...$historical,
            ],
            'currency' => $targetCurrency,
            'defaultQuotationDate' => now()->toDateString(),
            'defaultValidUntil' => now()->addDays((int) config('boatcraft.default_quotation_validity_days', 14))->toDateString(),
            'defaultTaxRate' => config('boatcraft.default_tax_rate'),
            'suggestedItems' => $suggestions['suggested_items'],
            'optionalRules' => $suggestions['optional_rules'],
            'unconfiguredItems' => $suggestions['unconfigured_items'],
        ];
    }

    /**
     * Create a new quotation (and revision #1) from an approved customization request.
     *
     * @param  array<string, mixed>  $data
     * @return array{quotation: Quotation, share_url: string|null, access_token: string|null}
     */
    public function create(CustomizationRequest $requestRecord, array $data, User $actor): array
    {
        if ($requestRecord->status !== CustomizationRequestStatus::Approved) {
            throw ValidationException::withMessages([
                'customization_request_id' => ['Quotations can only be created from Approved customization requests.'],
            ]);
        }

        $calculated = $this->calculator->calculateTotals(
            items: $data['items'],
            discountType: (string) ($data['discount_type'] ?? 'none'),
            discountValue: $data['discount_value'] ?? '0.00',
            taxRate: $data['tax_rate'] ?? null,
        );

        $quotation = DB::transaction(function () use ($requestRecord, $data, $calculated, $actor): Quotation {
            $quotationNumber = $this->referenceGenerator->next(
                null,
                (string) config('boatcraft.quotation_prefix', 'QT'),
            );

            $quotation = Quotation::query()->create([
                'quotation_number' => $quotationNumber,
                'customization_request_id' => $requestRecord->id,
                'customer_id' => $requestRecord->customer_id,
                'user_id' => $requestRecord->user_id,
                'boat_model_id' => $requestRecord->boat_model_id,
                'boat_model_asset_id' => $requestRecord->boat_model_asset_id,
                'model_version' => $requestRecord->model_version,
                'schema_version' => $requestRecord->schema_version,
                'current_revision_number' => 1,
                'status' => QuotationStatus::Draft,
                'currency' => strtoupper((string) ($data['currency'] ?? config('boatcraft.default_currency', 'LKR'))),
                'quotation_date' => $data['quotation_date'],
                'valid_until' => $data['valid_until'],
                'estimated_completion_date' => $data['estimated_completion_date'] ?? null,
                'subtotal' => $calculated['subtotal'],
                'discount_type' => $calculated['discount_type'],
                'discount_value' => $calculated['discount_value'],
                'discount_amount' => $calculated['discount_amount'],
                'tax_rate' => $calculated['tax_rate'],
                'tax_amount' => $calculated['tax_amount'],
                'grand_total' => $calculated['grand_total'],
                'configuration' => $requestRecord->configuration,
                'customer_snapshot' => $requestRecord->customer_snapshot,
                'boat_snapshot' => $requestRecord->boat_snapshot,
                'terms_and_conditions' => $this->nullableText($data['terms_and_conditions'] ?? null),
                'customer_notes' => $this->nullableText($data['customer_notes'] ?? null),
                'private_notes' => $this->nullableText($data['private_notes'] ?? null),
                'created_by' => $actor->id,
                'updated_by' => $actor->id,
            ]);

            foreach ($calculated['items'] as $idx => $itemData) {
                $quotation->items()->create([
                    ...$itemData,
                    'sort_order' => $idx,
                ]);
            }

            QuotationRevision::query()->create([
                'quotation_id' => $quotation->id,
                'revision_number' => 1,
                'status' => QuotationStatus::Draft,
                'currency' => $quotation->currency,
                'quotation_date' => $quotation->quotation_date,
                'valid_until' => $quotation->valid_until,
                'estimated_completion_date' => $quotation->estimated_completion_date,
                'customer_snapshot' => $quotation->customer_snapshot,
                'boat_snapshot' => $quotation->boat_snapshot,
                'configuration' => $quotation->configuration,
                'boat_model_asset_id' => $quotation->boat_model_asset_id,
                'model_version' => $quotation->model_version,
                'items_snapshot' => $calculated['items'],
                'subtotal' => $calculated['subtotal'],
                'discount_type' => $calculated['discount_type'],
                'discount_value' => $calculated['discount_value'],
                'discount_amount' => $calculated['discount_amount'],
                'tax_rate' => $calculated['tax_rate'],
                'tax_amount' => $calculated['tax_amount'],
                'grand_total' => $calculated['grand_total'],
                'terms_and_conditions' => $quotation->terms_and_conditions,
                'customer_notes' => $quotation->customer_notes,
                'revision_reason' => 'Initial quotation created from approved customization request.',
                'is_superseded' => false,
                'created_by' => $actor->id,
                'created_at' => now(),
            ]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $quotation->id,
                'revision_number' => 1,
                'previous_status' => null,
                'new_status' => QuotationStatus::Draft->value,
                'changed_by_user_id' => $actor->id,
                'actor_type' => 'admin',
                'remarks' => "Draft quotation {$quotationNumber} created from request {$requestRecord->reference_number}.",
                'created_at' => now(),
            ]);

            return $quotation;
        });

        if (! empty($data['issue_immediately'])) {
            return $this->send($quotation, $actor);
        }

        return [
            'quotation' => $quotation->fresh(['items', 'revisions', 'statusHistories']),
            'share_url' => null,
            'access_token' => null,
        ];
    }

    /**
     * Update an existing Draft quotation in-place without modifying any issued revisions.
     *
     * @param  array<string, mixed>  $data
     */
    public function updateDraft(Quotation $quotation, array $data, User $actor): Quotation
    {
        if (! $quotation->status->canEditDraft()) {
            throw ValidationException::withMessages([
                'status' => ['Only Draft quotations can be edited directly. Create a new revision for issued or requested quotations.'],
            ]);
        }

        $calculated = $this->calculator->calculateTotals(
            items: $data['items'],
            discountType: (string) ($data['discount_type'] ?? 'none'),
            discountValue: $data['discount_value'] ?? '0.00',
            taxRate: $data['tax_rate'] ?? null,
        );

        return DB::transaction(function () use ($quotation, $data, $calculated, $actor): Quotation {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();
            if (! $locked->status->canEditDraft()) {
                throw ValidationException::withMessages([
                    'status' => ['Quotation status changed concurrently and is no longer editable as a draft.'],
                ]);
            }

            $locked->update([
                'currency' => strtoupper((string) ($data['currency'] ?? $locked->currency)),
                'quotation_date' => $data['quotation_date'] ?? $locked->quotation_date,
                'valid_until' => $data['valid_until'] ?? $locked->valid_until,
                'estimated_completion_date' => array_key_exists('estimated_completion_date', $data)
                    ? $data['estimated_completion_date']
                    : $locked->estimated_completion_date,
                'subtotal' => $calculated['subtotal'],
                'discount_type' => $calculated['discount_type'],
                'discount_value' => $calculated['discount_value'],
                'discount_amount' => $calculated['discount_amount'],
                'tax_rate' => $calculated['tax_rate'],
                'tax_amount' => $calculated['tax_amount'],
                'grand_total' => $calculated['grand_total'],
                'terms_and_conditions' => array_key_exists('terms_and_conditions', $data)
                    ? $this->nullableText($data['terms_and_conditions'])
                    : $locked->terms_and_conditions,
                'customer_notes' => array_key_exists('customer_notes', $data)
                    ? $this->nullableText($data['customer_notes'])
                    : $locked->customer_notes,
                'private_notes' => array_key_exists('private_notes', $data)
                    ? $this->nullableText($data['private_notes'])
                    : $locked->private_notes,
                'updated_by' => $actor->id,
            ]);

            $locked->items()->delete();
            foreach ($calculated['items'] as $idx => $itemData) {
                $locked->items()->create([
                    ...$itemData,
                    'sort_order' => $idx,
                ]);
            }

            QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->update([
                    'currency' => $locked->currency,
                    'quotation_date' => $locked->quotation_date,
                    'valid_until' => $locked->valid_until,
                    'estimated_completion_date' => $locked->estimated_completion_date,
                    'items_snapshot' => json_encode($calculated['items']),
                    'subtotal' => $calculated['subtotal'],
                    'discount_type' => $calculated['discount_type'],
                    'discount_value' => $calculated['discount_value'],
                    'discount_amount' => $calculated['discount_amount'],
                    'tax_rate' => $calculated['tax_rate'],
                    'tax_amount' => $calculated['tax_amount'],
                    'grand_total' => $calculated['grand_total'],
                    'terms_and_conditions' => $locked->terms_and_conditions,
                    'customer_notes' => $locked->customer_notes,
                ]);

            return $locked->fresh(['items', 'revisions', 'statusHistories']);
        });
    }

    /**
     * Issue a Draft quotation to the customer and generate a secure access link without faking external delivery.
     *
     * @return array{quotation: Quotation, share_url: string, access_token: string}
     */
    public function send(Quotation $quotation, User $actor, bool $regenerateToken = false, ?string $notes = null): array
    {
        $result = DB::transaction(function () use ($quotation, $actor, $regenerateToken, $notes): array {
            $locked = Quotation::query()->withCount('items')->whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            if ($locked->status !== QuotationStatus::Draft) {
                throw ValidationException::withMessages([
                    'status' => ['Only Draft quotations can be issued. Create a new revision if changes are required.'],
                ]);
            }

            if ($locked->items_count === 0) {
                throw ValidationException::withMessages([
                    'items' => ['Add at least one line item before issuing this quotation.'],
                ]);
            }

            $tokenData = GuestAccessTokenStore::generate();
            $hashToStore = ($locked->access_token_hash === null || $regenerateToken)
                ? $tokenData['hash']
                : $tokenData['hash']; // Issuing or re-issuing generates a usable secure share token

            $locked->update([
                'status' => QuotationStatus::Sent,
                'access_token_hash' => $hashToStore,
                'issued_at' => $locked->issued_at ?? now(),
                'updated_by' => $actor->id,
            ]);

            QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->update(['status' => QuotationStatus::Sent->value]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $locked->current_revision_number,
                'previous_status' => QuotationStatus::Draft->value,
                'new_status' => QuotationStatus::Sent->value,
                'changed_by_user_id' => $actor->id,
                'actor_type' => 'admin',
                'remarks' => $notes ?: "Issued Revision #{$locked->current_revision_number} for customer review.",
                'created_at' => now(),
            ]);

            QuotationDelivery::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $locked->current_revision_number,
                'channel' => 'issued_link',
                'recipient' => $locked->customer_snapshot['email'] ?? $locked->customer_snapshot['phone_number'] ?? null,
                'status' => 'recorded',
                'notes' => 'Quotation issued with secure customer portal link.',
                'recorded_by' => $actor->id,
                'created_at' => now(),
            ]);

            $shareUrl = Route::has('customer.quotations.show')
                ? route('customer.quotations.show', [
                    'reference' => $locked->quotation_number,
                    'token' => $tokenData['plain'],
                ])
                : route('admin.quotations.show', ['id' => $locked->id]);

            return [
                'quotation' => $locked->fresh(['user', 'customer.user', 'customizationRequest:id,reference_number', 'items', 'revisions', 'statusHistories', 'deliveries']),
                'share_url' => $shareUrl,
                'access_token' => $tokenData['plain'],
            ];
        });

        $sentQuotation = $result['quotation'];
        $customerUser = $sentQuotation->user ?? $sentQuotation->customer?->user;
        if ($customerUser !== null && ! $customerUser->isAdmin() && $customerUser->is_active) {
            $eventType = $sentQuotation->current_revision_number > 1 ? 'revised' : 'issued';
            $customerUser->notify(new CustomerQuotationNotification($sentQuotation, $eventType));
        }

        return $result;
    }

    /**
     * Rotate and return a new unguessable customer link for sharing an already issued quotation.
     *
     * @return array{share_url: string, access_token: string}
     */
    public function generateCustomerLink(Quotation $quotation, User $actor): array
    {
        if ($quotation->status === QuotationStatus::Draft) {
            throw ValidationException::withMessages([
                'status' => ['Issue the draft quotation before generating a customer share link.'],
            ]);
        }

        $tokenData = GuestAccessTokenStore::generate();

        DB::transaction(function () use ($quotation, $tokenData, $actor): void {
            $quotation->update(['access_token_hash' => $tokenData['hash']]);

            QuotationDelivery::query()->create([
                'quotation_id' => $quotation->id,
                'revision_number' => $quotation->current_revision_number,
                'channel' => 'manual_share',
                'recipient' => $quotation->customer_snapshot['email'] ?? $quotation->customer_snapshot['phone_number'] ?? null,
                'status' => 'recorded',
                'notes' => 'Customer access link generated for manual sharing.',
                'recorded_by' => $actor->id,
                'created_at' => now(),
            ]);
        });

        return [
            'share_url' => Route::has('customer.quotations.show')
                ? route('customer.quotations.show', [
                    'reference' => $quotation->quotation_number,
                    'token' => $tokenData['plain'],
                ])
                : route('admin.quotations.show', ['id' => $quotation->id]),
            'access_token' => $tokenData['plain'],
        ];
    }

    /**
     * Create a new immutable quotation revision without overwriting previously issued versions.
     *
     * @param  array<string, mixed>  $data
     * @return array{quotation: Quotation, share_url: string|null, access_token: string|null}
     */
    public function revise(Quotation $quotation, array $data, User $actor): array
    {
        if (! $quotation->status->canRevise()) {
            throw ValidationException::withMessages([
                'status' => ['A new revision can only be created from Sent, Changes Requested, Declined, or Expired quotations.'],
            ]);
        }

        $calculated = $this->calculator->calculateTotals(
            items: $data['items'],
            discountType: (string) ($data['discount_type'] ?? 'none'),
            discountValue: $data['discount_value'] ?? '0.00',
            taxRate: $data['tax_rate'] ?? null,
        );

        $revised = DB::transaction(function () use ($quotation, $data, $calculated, $actor): Quotation {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            if (! $locked->status->canRevise()) {
                throw ValidationException::withMessages([
                    'status' => ['This quotation can no longer be revised.'],
                ]);
            }

            $previousStatus = $locked->status->value;
            $nextRevisionNumber = $locked->current_revision_number + 1;

            QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->update(['is_superseded' => true]);

            $locked->update([
                'current_revision_number' => $nextRevisionNumber,
                'status' => QuotationStatus::Draft,
                'currency' => strtoupper((string) ($data['currency'] ?? $locked->currency)),
                'quotation_date' => $data['quotation_date'] ?? now()->toDateString(),
                'valid_until' => $data['valid_until'] ?? $locked->valid_until,
                'estimated_completion_date' => array_key_exists('estimated_completion_date', $data)
                    ? $data['estimated_completion_date']
                    : $locked->estimated_completion_date,
                'subtotal' => $calculated['subtotal'],
                'discount_type' => $calculated['discount_type'],
                'discount_value' => $calculated['discount_value'],
                'discount_amount' => $calculated['discount_amount'],
                'tax_rate' => $calculated['tax_rate'],
                'tax_amount' => $calculated['tax_amount'],
                'grand_total' => $calculated['grand_total'],
                'terms_and_conditions' => array_key_exists('terms_and_conditions', $data)
                    ? $this->nullableText($data['terms_and_conditions'])
                    : $locked->terms_and_conditions,
                'customer_notes' => array_key_exists('customer_notes', $data)
                    ? $this->nullableText($data['customer_notes'])
                    : $locked->customer_notes,
                'private_notes' => array_key_exists('private_notes', $data)
                    ? $this->nullableText($data['private_notes'])
                    : $locked->private_notes,
                'declined_at' => null,
                'expired_at' => null,
                'updated_by' => $actor->id,
            ]);

            $locked->items()->delete();
            foreach ($calculated['items'] as $idx => $itemData) {
                $locked->items()->create([
                    ...$itemData,
                    'sort_order' => $idx,
                ]);
            }

            QuotationRevision::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $nextRevisionNumber,
                'status' => QuotationStatus::Draft,
                'currency' => $locked->currency,
                'quotation_date' => $locked->quotation_date,
                'valid_until' => $locked->valid_until,
                'estimated_completion_date' => $locked->estimated_completion_date,
                'customer_snapshot' => $locked->customer_snapshot,
                'boat_snapshot' => $locked->boat_snapshot,
                'configuration' => $locked->configuration,
                'boat_model_asset_id' => $locked->boat_model_asset_id,
                'model_version' => $locked->model_version,
                'items_snapshot' => $calculated['items'],
                'subtotal' => $calculated['subtotal'],
                'discount_type' => $calculated['discount_type'],
                'discount_value' => $calculated['discount_value'],
                'discount_amount' => $calculated['discount_amount'],
                'tax_rate' => $calculated['tax_rate'],
                'tax_amount' => $calculated['tax_amount'],
                'grand_total' => $calculated['grand_total'],
                'terms_and_conditions' => $locked->terms_and_conditions,
                'customer_notes' => $locked->customer_notes,
                'revision_reason' => trim((string) $data['revision_reason']),
                'is_superseded' => false,
                'created_by' => $actor->id,
                'created_at' => now(),
            ]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $nextRevisionNumber,
                'previous_status' => $previousStatus,
                'new_status' => QuotationStatus::Draft->value,
                'changed_by_user_id' => $actor->id,
                'actor_type' => 'admin',
                'remarks' => "Created Revision #{$nextRevisionNumber}: ".trim((string) $data['revision_reason']),
                'created_at' => now(),
            ]);

            return $locked;
        });

        if (! empty($data['issue_immediately'])) {
            return $this->send($revised, $actor, true);
        }

        return [
            'quotation' => $revised->fresh(['items', 'revisions', 'statusHistories']),
            'share_url' => null,
            'access_token' => null,
        ];
    }

    public function cancel(Quotation $quotation, string $reason, User $actor): Quotation
    {
        return DB::transaction(function () use ($quotation, $reason, $actor): Quotation {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            if (in_array($locked->status, [QuotationStatus::Cancelled, QuotationStatus::ConvertedToOrder], true)) {
                throw ValidationException::withMessages([
                    'status' => ['Converted or already cancelled quotations cannot be cancelled.'],
                ]);
            }

            $previous = $locked->status->value;
            $locked->update([
                'status' => QuotationStatus::Cancelled,
                'cancelled_at' => now(),
                'updated_by' => $actor->id,
            ]);

            QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->update(['status' => QuotationStatus::Cancelled->value]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $locked->current_revision_number,
                'previous_status' => $previous,
                'new_status' => QuotationStatus::Cancelled->value,
                'changed_by_user_id' => $actor->id,
                'actor_type' => 'admin',
                'remarks' => trim($reason),
                'created_at' => now(),
            ]);

            return $locked->fresh(['items', 'revisions', 'statusHistories']);
        });
    }

    /**
     * @return array<string, mixed>
     */
    public function detailPayload(Quotation $quotation): array
    {
        $quotation->loadMissing([
            'customizationRequest.assets',
            'customer',
            'boatModel.category',
            'boatModelAsset',
            'items',
            'revisions.creator:id,name',
            'statusHistories.changedBy:id,name',
            'acceptances',
            'deliveries.recordedBy:id,name',
            'order',
        ]);

        if ($quotation->status === QuotationStatus::Sent && $quotation->isExpiredByDate()) {
            $quotation = $this->markExpired($quotation);
        }

        $historical = HistoricalModelPayload::build(
            requestRecord: $quotation->customizationRequest,
            historicalAsset: $quotation->boatModelAsset,
            boatModel: $quotation->boatModel,
            modelVersion: $quotation->model_version,
            boatSnapshot: is_array($quotation->boat_snapshot) ? $quotation->boat_snapshot : [],
            useSignedCustomerUrls: false,
        );

        $latestAcceptance = $quotation->acceptances
            ->firstWhere('revision_number', $quotation->current_revision_number)
            ?? $quotation->acceptances->first();

        return [
            'id' => $quotation->id,
            'quotationNumber' => $quotation->quotation_number,
            'customizationRequestId' => $quotation->customization_request_id,
            'customizationRequestReference' => $quotation->customizationRequest?->reference_number,
            'status' => $quotation->status->value,
            'statusLabel' => $quotation->status->label(),
            'currentRevisionNumber' => $quotation->current_revision_number,
            'currency' => $quotation->currency,
            'quotationDate' => $quotation->quotation_date?->toDateString(),
            'validUntil' => $quotation->valid_until?->toDateString(),
            'estimatedCompletionDate' => $quotation->estimated_completion_date?->toDateString(),
            'subtotal' => (string) $quotation->subtotal,
            'discountType' => $quotation->discount_type->value,
            'discountValue' => (string) $quotation->discount_value,
            'discountAmount' => (string) $quotation->discount_amount,
            'taxRate' => $quotation->tax_rate !== null ? (string) $quotation->tax_rate : null,
            'taxAmount' => (string) $quotation->tax_amount,
            'grandTotal' => (string) $quotation->grand_total,
            'termsAndConditions' => $quotation->terms_and_conditions,
            'customerNotes' => $quotation->customer_notes,
            'privateNotes' => $quotation->private_notes,
            'issuedAt' => $quotation->issued_at?->toIso8601String(),
            'acceptedAt' => $quotation->accepted_at?->toIso8601String(),
            'declinedAt' => $quotation->declined_at?->toIso8601String(),
            'expiredAt' => $quotation->expired_at?->toIso8601String(),
            'cancelledAt' => $quotation->cancelled_at?->toIso8601String(),
            'convertedAt' => $quotation->converted_at?->toIso8601String(),
            'canEditDraft' => $quotation->status->canEditDraft(),
            'canIssue' => $quotation->status === QuotationStatus::Draft && $quotation->items->isNotEmpty(),
            'canRevise' => $quotation->status->canRevise(),
            'canCancel' => ! in_array($quotation->status, [QuotationStatus::Cancelled, QuotationStatus::ConvertedToOrder], true),
            'canConvertToOrder' => $quotation->status->canConvertToOrder() && $quotation->order === null,
            'customerId' => $quotation->customer_id,
            'customerSnapshot' => $quotation->customer_snapshot,
            'boatSnapshot' => $quotation->boat_snapshot,
            'configuration' => $quotation->configuration,
            'modelVersion' => $quotation->model_version,
            'schemaVersion' => $quotation->schema_version,
            ...$historical,
            'items' => $quotation->items->map(fn ($item) => [
                'id' => $item->id,
                'pricingRuleId' => $item->pricing_rule_id,
                'itemType' => $item->item_type,
                'description' => $item->description,
                'quantity' => (string) $item->quantity,
                'unitRate' => (string) $item->unit_rate,
                'amount' => (string) $item->amount,
                'isManual' => $item->is_manual,
            ])->values()->all(),
            'revisions' => $quotation->revisions->map(fn (QuotationRevision $rev) => [
                'id' => $rev->id,
                'revisionNumber' => $rev->revision_number,
                'status' => $rev->status->value,
                'statusLabel' => $rev->status->label(),
                'currency' => $rev->currency,
                'quotationDate' => $rev->quotation_date?->toDateString(),
                'validUntil' => $rev->valid_until?->toDateString(),
                'subtotal' => (string) $rev->subtotal,
                'discountAmount' => (string) $rev->discount_amount,
                'taxAmount' => (string) $rev->tax_amount,
                'grandTotal' => (string) $rev->grand_total,
                'itemsSnapshot' => $rev->items_snapshot,
                'revisionReason' => $rev->revision_reason,
                'isSuperseded' => $rev->is_superseded,
                'createdBy' => $rev->creator?->name ?? 'Admin',
                'createdAt' => $rev->created_at?->toIso8601String(),
            ])->values()->all(),
            'statusHistories' => $quotation->statusHistories->map(fn (QuotationStatusHistory $hist) => [
                'id' => $hist->id,
                'revisionNumber' => $hist->revision_number,
                'previousStatus' => $hist->previous_status,
                'newStatus' => $hist->new_status,
                'actorType' => $hist->actor_type,
                'changedBy' => $hist->changedBy?->name ?? ucfirst($hist->actor_type),
                'remarks' => $hist->remarks,
                'createdAt' => $hist->created_at?->toIso8601String(),
            ])->values()->all(),
            'latestAcceptance' => $latestAcceptance ? [
                'id' => $latestAcceptance->id,
                'revisionNumber' => $latestAcceptance->revision_number,
                'acceptedAmount' => (string) $latestAcceptance->accepted_amount,
                'currency' => $latestAcceptance->currency,
                'termsSnapshot' => $latestAcceptance->terms_snapshot,
                'customerRemarks' => $latestAcceptance->customer_remarks,
                'acceptedAt' => $latestAcceptance->accepted_at?->toIso8601String(),
            ] : null,
            'deliveries' => $quotation->deliveries->map(fn (QuotationDelivery $del) => [
                'id' => $del->id,
                'revisionNumber' => $del->revision_number,
                'channel' => $del->channel,
                'recipient' => $del->recipient,
                'status' => $del->status,
                'notes' => $del->notes,
                'recordedBy' => $del->recordedBy?->name ?? 'Admin',
                'createdAt' => $del->created_at?->toIso8601String(),
            ])->values()->all(),
            'linkedOrder' => $quotation->order ? [
                'id' => $quotation->order->id,
                'orderNumber' => $quotation->order->order_number,
                'status' => $quotation->order->status->value,
                'statusLabel' => $quotation->order->status->label(),
            ] : null,
        ];
    }

    public function markExpired(Quotation $quotation): Quotation
    {
        return DB::transaction(function () use ($quotation): Quotation {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();
            if ($locked->status === QuotationStatus::Sent && $locked->isExpiredByDate()) {
                $locked->update([
                    'status' => QuotationStatus::Expired,
                    'expired_at' => now(),
                ]);

                QuotationRevision::query()
                    ->where('quotation_id', $locked->id)
                    ->where('revision_number', $locked->current_revision_number)
                    ->update(['status' => QuotationStatus::Expired->value]);

                QuotationStatusHistory::query()->create([
                    'quotation_id' => $locked->id,
                    'revision_number' => $locked->current_revision_number,
                    'previous_status' => QuotationStatus::Sent->value,
                    'new_status' => QuotationStatus::Expired->value,
                    'changed_by_user_id' => null,
                    'actor_type' => 'system',
                    'remarks' => 'Quotation automatically marked expired past valid until date.',
                    'created_at' => now(),
                ]);
            }

            return $locked->fresh([
                'customizationRequest.assets',
                'customer',
                'boatModel.category',
                'boatModelAsset',
                'items',
                'revisions.creator:id,name',
                'statusHistories.changedBy:id,name',
                'acceptances',
                'deliveries.recordedBy:id,name',
                'order',
            ]);
        });
    }

    private function nullableText(?string $value): ?string
    {
        if ($value === null) {
            return null;
        }
        $trimmed = trim($value);

        return $trimmed !== '' ? $trimmed : null;
    }
}
