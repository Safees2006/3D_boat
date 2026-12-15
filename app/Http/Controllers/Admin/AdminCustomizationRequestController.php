<?php

namespace App\Http\Controllers\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\AssignCustomizationRequestReviewerRequest;
use App\Http\Requests\Admin\IndexAdminCustomizationRequestRequest;
use App\Http\Requests\Admin\StoreCustomizationRequestNoteRequest;
use App\Http\Requests\Admin\TransitionCustomizationRequestStatusRequest;
use App\Models\BoatModel;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestAsset;
use App\Models\CustomizationRequestNote;
use App\Models\User;
use App\Services\Admin\AdminCustomizationRequestService;
use App\Services\CustomizationAssetService;
use App\Services\CustomizationSummaryPdfService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminCustomizationRequestController extends Controller
{
    public function __construct(
        private AdminCustomizationRequestService $requestService,
        private CustomizationAssetService $assetService,
        private CustomizationSummaryPdfService $summaryPdfService,
    ) {}

    public function index(IndexAdminCustomizationRequestRequest $request): Response
    {
        $validated = $request->validated();
        $user = $request->user();
        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);

        $paginator = $this->requestService->paginate($validated, $user, $perPage);

        $requests = $paginator->through(function (CustomizationRequest $record) {
            $primaryPreview = $record->previewImages->firstWhere('preview_angle', 'perspective')
                ?? $record->previewImages->first();

            return [
                'id' => $record->id,
                'referenceNumber' => $record->reference_number,
                'status' => $record->status->value,
                'statusLabel' => $record->status->label(),
                'customerName' => $record->customer_snapshot['full_name'] ?? $record->customer?->full_name ?? 'Customer',
                'customerPhone' => $record->customer_snapshot['phone_number'] ?? $record->customer?->phone_number ?? '',
                'boatModelName' => $record->boat_snapshot['name'] ?? $record->boatModel?->name ?? 'Fishing Boat',
                'boatModelNumber' => $record->boat_snapshot['model_number'] ?? $record->boatModel?->model_number ?? '',
                'boatName' => $record->configuration['boatName']['text'] ?? '',
                'designPattern' => $record->configuration['designPattern']['patternId'] ?? 'classic_stripe',
                'previewUrl' => $primaryPreview
                    ? route('admin.customization-requests.asset-preview', [
                        'reference' => $record->reference_number,
                        'uuid' => $primaryPreview->uuid,
                    ], false)
                    : PublicAssetUrl::web($record->boatModel?->thumbnail_path),
                'assignedReviewer' => $record->assignedReviewer ? [
                    'id' => $record->assignedReviewer->id,
                    'name' => $record->assignedReviewer->name,
                ] : null,
                'submittedAt' => $record->submitted_at?->toIso8601String(),
                'updatedAt' => $record->updated_at?->toIso8601String(),
            ];
        });

        $reviewers = User::query()
            ->activeAdmins()
            ->orderBy('name')
            ->get(['id', 'name', 'email'])
            ->map(fn (User $admin) => [
                'id' => $admin->id,
                'name' => $admin->name,
            ])
            ->all();

        $boatModels = BoatModel::query()
            ->orderBy('name')
            ->get(['id', 'name', 'model_number'])
            ->map(fn (BoatModel $boat) => [
                'id' => $boat->id,
                'name' => $boat->name,
                'modelNumber' => $boat->model_number,
            ])
            ->all();

        $statuses = collect(CustomizationRequestStatus::cases())
            ->map(fn (CustomizationRequestStatus $status) => [
                'value' => $status->value,
                'label' => $status->label(),
            ])
            ->all();

        return Inertia::render('admin/customization-requests/index', [
            'requests' => $requests,
            'filters' => [
                'search' => $validated['search'] ?? '',
                'status' => $validated['status'] ?? '',
                'boat_model_id' => isset($validated['boat_model_id']) ? (string) $validated['boat_model_id'] : '',
                'assigned_to' => $validated['assigned_to'] ?? '',
                'assigned_to_me' => filter_var($validated['assigned_to_me'] ?? false, FILTER_VALIDATE_BOOLEAN),
                'date_from' => $validated['date_from'] ?? '',
                'date_to' => $validated['date_to'] ?? '',
                'sort_by' => $validated['sort_by'] ?? 'submitted_at',
                'sort_dir' => $validated['sort_dir'] ?? 'desc',
            ],
            'options' => [
                'statuses' => $statuses,
                'boatModels' => $boatModels,
                'reviewers' => $reviewers,
            ],
        ]);
    }

    public function show(Request $request, string $reference): Response
    {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('view', $record);

        $reviewers = User::query()
            ->activeAdmins()
            ->orderBy('name')
            ->get(['id', 'name', 'email'])
            ->map(fn (User $admin) => [
                'id' => $admin->id,
                'name' => $admin->name,
            ])
            ->all();

        return Inertia::render('admin/customization-requests/show', [
            'requestDetail' => $this->requestService->buildDetailPayload($record, $request->user()),
            'reviewers' => $reviewers,
            'backQuery' => $request->query('return_to', ''),
        ]);
    }

    public function updateStatus(
        TransitionCustomizationRequestStatusRequest $request,
        string $reference,
    ): RedirectResponse {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $validated = $request->validated();
        $nextStatus = CustomizationRequestStatus::from($validated['status']);

        $this->authorize('updateStatus', $record);

        $this->requestService->transitionStatus(
            $record,
            $nextStatus,
            $request->user(),
            $validated['reason'] ?? null,
            $validated['expected_current_status'] ?? null,
        );

        return back()->with('success', "Request {$record->reference_number} marked as {$nextStatus->label()}.");
    }

    public function assignReviewer(
        AssignCustomizationRequestReviewerRequest $request,
        string $reference,
    ): RedirectResponse {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('assign', $record);

        $validated = $request->validated();
        $assignee = isset($validated['assigned_to'])
            ? User::query()->findOrFail($validated['assigned_to'])
            : null;

        $this->requestService->assignReviewer($record, $assignee, $request->user());

        return back()->with(
            'success',
            $assignee ? "Assigned reviewer: {$assignee->name}." : 'Reviewer assignment cleared.',
        );
    }

    public function storeNote(StoreCustomizationRequestNoteRequest $request, string $reference): RedirectResponse
    {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('addNote', $record);

        $this->requestService->addNote(
            $record,
            $request->user(),
            $request->validated()['content'],
        );

        return back()->with('success', 'Internal note saved.');
    }

    public function updateNote(
        StoreCustomizationRequestNoteRequest $request,
        string $reference,
        CustomizationRequestNote $note,
    ): RedirectResponse {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        abort_unless($note->customization_request_id === $record->id, 404);
        $this->authorize('addNote', $record);

        $this->requestService->updateNote(
            $note,
            $request->user(),
            $request->validated()['content'],
        );

        return back()->with('success', 'Internal note updated.');
    }

    public function exportCsv(IndexAdminCustomizationRequestRequest $request): StreamedResponse
    {
        $this->authorize('export', CustomizationRequest::class);

        return $this->requestService->streamCsvExport(
            $request->validated(),
            $request->user(),
        );
    }

    public function downloadPdf(Request $request, string $reference): HttpResponse
    {
        $record = CustomizationRequest::query()
            ->with(['assets', 'statusHistories'])
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('view', $record);
        $this->authorize('export', $record);

        return $this->summaryPdfService->download($record);
    }

    public function streamAsset(Request $request, string $reference, string $uuid): StreamedResponse
    {
        return $this->serveRequestAsset($reference, $uuid, download: false);
    }

    public function downloadAsset(Request $request, string $reference, string $uuid): StreamedResponse
    {
        return $this->serveRequestAsset($reference, $uuid, download: true);
    }

    private function serveRequestAsset(string $reference, string $uuid, bool $download): StreamedResponse
    {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('view', $record);

        $asset = CustomizationRequestAsset::query()
            ->where('customization_request_id', $record->id)
            ->where('uuid', $uuid)
            ->firstOrFail();

        if (! $download) {
            return $this->assetService->streamResponse($asset);
        }

        $ext = match ($asset->mime_type) {
            'image/jpeg' => 'jpg',
            'image/webp' => 'webp',
            default => 'png',
        };
        $angle = $asset->preview_angle ?: $asset->asset_type->value;
        $filename = "{$record->reference_number}-{$angle}.{$ext}";

        return Storage::disk($asset->storage_disk)->download(
            $asset->storage_path,
            $filename,
            [
                'Content-Type' => $asset->mime_type,
                'X-Content-Type-Options' => 'nosniff',
            ],
        );
    }
}
