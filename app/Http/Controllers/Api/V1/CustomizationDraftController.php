<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Customization\SaveCustomizationDraftRequest;
use App\Http\Requests\Customization\UpdateCustomizationDraftRequest;
use App\Http\Resources\Api\V1\BoatCustomizationDraftResource;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Policies\BoatCustomizationDraftPolicy;
use App\Services\CustomizationDraftService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CustomizationDraftController extends ApiController
{
    public function __construct(
        private CustomizationDraftService $draftService,
        private BoatCustomizationDraftPolicy $draftPolicy,
    ) {}

    /**
     * List the authenticated customer's non-expired saved customization drafts.
     */
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        if ($user === null) {
            return $this->error('Authentication required.', 401);
        }

        $slug = is_string($request->query('boat_model_slug')) ? trim((string) $request->query('boat_model_slug')) : '';

        $drafts = BoatCustomizationDraft::query()
            ->where('user_id', $user->id)
            ->where('expires_at', '>', now())
            ->with(['boatModel.category', 'boatModelAsset', 'assets'])
            ->when($slug !== '', function (Builder $query) use ($slug) {
                $query->whereHas('boatModel', fn (Builder $bq) => $bq->where('slug', $slug));
            })
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate($this->resolvePerPage($request))
            ->withQueryString();

        return $this->paginated(
            BoatCustomizationDraftResource::collection($drafts),
            'Saved customization drafts retrieved.',
        );
    }

    /**
     * Save a new customization draft.
     */
    public function store(SaveCustomizationDraftRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = auth('sanctum')->user() ?? $request->user();
        $guestTokens = GuestAccessTokenStore::collectTokens($request);

        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->where('slug', $validated['boat_model_slug'])
            ->firstOrFail();

        $result = $this->draftService->create(
            $boatModel,
            $validated['configuration'],
            $validated['title'] ?? null,
            $user,
            $guestTokens,
        );

        $draft = $result['draft'];
        $guestToken = $result['guestToken'];

        if ($guestToken !== null) {
            GuestAccessTokenStore::rememberDraftToken($request, $draft->id, $guestToken);
        }

        $data = [
            'draft' => (new BoatCustomizationDraftResource($draft))->resolve($request),
            'restore_url' => route('boats.customize', ['slug' => $boatModel->slug, 'draft' => $draft->id]),
        ];

        if ($guestToken !== null && ! $request->hasSession()) {
            $data['guest_token'] = $guestToken;

            return $this->created($data, 'Customization draft saved.')
                ->header('X-Guest-Token', $guestToken);
        }

        return $this->created($data, 'Customization draft saved.');
    }

    /**
     * Retrieve an authorized customization draft.
     */
    public function show(Request $request, BoatCustomizationDraft $draft): JsonResponse
    {
        $user = auth('sanctum')->user() ?? $request->user();
        $guestToken = GuestAccessTokenStore::resolveDraftToken($request, $draft->id);

        if (! $this->draftPolicy->view($user, $draft, $guestToken)) {
            return $this->error('You are not authorized to access this customization draft.', 403);
        }

        if ($draft->isExpired()) {
            return $this->error('This customization draft has expired.', 410);
        }

        $draft->load(['boatModel.category', 'boatModelAsset', 'assets']);

        return $this->success([
            'draft' => (new BoatCustomizationDraftResource($draft))->resolve($request),
            'restore' => $this->draftService->buildRestorePayload($draft),
        ], 'Customization draft retrieved.');
    }

    /**
     * Update an authorized existing customization draft.
     */
    public function update(UpdateCustomizationDraftRequest $request, BoatCustomizationDraft $draft): JsonResponse
    {
        $user = auth('sanctum')->user() ?? $request->user();
        $guestToken = GuestAccessTokenStore::resolveDraftToken($request, $draft->id);

        if (! $this->draftPolicy->update($user, $draft, $guestToken)) {
            return $this->error('You are not authorized to update this customization draft.', 403);
        }

        $validated = $request->validated();
        $guestTokens = GuestAccessTokenStore::collectTokens($request);

        $updated = $this->draftService->update(
            $draft,
            $validated['configuration'],
            $validated['title'] ?? null,
            $user,
            $guestTokens,
        );

        return $this->success([
            'draft' => (new BoatCustomizationDraftResource($updated))->resolve($request),
        ], 'Customization draft updated.');
    }

    /**
     * Delete an authorized customization draft.
     */
    public function destroy(Request $request, BoatCustomizationDraft $draft): JsonResponse
    {
        $user = auth('sanctum')->user() ?? $request->user();
        $guestToken = GuestAccessTokenStore::resolveDraftToken($request, $draft->id);

        if (! $this->draftPolicy->delete($user, $draft, $guestToken)) {
            return $this->error('You are not authorized to delete this customization draft.', 403);
        }

        $draft->delete();

        return $this->success(null, 'Customization draft deleted.');
    }
}
