<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Policies\BoatCustomizationDraftPolicy;
use App\Services\CustomizationDraftService;
use App\Support\BoatPresenter;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class BoatCustomizationController extends Controller
{
    public function __construct(
        private CustomizationDraftService $draftService,
        private BoatCustomizationDraftPolicy $draftPolicy,
    ) {}

    /**
     * Display the interactive 3D configurator for a specific published boat model,
     * optionally restoring an authorized saved customization draft.
     */
    public function __invoke(Request $request, string $slug): Response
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

        return Inertia::render('customer/boat-configurator', [
            'boatModel' => $boatModelPayload,
            'restoredDraft' => $restoredDraft,
            'draftError' => $draftError,
        ]);
    }
}
