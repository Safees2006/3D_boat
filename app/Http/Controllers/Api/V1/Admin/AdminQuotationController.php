<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\CancelAdminQuotationRequest;
use App\Http\Requests\Admin\ConvertQuotationToOrderRequest;
use App\Http\Requests\Admin\IndexAdminQuotationRequest;
use App\Http\Requests\Admin\ReviseAdminQuotationRequest;
use App\Http\Requests\Admin\StoreAdminQuotationRequest;
use App\Http\Requests\Admin\UpdateAdminQuotationRequest;
use App\Http\Resources\Api\V1\Admin\AdminOrderResource;
use App\Http\Resources\Api\V1\Admin\AdminQuotationResource;
use App\Models\CustomizationRequest;
use App\Models\Quotation;
use App\Services\Admin\AdminOrderService;
use App\Services\Admin\AdminQuotationService;
use App\Services\QuotationPdfService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;

class AdminQuotationController extends ApiController
{
    public function __construct(
        private AdminQuotationService $quotationService,
        private AdminOrderService $orderService,
        private QuotationPdfService $pdfService,
    ) {}

    public function index(IndexAdminQuotationRequest $request): JsonResponse
    {
        $this->authorize('viewAny', Quotation::class);

        $quotations = $this->quotationService->paginate(
            $request->validated(),
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminQuotationResource::collection($quotations),
            'Quotations retrieved.',
        );
    }

    public function store(StoreAdminQuotationRequest $request): JsonResponse
    {
        $this->authorize('create', Quotation::class);

        $validated = $request->validated();
        $requestRecord = CustomizationRequest::query()->findOrFail((int) $validated['customization_request_id']);

        $result = $this->quotationService->create($requestRecord, $validated, $request->user());
        $quotation = $result['quotation'];

        return $this->created([
            'quotation' => new AdminQuotationResource($quotation),
            'share_url' => $result['share_url'],
        ], 'Quotation created.');
    }

    public function show(int $id): JsonResponse
    {
        $quotation = Quotation::query()
            ->with(['customizationRequest', 'customer', 'boatModel', 'items', 'order'])
            ->findOrFail($id);
        $this->authorize('view', $quotation);

        return $this->success(
            ['quotation' => $this->quotationService->detailPayload($quotation)],
            'Quotation retrieved.',
        );
    }

    public function update(UpdateAdminQuotationRequest $request, int $id): JsonResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('update', $quotation);

        $updated = $this->quotationService->updateDraft($quotation, $request->validated(), $request->user());

        return $this->success(
            ['quotation' => new AdminQuotationResource($updated)],
            'Draft quotation updated.',
        );
    }

    public function send(Request $request, int $id): JsonResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('send', $quotation);

        $result = $this->quotationService->send($quotation, $request->user());

        return $this->success([
            'quotation' => new AdminQuotationResource($result['quotation']),
            'share_url' => $result['share_url'],
            'access_token' => $result['access_token'],
        ], 'Quotation issued.');
    }

    public function revise(ReviseAdminQuotationRequest $request, int $id): JsonResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('revise', $quotation);

        $result = $this->quotationService->revise($quotation, $request->validated(), $request->user());

        return $this->success([
            'quotation' => new AdminQuotationResource($result['quotation']),
            'share_url' => $result['share_url'],
        ], 'Quotation revision created.');
    }

    public function cancel(CancelAdminQuotationRequest $request, int $id): JsonResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('cancel', $quotation);

        $updated = $this->quotationService->cancel($quotation, (string) $request->validated('reason'), $request->user());

        return $this->success(
            ['quotation' => new AdminQuotationResource($updated)],
            'Quotation cancelled.',
        );
    }

    public function history(int $id): JsonResponse
    {
        $quotation = Quotation::query()
            ->with(['revisions.creator:id,name', 'statusHistories.changedBy:id,name', 'acceptances', 'deliveries.recordedBy:id,name'])
            ->findOrFail($id);
        $this->authorize('view', $quotation);

        $detail = $this->quotationService->detailPayload($quotation);

        return $this->success([
            'revisions' => $detail['revisions'],
            'status_histories' => $detail['statusHistories'],
            'deliveries' => $detail['deliveries'],
            'latest_acceptance' => $detail['latestAcceptance'],
        ], 'Quotation history retrieved.');
    }

    public function pdf(int $id): HttpResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('view', $quotation);

        return $this->pdfService->download($quotation);
    }

    public function convertToOrder(ConvertQuotationToOrderRequest $request, int $id): JsonResponse
    {
        $quotation = Quotation::query()->findOrFail($id);
        $this->authorize('convertToOrder', $quotation);

        $result = $this->orderService->convertFromQuotation($quotation, $request->user(), $request->validated());

        return $this->created([
            'order' => new AdminOrderResource($result['order']),
            'tracking_url' => $result['tracking_url'],
        ], 'Quotation converted to confirmed order.');
    }
}
