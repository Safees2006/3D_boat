<?php

namespace App\Http\Controllers\Api\V1;

use App\Http\Requests\Api\V1\CreateMobileWebViewSessionRequest;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Policies\BoatCustomizationDraftPolicy;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class MobileWebViewSessionController extends ApiController
{
    public function __construct(
        private BoatCustomizationDraftPolicy $draftPolicy,
    ) {}

    /**
     * Exchange a Sanctum customer token or guest draft token for a short-lived,
     * single-use WebView launch code so long-lived tokens are never placed in URLs.
     */
    public function store(CreateMobileWebViewSessionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $user = auth('sanctum')->user() ?? $request->user();

        if ($user !== null && $user->isAdmin()) {
            return $this->error('Administrator accounts cannot open customer mobile WebView sessions.', 403);
        }

        if ($user !== null && ! $user->is_active) {
            return $this->error('Your account is inactive.', 403);
        }

        $boatModel = BoatModel::query()
            ->publiclyVisible()
            ->where('slug', $validated['boat_model_slug'])
            ->firstOrFail();

        $draft = null;
        $guestDraftToken = null;

        if (isset($validated['draft_id'])) {
            $draft = BoatCustomizationDraft::query()->find((int) $validated['draft_id']);
            if ($draft === null) {
                return $this->error('The requested saved design could not be found.', 404);
            }

            if ((int) $draft->boat_model_id !== (int) $boatModel->id) {
                return $this->error('This saved design belongs to a different boat model.', 422);
            }

            if ($draft->isExpired()) {
                return $this->error('This saved design draft has expired.', 410);
            }

            $guestDraftToken = GuestAccessTokenStore::resolveDraftToken($request, $draft->id);
            if (! $this->draftPolicy->view($user, $draft, $guestDraftToken)) {
                return $this->error('You are not authorized to open this saved design.', 403);
            }
        }

        $plainCode = Str::random(48);
        $ttlSeconds = max(30, min(300, (int) config('boatcraft.mobile_webview_code_ttl_seconds', 60)));

        Cache::put(
            'mobile_wv_'.hash('sha256', $plainCode),
            [
                'user_id' => $user?->id,
                'boat_model_slug' => $boatModel->slug,
                'draft_id' => $draft?->id,
                'guest_draft_token' => $user === null ? $guestDraftToken : null,
                'theme' => $validated['theme'] ?? 'light',
            ],
            now()->addSeconds($ttlSeconds),
        );

        return $this->created([
            'launch_url' => route('mobile.webview-launch', ['code' => $plainCode]),
            'expires_in_seconds' => $ttlSeconds,
            'boat_model_slug' => $boatModel->slug,
            'draft_id' => $draft?->id,
        ], 'Scoped mobile WebView session prepared.');
    }
}
