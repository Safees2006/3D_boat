<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\IndexCustomizationRequestRequest;
use App\Http\Requests\Customization\StoreCustomizationRequestRequest;
use App\Http\Resources\Api\V1\CustomizationRequestResource;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\CustomizationRequest;
use App\Policies\BoatCustomizationDraftPolicy;
use App\Policies\CustomizationRequestPolicy;
use App\Services\CustomizationRequestService;
use App\Services\CustomizationSummaryPdfService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;

class CustomizationRequestController extends ApiController
{
    public function __construct(
        private CustomizationRequestService $requestService,
        private CustomizationRequestPolicy $requestPolicy,
        private BoatCustomizationDraftPolicy $draftPolicy,
        private CustomizationSummaryPdfService $summaryPdfService,
    ) {}

    /**
     * List the authenticated customer's submitted customization requests.
     */
    public function index(IndexCustomizationRequestRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $requests = CustomizationRequest::query()
            ->where('user_id', $user->id)
            ->with(['boatModel.category', 'assets'])
            ->when(isset($validated['status']), function (Builder $query) use ($validated) {
                $query->where('status', $validated['status']);
            })
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            CustomizationRequestResource::collection($requests),
            'Customization requests retrieved.',
        );
    }

    /**
     * Submit a boat customization request (authenticated customer or guest).
     */
    public function store(StoreCustomizationRequestRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = auth('sanctum')->user() ?? $request->user();
        $guestTokens = GuestAccessTokenStore::collectTokens($request);

        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->with('category')
            ->where('slug', $validated['boat_model_slug'])
            ->firstOrFail();

        $sourceDraft = null;
        if (isset($validated['source_draft_id'])) {
            $sourceDraft = BoatCustomizationDraft::query()->find($validated['source_draft_id']);
            if ($sourceDraft !== null) {
                $draftToken = GuestAccessTokenStore::resolveDraftToken($request, $sourceDraft->id);
                if (! $this->draftPolicy->view($user, $sourceDraft, $draftToken)) {
                    return $this->error('You are not authorized to submit from this draft.', 403);
                }
            }
        }

        $uploadedPreviewFiles = [];
        if ($request->hasFile('previews')) {
            foreach ($request->file('previews') as $angle => $file) {
                if ($file !== null) {
                    $uploadedPreviewFiles[(string) $angle] = $file;
                }
            }
        }

        $result = $this->requestService->submit(
            boatModel: $boatModel,
            customerInput: $validated['customer'],
            configuration: $validated['configuration'],
            user: $user,
            idempotencyKey: $validated['idempotency_key'] ?? null,
            sourceDraft: $sourceDraft,
            previewAssetUuids: $validated['preview_asset_ids'] ?? [],
            uploadedPreviewFiles: $uploadedPreviewFiles,
            guestTokens: $guestTokens,
        );

        $record = $result['request'];
        $guestToken = $result['guestToken'];

        if ($guestToken !== null) {
            GuestAccessTokenStore::rememberRequestToken($request, $record->reference_number, $guestToken);
        }

        $payload = [
            'request' => (new CustomizationRequestResource($record))->resolve($request),
            'confirmation_url' => route('customization-requests.confirmation', ['reference' => $record->reference_number]),
            'pdf_url' => route('customization-requests.pdf', ['reference' => $record->reference_number]),
        ];

        $status = $result['deduplicated'] ? 200 : 201;
        $message = $result['deduplicated']
            ? 'Existing customization request returned.'
            : 'Customization request submitted successfully.';

        if ($guestToken !== null && ! $request->hasSession()) {
            $payload['guest_token'] = $guestToken;

            return $this->success($payload, $message, $status)
                ->header('X-Guest-Token', $guestToken);
        }

        return $this->success($payload, $message, $status);
    }

    /**
     * Retrieve an authorized customization request by its reference number.
     */
    public function show(Request $request, string $reference): JsonResponse
    {
        $record = CustomizationRequest::query()
            ->with(['customer', 'boatModel.category', 'boatModelAsset', 'assets', 'statusHistories'])
            ->where('reference_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $guestToken = GuestAccessTokenStore::resolveRequestToken($request, $record->reference_number);

        if (! $this->requestPolicy->view($user, $record, $guestToken)) {
            return $this->error('You are not authorized to view this customization request.', 403);
        }

        return $this->success(
            new CustomizationRequestResource($record),
            'Customization request retrieved.',
        );
    }

    /**
     * Download the customization request summary PDF for the authorized customer or guest.
     */
    public function pdf(Request $request, string $reference): HttpResponse|JsonResponse
    {
        $record = CustomizationRequest::query()
            ->with(['assets', 'statusHistories'])
            ->where('reference_number', $reference)
            ->firstOrFail();

        $user = auth('sanctum')->user() ?? $request->user();
        $guestToken = GuestAccessTokenStore::resolveRequestToken($request, $record->reference_number);

        if (! $this->requestPolicy->view($user, $record, $guestToken)) {
            return $this->error('You are not authorized to download this customization request summary.', 403);
        }

        return $this->summaryPdfService->download($record);
    }
}
