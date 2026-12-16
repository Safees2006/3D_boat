<?php

namespace App\Http\Controllers\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Enums\QuotationStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\CancelAdminQuotationRequest;
use App\Http\Requests\Admin\ConvertQuotationToOrderRequest;
use App\Http\Requests\Admin\IndexAdminQuotationRequest;
use App\Http\Requests\Admin\ReviseAdminQuotationRequest;
use App\Http\Requests\Admin\StoreAdminQuotationRequest;
use App\Http\Requests\Admin\UpdateAdminQuotationRequest;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\Quotation;
use App\Services\Admin\AdminOrderService;
use App\Services\Admin\AdminQuotationService;
use App\Services\BoatPricingCalculatorService;
use App\Services\QuotationPdfService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class AdminQuotationController extends Controller
{
    public function __construct(
        private AdminQuotationService $quotationService,
        private AdminOrderService $orderService,
        private QuotationPdfService $pdfService,
        private BoatPricingCalculatorService $calculator,
    ) {}

    public function index(IndexAdminQuotationRequest $request): Response
    {
        $this->authorize('viewAny', Quotation::class);

        $validated = $request->validated();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->quotationService->paginate($validated, $perPage);

        $quotations = $paginator->through(fn (Quotation $q) => [
            'id' => $q->id,
            'quotationNumber' => $q->quotation_number,
            'customizationRequestReference' => $q->customizationRequest?->reference_number,
            'customerName' => $q->customer_snapshot['full_name'] ?? $q->customer?->full_name ?? 'Customer',
            'boatModelName' => $q->boat_snapshot['name'] ?? $q->boatModel?->name ?? 'Fishing Boat',
            'boatName' => $q->configuration['boatName']['text'] ?? '',
            'revisionNumber' => $q->current_revision_number,
            'quotationDate' => $q->quotation_date?->toDateString(),
            'validUntil' => $q->valid_until?->toDateString(),
            'grandTotal' => (string) $q->grand_total,
            'currency' => $q->currency,
            'status' => $q->status->value,
            'statusLabel' => $q->status->label(),
            'linkedOrderNumber' => $q->order?->order_number,
            'linkedOrderId' => $q->order?->id,
        ]);

        $approvedRequests = CustomizationRequest::query()
            ->where('status', CustomizationRequestStatus::Approved->value)
            ->orderByDesc('id')
            ->limit(25)
            ->get(['id', 'reference_number', 'customer_snapshot', 'boat_snapshot'])
            ->map(fn (CustomizationRequest $r) => [
                'id' => $r->id,
                'referenceNumber' => $r->reference_number,
                'customerName' => $r->customer_snapshot['full_name'] ?? 'Customer',
                'boatName' => $r->boat_snapshot['name'] ?? 'Boat',
            ])
            ->values()
            ->all();

        $statuses = array_map(
            static fn (QuotationStatus $s) => ['value' => $s->value, 'label' => $s->label()],
            QuotationStatus::cases(),
        );

        $boatModels = BoatModel::query()->orderBy('name')->get(['id', 'name', 'model_number'])->map(fn ($b) => [
            'id' => $b->id,
            'name' => $b->name,
            'modelNumber' => $b->model_number,
        ])->values()->all();

        $customers = Customer::query()->orderBy('full_name')->limit(100)->get(['id', 'full_name', 'phone_number'])->map(fn ($c) => [
            'id' => $c->id,
            'fullName' => $c->full_name,
            'phoneNumber' => $c->phone_number,
        ])->values()->all();

        return Inertia::render('admin/quotations/index', [
            'quotations' => $quotations,
            'approvedRequests' => $approvedRequests,
            'statuses' => $statuses,
            'boatModels' => $boatModels,
            'customers' => $customers,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
                'customer_id' => (string) ($validated['customer_id'] ?? ''),
                'boat_model_id' => (string) ($validated['boat_model_id'] ?? ''),
                'date_from' => (string) ($validated['date_from'] ?? ''),
                'date_to' => (string) ($validated['date_to'] ?? ''),
                'sort_by' => (string) ($validated['sort_by'] ?? 'quotation_date'),
                'sort_dir' => (string) ($validated['sort_dir'] ?? 'desc'),
            ],
        ]);
    }

    public function create(Request $request, string $reference): Response
    {
        $this->authorize('create', Quotation::class);

        $requestRecord = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $currency = $request->query('currency') ? (string) $request->query('currency') : null;
        $prepared = $this->quotationService->prepareCreatePayload($requestRecord, $currency);

        return Inertia::render('admin/quotations/create', [
            ...$prepared,
            'currencies' => config('boatcraft.supported_currencies', ['LKR', 'USD', 'EUR', 'GBP']),
        ]);
    }

    public function store(StoreAdminQuotationRequest $request): RedirectResponse
    {
        $this->authorize('create', Quotation::class);

        $validated = $request->validated();
        $requestRecord = CustomizationRequest::query()->findOrFail((int) $validated['customization_request_id']);

        $result = $this->quotationService->create($requestRecord, $validated, $request->user());
        $quotation = $result['quotation'];

        if ($result['share_url']) {
            return redirect()
                ->route('admin.quotations.show', ['id' => $quotation->id])
                ->with('success', "Quotation {$quotation->quotation_number} created and issued.")
                ->with('quotation_share_url', $result['share_url']);
        }

        return redirect()
            ->route('admin.quotations.show', ['id' => $quotation->id])
            ->with('success', "Draft quotation {$quotation->quotation_number} saved.");
    }

    public function show(int $id): Response
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('view', $quotation);

        $detail = $this->quotationService->detailPayload($quotation);
        $suggestions = $quotation->customizationRequest
            ? $this->calculator->suggestForRequest($quotation->customizationRequest, $quotation->currency)
            : ['suggested_items' => [], 'optional_rules' => [], 'unconfigured_items' => []];

        return Inertia::render('admin/quotations/show', [
            'quotation' => $detail,
            'currencies' => config('boatcraft.supported_currencies', ['LKR', 'USD', 'EUR', 'GBP']),
            'optionalRules' => $suggestions['optional_rules'],
            'shareUrl' => session('quotation_share_url'),
        ]);
    }

    public function update(UpdateAdminQuotationRequest $request, int $id): RedirectResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('update', $quotation);

        $this->quotationService->updateDraft($quotation, $request->validated(), $request->user());

        return back()->with('success', 'Draft quotation updated.');
    }

    public function send(Request $request, int $id): RedirectResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('send', $quotation);

        $result = $this->quotationService->send($quotation, $request->user());

        return back()
            ->with('success', "Quotation {$quotation->quotation_number} issued. Copy the customer portal link to share.")
            ->with('quotation_share_url', $result['share_url']);
    }

    public function regenerateLink(Request $request, int $id): RedirectResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('send', $quotation);

        $result = $this->quotationService->generateCustomerLink($quotation, $request->user());

        return back()
            ->with('success', 'New customer portal access link generated.')
            ->with('quotation_share_url', $result['share_url']);
    }

    public function revise(ReviseAdminQuotationRequest $request, int $id): RedirectResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('revise', $quotation);

        $result = $this->quotationService->revise($quotation, $request->validated(), $request->user());
        $revised = $result['quotation'];

        $redirect = back()->with('success', "Revision #{$revised->current_revision_number} created cleanly.");
        if ($result['share_url']) {
            $redirect->with('quotation_share_url', $result['share_url']);
        }

        return $redirect;
    }

    public function cancel(CancelAdminQuotationRequest $request, int $id): RedirectResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('cancel', $quotation);

        $this->quotationService->cancel($quotation, (string) $request->validated('reason'), $request->user());

        return back()->with('success', 'Quotation cancelled.');
    }

    public function pdf(int $id): HttpResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('view', $quotation);

        return $this->pdfService->download($quotation);
    }

    public function convertToOrder(ConvertQuotationToOrderRequest $request, int $id): RedirectResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('convertToOrder', $quotation);

        $result = $this->orderService->convertFromQuotation($quotation, $request->user(), $request->validated());
        $order = $result['order'];

        return redirect()
            ->route('admin.orders.show', ['id' => $order->id])
            ->with('success', "Order {$order->order_number} confirmed from quotation {$quotation->quotation_number}.")
            ->with('order_tracking_url', $result['tracking_url']);
    }
}
