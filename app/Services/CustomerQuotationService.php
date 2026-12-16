<?php

namespace App\Services;

use App\Enums\QuotationStatus;
use App\Models\Quotation;
use App\Models\QuotationAcceptance;
use App\Models\QuotationRevision;
use App\Models\QuotationStatusHistory;
use App\Models\User;
use App\Notifications\QuotationAcceptedNotification;
use App\Notifications\QuotationChangesRequestedNotification;
use App\Notifications\QuotationDeclinedNotification;
use App\Services\Admin\AdminQuotationService;
use App\Support\HistoricalModelPayload;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Notification;
use Illuminate\Validation\ValidationException;

class CustomerQuotationService
{
    public function __construct(
        private AdminQuotationService $adminQuotationService,
    ) {}

    /**
     * Build customer-safe quotation portal payload (excludes private administrative notes).
     *
     * @return array<string, mixed>
     */
    public function customerPayload(Quotation $quotation, ?string $guestToken = null): array
    {
        $quotation->loadMissing([
            'customizationRequest.assets',
            'boatModel.category',
            'boatModelAsset',
            'items',
            'acceptances',
            'order',
        ]);

        if ($quotation->status === QuotationStatus::Sent && $quotation->isExpiredByDate()) {
            $quotation = $this->adminQuotationService->markExpired($quotation);
        }

        $historical = HistoricalModelPayload::build(
            requestRecord: $quotation->customizationRequest,
            historicalAsset: $quotation->boatModelAsset,
            boatModel: $quotation->boatModel,
            modelVersion: $quotation->model_version,
            boatSnapshot: is_array($quotation->boat_snapshot) ? $quotation->boat_snapshot : [],
            useSignedCustomerUrls: true,
        );

        $latestAcceptance = $quotation->acceptances
            ->firstWhere('revision_number', $quotation->current_revision_number);

        $canRespond = $quotation->status->canCustomerRespond() && ! $quotation->isExpiredByDate();

        return [
            'id' => $quotation->id,
            'quotationNumber' => $quotation->quotation_number,
            'customizationRequestReference' => $quotation->customizationRequest?->reference_number,
            'revisionNumber' => $quotation->current_revision_number,
            'status' => $quotation->status->value,
            'statusLabel' => $quotation->status->label(),
            'currency' => $quotation->currency,
            'quotationDate' => $quotation->quotation_date?->toDateString(),
            'validUntil' => $quotation->valid_until?->toDateString(),
            'estimatedCompletionDate' => $quotation->estimated_completion_date?->toDateString(),
            'isExpired' => $quotation->status === QuotationStatus::Expired || $quotation->isExpiredByDate(),
            'canRespond' => $canRespond,
            'subtotal' => (string) $quotation->subtotal,
            'discountType' => $quotation->discount_type->value,
            'discountValue' => (string) $quotation->discount_value,
            'discountAmount' => (string) $quotation->discount_amount,
            'taxRate' => $quotation->tax_rate !== null ? (string) $quotation->tax_rate : null,
            'taxAmount' => (string) $quotation->tax_amount,
            'grandTotal' => (string) $quotation->grand_total,
            'termsAndConditions' => $quotation->terms_and_conditions,
            'customerNotes' => $quotation->customer_notes,
            'customerSnapshot' => $quotation->customer_snapshot,
            'boatSnapshot' => $quotation->boat_snapshot,
            'configuration' => $quotation->configuration,
            'modelVersion' => $quotation->model_version,
            ...$historical,
            'items' => $quotation->items->map(fn ($item) => [
                'id' => $item->id,
                'itemType' => $item->item_type,
                'description' => $item->description,
                'quantity' => (string) $item->quantity,
                'unitRate' => (string) $item->unit_rate,
                'amount' => (string) $item->amount,
            ])->values()->all(),
            'acceptance' => $latestAcceptance ? [
                'revisionNumber' => $latestAcceptance->revision_number,
                'acceptedAmount' => (string) $latestAcceptance->accepted_amount,
                'currency' => $latestAcceptance->currency,
                'acceptedAt' => $latestAcceptance->accepted_at?->toIso8601String(),
                'customerRemarks' => $latestAcceptance->customer_remarks,
            ] : null,
            'linkedOrder' => $quotation->order ? [
                'orderNumber' => $quotation->order->order_number,
                'status' => $quotation->order->status->value,
                'statusLabel' => $quotation->order->status->label(),
            ] : null,
            'pdfUrl' => route('customer.quotations.pdf', [
                'reference' => $quotation->quotation_number,
                ...($guestToken ? ['token' => $guestToken] : []),
            ]),
        ];
    }

