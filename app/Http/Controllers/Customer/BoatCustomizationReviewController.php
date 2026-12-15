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

class BoatCustomizationReviewController extends Controller
{
    public function __construct(
        private CustomizationDraftService $draftService,
        private BoatCustomizationDraftPolicy $draftPolicy,
    ) {}

    /**
     * Render the dedicated customization review and customer submission step.
     */
    public function __invoke(Request $request, string $slug): Response
    {
        $boat = BoatModel::query()
            ->publiclyVisible()
            ->with(['category', 'activeAsset'])
            ->where('slug', $slug)
            ->firstOrFail();

        $user = $request->user();
        $restoredDraft = null;
        $draftId = $request->query('draft');

        if ($draftId !== null && is_numeric($draftId)) {
            $draft = BoatCustomizationDraft::query()->find((int) $draftId);
            if ($draft !== null) {
                $guestToken = GuestAccessTokenStore::resolveDraftToken($request, $draft->id);
                if ($this->draftPolicy->view($user, $draft, $guestToken) && ! $draft->isExpired()) {
                    $payload = $this->draftService->buildRestorePayload($draft);
                    if ($payload['compatible']) {
                        $restoredDraft = $payload['draft'];
                    }
                }
            }
        }

        $customerDefaults = [
            'full_name' => $user?->customerProfile?->full_name ?? $user?->name ?? '',
            'phone_number' => $user?->customerProfile?->phone_number ?? '',
            'email' => $user?->customerProfile?->email ?? $user?->email ?? '',
            'address' => $user?->customerProfile?->address ?? '',
        ];

        return Inertia::render('customer/customization-review', [
            'boatModel' => BoatPresenter::configuratorModel($boat),
            'boatDetails' => BoatPresenter::detail($boat),
            'restoredDraft' => $restoredDraft,
            'customerDefaults' => $customerDefaults,
        ]);
    }
}
