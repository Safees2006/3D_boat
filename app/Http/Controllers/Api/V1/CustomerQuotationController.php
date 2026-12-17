<?php

namespace App\Http\Controllers\Api\V1;

use App\Enums\QuotationStatus;
use App\Http\Requests\Customer\AcceptQuotationRequest;
use App\Http\Requests\Customer\DeclineQuotationRequest;
use App\Http\Requests\Customer\RequestQuotationChangesRequest;
use App\Http\Resources\Api\V1\CustomerQuotationResource;
use App\Models\Quotation;
use App\Services\CustomerQuotationService;
use App\Services\QuotationPdfService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;

class CustomerQuotationController extends ApiController
{
    public function __construct(
        private CustomerQuotationService $customerQuotationService,
        private QuotationPdfService $pdfService,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user === null) {
            return $this->error('Authentication required.', 401);
        }

        $statusFilter = $request->query('status');
        if (is_string($statusFilter) && $statusFilter !== '') {
            $parsedStatus = QuotationStatus::tryFrom($statusFilter);
            if ($parsedStatus === null || $parsedStatus === QuotationStatus::Draft) {
                return $this->error('Invalid quotation status filter.', 422);
            }
        }

        $quotations = Quotation::query()
            ->with(['customizationRequest:id,reference_number'])
            ->where('status', '!=', QuotationStatus::Draft)
            ->where(function (Builder $query) use ($user) {
                $query->where('user_id', $user->id)
                    ->orWhereHas('customer', fn (Builder $cq) => $cq->where('user_id', $user->id));
            })
            ->when(is_string($statusFilter) && $statusFilter !== '', fn (Builder $q) => $q->where('status', $statusFilter))
            ->orderByDesc('quotation_date')
            ->orderByDesc('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            CustomerQuotationResource::collection($quotations),
            'Customer quotations retrieved.',
        );
    }

    public function show(Request $request, string $reference): JsonResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($user)->allows('viewCustomer', [$quotation, $token])) {
            return $this->error('You are not authorized to view this quotation.', 403);
        }

        return $this->success(
            ['quotation' => $this->customerQuotationService->customerPayload($quotation, $token)],
            'Quotation retrieved.',
        );
    }

    public function pdf(Request $request, string $reference): HttpResponse|JsonResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($user)->allows('viewCustomer', [$quotation, $token])) {
            return $this->error('You are not authorized to download this quotation PDF.', 403);
        }

        return $this->pdfService->download($quotation);
    }

    public function accept(AcceptQuotationRequest $request, string $reference): JsonResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($user)->allows('respondCustomer', [$quotation, $token])) {
            return $this->error('You are not authorized to accept this quotation.', 403);
        }

        $acceptance = $this->customerQuotationService->accept(
            quotation: $quotation,
            data: $request->validated(),
            actor: $user,
            ip: $request->ip(),
            userAgent: $request->userAgent(),
        );

        return $this->success([
            'quotation' => new CustomerQuotationResource($quotation->fresh()),
            'acceptance' => [
                'id' => $acceptance->id,
                'revision_number' => $acceptance->revision_number,
                'accepted_amount' => (string) $acceptance->accepted_amount,
                'currency' => $acceptance->currency,
                'accepted_at' => $acceptance->accepted_at?->toIso8601String(),
            ],
        ], 'Quotation accepted.');
    }

    public function decline(DeclineQuotationRequest $request, string $reference): JsonResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($user)->allows('respondCustomer', [$quotation, $token])) {
            return $this->error('You are not authorized to decline this quotation.', 403);
        }

        $updated = $this->customerQuotationService->decline(
            quotation: $quotation,
            remarks: $request->validated('remarks'),
            actor: $user,
        );

        return $this->success(
            ['quotation' => new CustomerQuotationResource($updated)],
            'Quotation declined.',
        );
    }

    public function requestChanges(RequestQuotationChangesRequest $request, string $reference): JsonResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($user)->allows('respondCustomer', [$quotation, $token])) {
            return $this->error('You are not authorized to request changes for this quotation.', 403);
        }

        $updated = $this->customerQuotationService->requestChanges(
            quotation: $quotation,
            remarks: (string) $request->validated('remarks'),
            actor: $user,
        );

        return $this->success(
            ['quotation' => new CustomerQuotationResource($updated)],
            'Quotation change request submitted.',
        );
    }
}