    /**
     * Accept the active revision of an issued quotation transactionally with idempotency and revision locks.
     *
     * @param  array<string, mixed>  $data
     */
    public function accept(
        Quotation $quotation,
        array $data,
        ?User $actor,
        ?string $ip = null,
        ?string $userAgent = null,
    ): QuotationAcceptance {
        $idempotencyKey = isset($data['idempotency_key']) && trim((string) $data['idempotency_key']) !== ''
            ? trim((string) $data['idempotency_key'])
            : null;

        if ($idempotencyKey !== null) {
            $existing = QuotationAcceptance::query()
                ->where('quotation_id', $quotation->id)
                ->where('idempotency_key', $idempotencyKey)
                ->first();

            if ($existing !== null) {
                return $existing;
            }
        }

        if ($quotation->status === QuotationStatus::Sent && $quotation->isExpiredByDate()) {
            $this->adminQuotationService->markExpired($quotation);
            throw ValidationException::withMessages([
                'quotation' => ['This quotation has expired and can no longer be accepted.'],
            ]);
        }

        $acceptance = DB::transaction(function () use ($quotation, $data, $actor, $ip, $userAgent, $idempotencyKey): QuotationAcceptance {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === QuotationStatus::Sent && $locked->isExpiredByDate()) {
                $locked->update([
                    'status' => QuotationStatus::Expired,
                    'expired_at' => now(),
                ]);
                throw ValidationException::withMessages([
                    'quotation' => ['This quotation has expired and can no longer be accepted.'],
                ]);
            }

            if ($locked->status !== QuotationStatus::Sent) {
                throw ValidationException::withMessages([
                    'quotation' => ["Quotation in \"{$locked->status->label()}\" status cannot be accepted."],
                ]);
            }

            if (isset($data['revision_number']) && (int) $data['revision_number'] !== $locked->current_revision_number) {
                throw ValidationException::withMessages([
                    'revision_number' => ['This quotation revision has been superseded by a newer revision. Please refresh to review the latest terms and pricing.'],
                ]);
            }

            $activeRevision = QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->where('is_superseded', false)
                ->firstOrFail();

            $now = now();

            try {
                $record = QuotationAcceptance::query()->create([
                    'quotation_id' => $locked->id,
                    'quotation_revision_id' => $activeRevision->id,
                    'revision_number' => $locked->current_revision_number,
                    'customer_id' => $locked->customer_id,
                    'user_id' => $actor?->id,
                    'accepted_amount' => $activeRevision->grand_total,
                    'currency' => $activeRevision->currency,
                    'terms_snapshot' => $activeRevision->terms_and_conditions,
                    'confirmed_configuration' => true,
                    'confirmed_pricing' => true,
                    'confirmed_terms' => true,
                    'customer_remarks' => isset($data['customer_remarks']) && trim((string) $data['customer_remarks']) !== ''
                        ? trim((string) $data['customer_remarks'])
                        : null,
                    'accepted_ip' => $ip,
                    'user_agent' => $userAgent ? substr($userAgent, 0, 512) : null,
                    'idempotency_key' => $idempotencyKey,
                    'accepted_at' => $now,
                    'created_at' => $now,
                ]);
            } catch (UniqueConstraintViolationException) {
                $existing = QuotationAcceptance::query()
                    ->where('quotation_id', $locked->id)
                    ->where('revision_number', $locked->current_revision_number)
                    ->first();

                if ($existing !== null) {
                    return $existing;
                }

                throw ValidationException::withMessages([
                    'quotation' => ['This quotation revision has already been accepted.'],
                ]);
            }

            $locked->update([
                'status' => QuotationStatus::Accepted,
                'accepted_at' => $now,
            ]);

            $activeRevision->update([
                'status' => QuotationStatus::Accepted,
            ]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $locked->current_revision_number,
                'previous_status' => QuotationStatus::Sent->value,
                'new_status' => QuotationStatus::Accepted->value,
                'changed_by_user_id' => $actor?->id,
                'actor_type' => 'customer',
                'remarks' => $record->customer_remarks ?: "Customer accepted Revision #{$locked->current_revision_number}.",
                'created_at' => $now,
            ]);

            return $record;
        });

        if ($acceptance->wasRecentlyCreated) {
            $admins = User::query()->activeAdmins()->get();
            if ($admins->isNotEmpty()) {
                Notification::send($admins, new QuotationAcceptedNotification($quotation->fresh(), $acceptance->revision_number));
            }
        }

        return $acceptance;
    }

    public function decline(Quotation $quotation, ?string $remarks, ?User $actor): Quotation
    {
        if ($quotation->status === QuotationStatus::Sent && $quotation->isExpiredByDate()) {
            $this->adminQuotationService->markExpired($quotation);
            throw ValidationException::withMessages([
                'quotation' => ['This quotation has already expired.'],
            ]);
        }

        $updated = DB::transaction(function () use ($quotation, $remarks, $actor): Quotation {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === QuotationStatus::Sent && $locked->isExpiredByDate()) {
                throw ValidationException::withMessages([
                    'quotation' => ['This quotation has already expired.'],
                ]);
            }

            if ($locked->status !== QuotationStatus::Sent) {
                throw ValidationException::withMessages([
                    'quotation' => ["Quotation in \"{$locked->status->label()}\" status cannot be declined."],
                ]);
            }

            $now = now();
            $cleanRemarks = $remarks !== null && trim($remarks) !== '' ? trim($remarks) : null;

            $locked->update([
                'status' => QuotationStatus::Declined,
                'declined_at' => $now,
            ]);

            QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->update(['status' => QuotationStatus::Declined->value]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $locked->current_revision_number,
                'previous_status' => QuotationStatus::Sent->value,
                'new_status' => QuotationStatus::Declined->value,
                'changed_by_user_id' => $actor?->id,
                'actor_type' => 'customer',
                'remarks' => $cleanRemarks ?? 'Customer declined the quotation.',
                'created_at' => $now,
            ]);

            return $locked->fresh();
        });

        $admins = User::query()->activeAdmins()->get();
        if ($admins->isNotEmpty()) {
            Notification::send($admins, new QuotationDeclinedNotification($updated, $updated->current_revision_number, $remarks));
        }

        return $updated;
    }

    public function requestChanges(Quotation $quotation, string $remarks, ?User $actor): Quotation
    {
        if ($quotation->status === QuotationStatus::Sent && $quotation->isExpiredByDate()) {
            $this->adminQuotationService->markExpired($quotation);
            throw ValidationException::withMessages([
                'quotation' => ['This quotation has expired. Please contact the yard for a new revision.'],
            ]);
        }

        $trimmed = trim($remarks);

        $updated = DB::transaction(function () use ($quotation, $trimmed, $actor): Quotation {
            $locked = Quotation::query()->whereKey($quotation->id)->lockForUpdate()->firstOrFail();

            if ($locked->status === QuotationStatus::Sent && $locked->isExpiredByDate()) {
                throw ValidationException::withMessages([
                    'quotation' => ['This quotation has expired. Please contact the yard for a new revision.'],
                ]);
            }

            if ($locked->status !== QuotationStatus::Sent) {
                throw ValidationException::withMessages([
                    'quotation' => ["Cannot request changes while quotation is \"{$locked->status->label()}\"."],
                ]);
            }

            $locked->update([
                'status' => QuotationStatus::ChangesRequested,
            ]);

            QuotationRevision::query()
                ->where('quotation_id', $locked->id)
                ->where('revision_number', $locked->current_revision_number)
                ->update(['status' => QuotationStatus::ChangesRequested->value]);

            QuotationStatusHistory::query()->create([
                'quotation_id' => $locked->id,
                'revision_number' => $locked->current_revision_number,
                'previous_status' => QuotationStatus::Sent->value,
                'new_status' => QuotationStatus::ChangesRequested->value,
                'changed_by_user_id' => $actor?->id,
                'actor_type' => 'customer',
                'remarks' => $trimmed,
                'created_at' => now(),
            ]);

            return $locked->fresh();
        });

        $admins = User::query()->activeAdmins()->get();
        if ($admins->isNotEmpty()) {
            Notification::send($admins, new QuotationChangesRequestedNotification($updated, $updated->current_revision_number, $trimmed));
        }

        return $updated;
    }
}
