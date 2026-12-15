<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\BoatCustomizationDraft;
use App\Models\CustomizationRequest;
use App\Support\GuestAccessTokenStore;
use App\Support\PublicAssetUrl;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class SavedDesignsController extends Controller
{
    /**
     * Display the current user's or guest session's saved drafts and submitted requests.
     */
    public function __invoke(Request $request): Response
    {
        $user = $request->user();
        $guestDraftIds = GuestAccessTokenStore::authorizedDraftIds($request);
        $guestRequestReferences = GuestAccessTokenStore::authorizedRequestReferences($request);

        $drafts = collect();
        if ($user !== null || $guestDraftIds !== []) {
            $drafts = BoatCustomizationDraft::query()
                ->with(['boatModel.category', 'boatModelAsset'])
                ->where(function ($query) use ($user, $guestDraftIds) {
                    if ($user !== null) {
                        $query->where('user_id', $user->id);
                    }
                    if ($guestDraftIds !== []) {
                        $method = $user !== null ? 'orWhereIn' : 'whereIn';
                        $query->{$method}('id', $guestDraftIds);
                    }
                })
                ->where(function ($query) {
                    $query->whereNull('expires_at')->orWhere('expires_at', '>', now());
                })
                ->orderByDesc('updated_at')
                ->orderByDesc('id')
                ->get()
                ->filter(function (BoatCustomizationDraft $draft) use ($request, $user) {
                    if ($user !== null && $draft->user_id === $user->id) {
                        return true;
                    }

                    $token = GuestAccessTokenStore::resolveDraftToken($request, $draft->id);

                    return GuestAccessTokenStore::matches($token, $draft->access_token_hash);
                })
                ->map(fn (BoatCustomizationDraft $draft) => [
                    'id' => $draft->id,
                    'title' => $draft->title,
                    'modelVersion' => $draft->model_version,
                    'updatedAt' => $draft->updated_at?->toIso8601String(),
                    'expiresAt' => $draft->expires_at?->toIso8601String(),
                    'boatModel' => $draft->boatModel ? [
                        'name' => $draft->boatModel->name,
                        'slug' => $draft->boatModel->slug,
                        'modelNumber' => $draft->boatModel->model_number,
                        'thumbnailUrl' => PublicAssetUrl::web($draft->boatModel->thumbnail_path),
                        'isAvailable' => $draft->boatModel->is_active && $draft->boatModel->is_published,
                    ] : null,
                    'assetAvailable' => $draft->boatModelAsset !== null && $draft->boatModelAsset->glb_path !== '',
                    'patternId' => $draft->configuration['designPattern']['patternId'] ?? 'classic_stripe',
                    'boatNameText' => $draft->configuration['boatName']['text'] ?? '',
                    'hullColor' => $draft->configuration['colors']['Hull_Main'] ?? '#2563EB',
                ])
                ->values();
        }

        $submittedRequests = collect();
        if ($user !== null || $guestRequestReferences !== []) {
            $submittedRequests = CustomizationRequest::query()
                ->with(['boatModel'])
                ->where(function ($query) use ($user, $guestRequestReferences) {
                    if ($user !== null) {
                        $query->where('user_id', $user->id);
                    }
                    if ($guestRequestReferences !== []) {
                        $method = $user !== null ? 'orWhereIn' : 'whereIn';
                        $query->{$method}('reference_number', $guestRequestReferences);
                    }
                })
                ->orderByDesc('submitted_at')
                ->orderByDesc('id')
                ->get()
                ->filter(function (CustomizationRequest $record) use ($request, $user) {
                    if ($user !== null && $record->user_id === $user->id) {
                        return true;
                    }

                    $token = GuestAccessTokenStore::resolveRequestToken($request, $record->reference_number);

                    return GuestAccessTokenStore::matches($token, $record->access_token_hash);
                })
                ->map(fn (CustomizationRequest $record) => [
                    'id' => $record->id,
                    'referenceNumber' => $record->reference_number,
                    'status' => $record->status->value,
                    'statusLabel' => $record->status->label(),
                    'submittedAt' => $record->submitted_at->toIso8601String(),
                    'boatName' => $record->boat_snapshot['name'] ?? 'Fishing Boat',
                    'modelNumber' => $record->boat_snapshot['model_number'] ?? '',
                    'customBoatName' => $record->configuration['boatName']['text'] ?? '',
                ])
                ->values();
        }

        return Inertia::render('customer/saved-designs', [
            'drafts' => $drafts->all(),
            'submittedRequests' => $submittedRequests->all(),
        ]);
    }
}
