<?php

namespace App\Http\Controllers\Api\V1\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Http\Controllers\Api\V1\ApiController;
use App\Http\Requests\Admin\AssignCustomizationRequestReviewerRequest;
use App\Http\Requests\Admin\IndexAdminCustomizationRequestRequest;
use App\Http\Requests\Admin\StoreCustomizationRequestNoteRequest;
use App\Http\Requests\Admin\TransitionCustomizationRequestStatusRequest;
use App\Http\Resources\Api\V1\Admin\AdminCustomizationRequestResource;
use App\Http\Resources\Api\V1\Admin\CustomizationRequestActivityLogResource;
use App\Http\Resources\Api\V1\Admin\CustomizationRequestNoteResource;
use App\Http\Resources\Api\V1\CustomizationRequestStatusHistoryResource;
use App\Models\CustomizationRequest;
use App\Models\User;
use App\Services\Admin\AdminCustomizationRequestService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class AdminCustomizationRequestController extends ApiController
{
    public function __construct(
        private AdminCustomizationRequestService $requestService,
    ) {}

    public function index(IndexAdminCustomizationRequestRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = $request->user();

        $paginator = $this->requestService->paginate(
            $validated,
            $user,
            $this->resolvePerPage($request),
        );

        return $this->paginated(
            AdminCustomizationRequestResource::collection($paginator),
            'Customization requests retrieved.',
        );
    }

    public function show(Request $request, string $reference): JsonResponse
    {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('view', $record);

        $detail = $this->requestService->buildDetailPayload($record, $request->user());

        return $this->success($detail, 'Customization request details retrieved.');
    }

    public function updateStatus(
        TransitionCustomizationRequestStatusRequest $request,
        string $reference,
    ): JsonResponse {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $validated = $request->validated();
        $nextStatus = CustomizationRequestStatus::from($validated['status']);

        $this->authorize('updateStatus', $record);

        $updated = $this->requestService->transitionStatus(
            $record,
            $nextStatus,
            $request->user(),
            $validated['reason'] ?? null,
            $validated['expected_current_status'] ?? null,
        );

        return $this->success([
            'request' => (new AdminCustomizationRequestResource($updated))->resolve($request),
            'detail' => $this->requestService->buildDetailPayload($updated, $request->user()),
        ], "Request marked as {$nextStatus->label()}.");
    }

    public function assignReviewer(
        AssignCustomizationRequestReviewerRequest $request,
        string $reference,
    ): JsonResponse {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('assign', $record);

        $validated = $request->validated();
        $assignee = isset($validated['assigned_to'])
            ? User::query()->findOrFail($validated['assigned_to'])
            : null;

        $updated = $this->requestService->assignReviewer($record, $assignee, $request->user());

        return $this->success([
            'request' => (new AdminCustomizationRequestResource($updated->loadMissing(['customer', 'boatModel', 'assignedReviewer', 'previewImages'])))->resolve($request),
            'assigned_reviewer' => $updated->assignedReviewer ? [
                'id' => $updated->assignedReviewer->id,
                'name' => $updated->assignedReviewer->name,
                'email' => $updated->assignedReviewer->email,
            ] : null,
        ], $assignee ? "Assigned to {$assignee->name}." : 'Reviewer assignment removed.');
    }

    public function history(Request $request, string $reference): JsonResponse
    {
        $record = CustomizationRequest::query()
            ->with(['statusHistories.changedBy:id,name', 'activityLogs.actor:id,name'])
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('view', $record);

        return $this->success([
            'reference_number' => $record->reference_number,
            'status_histories' => CustomizationRequestStatusHistoryResource::collection($record->statusHistories)->resolve($request),
            'activity_logs' => CustomizationRequestActivityLogResource::collection($record->activityLogs)->resolve($request),
        ], 'Customization request history retrieved.');
    }

    public function notes(Request $request, string $reference): JsonResponse
    {
        $record = CustomizationRequest::query()
            ->with(['notes.author:id,name,email'])
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('view', $record);
        $this->authorize('addNote', $record);

        return $this->success([
            'reference_number' => $record->reference_number,
            'notes' => CustomizationRequestNoteResource::collection($record->notes)->resolve($request),
        ], 'Internal notes retrieved.');
    }

    public function storeNote(StoreCustomizationRequestNoteRequest $request, string $reference): JsonResponse
    {
        $record = CustomizationRequest::query()
            ->where('reference_number', $reference)
            ->firstOrFail();

        $this->authorize('addNote', $record);

        $note = $this->requestService->addNote(
            $record,
            $request->user(),
            $request->validated()['content'],
        );

        return $this->created([
            'note' => (new CustomizationRequestNoteResource($note))->resolve($request),
        ], 'Internal note added.');
    }
}
