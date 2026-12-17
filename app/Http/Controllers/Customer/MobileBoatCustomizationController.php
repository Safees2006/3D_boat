<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\User;
use App\Policies\BoatCustomizationDraftPolicy;
use App\Services\CustomizationDraftService;
use App\Support\BoatPresenter;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Inertia\Inertia;
use Inertia\Response;

class MobileBoatCustomizationController extends Controller
{
    public function __construct(
        private CustomizationDraftService $draftService,
        private BoatCustomizationDraftPolicy $draftPolicy,
    ) {}

    /**
     * Redeem a single-use opaque WebView session code into a scoped web session
     * and redirect to the clean mobile configurator route without exposing tokens in URLs.
     */
    public function launch(Request $request): RedirectResponse
    {
        $code = (string) $request->query('code', '');
        if ($code === '') {
            abort(403, 'Missing mobile configurator launch code.');
        }

        /** @var array{user_id: int|null, boat_model_slug: string, draft_id: int|null, guest_draft_token: string|null, theme: string}|null $payload */
        $payload = Cache::pull('mobile_wv_'.hash('sha256', $code));
        if (! is_array($payload) || empty($payload['boat_model_slug'])) {
            abort(410, 'Mobile configurator launch link is invalid or has expired.');
        }

        if (! empty($payload['user_id'])) {
            $user = User::query()->find((int) $payload['user_id']);
            if ($user !== null && ! $user->isAdmin() && $user->is_active) {
                Auth::guard('web')->login($user, false);
                $request->session()->regenerate();
            }
        }

        if (! empty($payload['draft_id']) && ! empty($payload['guest_draft_token'])) {
            GuestAccessTokenStore::rememberDraftToken(
                $request,
                (int) $payload['draft_id'],
                (string) $payload['guest_draft_token'],
            );
        }

        $queryParams = array_filter([
            'draft' => $payload['draft_id'] ?? null,
            'theme' => ($payload['theme'] ?? 'light') === 'dark' ? 'dark' : 'light',
        ], fn ($v) => $v !== null);

        return redirect()->route('mobile.boats.customize', [
            'slug' => $payload['boat_model_slug'],
            ...$queryParams,
        ]);
    }

    /**
     * Render the mobile WebView-optimized 3D boat configurator without customer navbar/footer.
     */
    public function show(Request $request, string $slug): Response
    {
        $boat = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        $boatModelPayload = BoatPresenter::configuratorModel($boat);
        $restoredDraft = null;
        $draftError = null;

        $draftParam = $request->query('draft');
        if ($draftParam !== null && $draftParam !== '') {
            $draft = is_numeric($draftParam)
                ? BoatCustomizationDraft::query()->find((int) $draftParam)
                : null;

            if ($draft === null) {
                $draftError = 'The requested saved design could not be found.';
            } else {
                $user = $request->user();
                $guestToken = GuestAccessTokenStore::resolveDraftToken($request, $draft->id);

                if (! $this->draftPolicy->view($user, $draft, $guestToken)) {
                    abort(403, 'You are not authorized to open this saved design.');
                }

                if ($draft->isExpired()) {
                    $draftError = 'This saved design draft has expired.';
                } elseif ((int) $draft->boat_model_id !== (int) $boat->id) {
                    $draftError = 'This saved design belongs to a different boat model and cannot be applied here.';
                } else {
                    $restorePayload = $this->draftService->buildRestorePayload($draft);
                    if (! $restorePayload['compatible']) {
                        $draftError = $restorePayload['error'];
                        $boatModelPayload['assetAvailable'] = false;
                        $boatModelPayload['modelUrl'] = null;
                    } else {
                        $boatModelPayload = $restorePayload['boatModel'];
                        $restoredDraft = $restorePayload['draft'];
                    }
                }
            }
        }

        $requestedTheme = $request->query('theme') === 'dark' ? 'dark' : 'light';

        return Inertia::render('mobile/boat-configurator', [
            'boatModel' => $boatModelPayload,
            'restoredDraft' => $restoredDraft,
            'draftError' => $draftError,
            'initialTheme' => $requestedTheme,
        ]);
    }
}
