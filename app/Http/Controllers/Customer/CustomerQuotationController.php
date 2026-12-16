<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\AcceptQuotationRequest;
use App\Http\Requests\Customer\DeclineQuotationRequest;
use App\Http\Requests\Customer\RequestQuotationChangesRequest;
use App\Models\Quotation;
use App\Services\CustomerQuotationService;
use App\Services\QuotationPdfService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CustomerQuotationController extends Controller
{
    public function __construct(
        private CustomerQuotationService $customerQuotationService,
        private QuotationPdfService $pdfService,
    ) {}

    public function show(Request $request, string $reference): Response
    {
        $quotation = Quotation::query()
            ->with(['customer', 'order'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($request->user())->allows('viewCustomer', [$quotation, $token])) {
            abort(403, 'Valid customer authorization or access token is required to view this quotation.');
        }

        if ($token !== null) {
            GuestAccessTokenStore::rememberQuotationToken($request, $reference, $token);
        }

        return Inertia::render('customer/quotation-show', [
            'quotation' => $this->customerQuotationService->customerPayload($quotation, $token),
        ]);
    }

    public function pdf(Request $request, string $reference): HttpResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($request->user())->allows('viewCustomer', [$quotation, $token])) {
            abort(403, 'Valid customer authorization or access token is required to download this quotation PDF.');
        }

        return $this->pdfService->download($quotation);
    }

    public function accept(AcceptQuotationRequest $request, string $reference): RedirectResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($request->user())->allows('respondCustomer', [$quotation, $token])) {
            abort(403, 'You are not authorized to accept this quotation.');
        }

        $this->customerQuotationService->accept(
            quotation: $quotation,
            data: $request->validated(),
            actor: $request->user(),
            ip: $request->ip(),
            userAgent: $request->userAgent(),
        );

        return back()->with('success', 'Quotation accepted! Our yard team will now confirm your order.');
    }

    public function decline(DeclineQuotationRequest $request, string $reference): RedirectResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($request->user())->allows('respondCustomer', [$quotation, $token])) {
            abort(403, 'You are not authorized to decline this quotation.');
        }

        $this->customerQuotationService->decline(
            quotation: $quotation,
            remarks: $request->validated('remarks'),
            actor: $request->user(),
        );

        return back()->with('success', 'Quotation response recorded.');
    }

    public function requestChanges(RequestQuotationChangesRequest $request, string $reference): RedirectResponse
    {
        $quotation = Quotation::query()
            ->with(['customer'])
            ->where('quotation_number', $reference)
            ->firstOrFail();

        $token = GuestAccessTokenStore::resolveQuotationToken($request, $reference);
        if (! Gate::forUser($request->user())->allows('respondCustomer', [$quotation, $token])) {
            abort(403, 'You are not authorized to request changes for this quotation.');
        }

        $this->customerQuotationService->requestChanges(
            quotation: $quotation,
            remarks: (string) $request->validated('remarks'),
            actor: $request->user(),
        );

        return back()->with('success', 'Change request submitted to our boatyard team.');
    }
}
