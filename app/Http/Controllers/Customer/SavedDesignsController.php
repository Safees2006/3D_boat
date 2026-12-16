<?php

namespace App\Http\Controllers\Customer;

use App\Enums\QuotationStatus;
use App\Http\Controllers\Controller;
use App\Models\BoatCustomizationDraft;
use App\Models\CustomizationRequest;
use App\Models\Order;
use App\Models\Quotation;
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

        $guestQuotationNumbers = $request->hasSession()
            ? array_keys((array) $request->session()->get('guest_quotation_tokens', []))
            : [];
        $guestOrderNumbers = $request->hasSession()
            ? array_keys((array) $request->session()->get('guest_order_tokens', []))
            : [];

        $customerQuotations = collect();
        if ($user !== null || $guestQuotationNumbers !== []) {
            $customerQuotations = Quotation::query()
                ->with(['boatModel'])
                ->where('status', '!=', QuotationStatus::Draft->value)
                ->where(function ($query) use ($user, $guestQuotationNumbers) {
                    if ($user !== null) {
                        $query->where('user_id', $user->id);
                    }
                    if ($guestQuotationNumbers !== []) {
                        $method = $user !== null ? 'orWhereIn' : 'whereIn';
                        $query->{$method}('quotation_number', $guestQuotationNumbers);
                    }
                })
                ->orderByDesc('quotation_date')
                ->orderByDesc('id')
                ->get()
                ->filter(function (Quotation $quotation) use ($request, $user) {
                    if ($user !== null && $quotation->user_id === $user->id) {
                        return true;
                    }

                    $token = GuestAccessTokenStore::resolveQuotationToken($request, $quotation->quotation_number);

                    return GuestAccessTokenStore::matches($token, $quotation->access_token_hash);
                })
                ->map(fn (Quotation $quotation) => [
                    'id' => $quotation->id,
                    'quotationNumber' => $quotation->quotation_number,
                    'status' => $quotation->status->value,
                    'statusLabel' => $quotation->status->label(),
                    'currency' => $quotation->currency,
                    'grandTotal' => (string) $quotation->grand_total,
                    'quotationDate' => $quotation->quotation_date?->toDateString(),
                    'validUntil' => $quotation->valid_until?->toDateString(),
                    'boatName' => $quotation->boat_snapshot['name'] ?? $quotation->boatModel?->name ?? 'Fishing Boat',
                    'modelNumber' => $quotation->boat_snapshot['model_number'] ?? $quotation->boatModel?->model_number ?? '',
                    'customBoatName' => $quotation->configuration['boatName']['text'] ?? '',
                ])
                ->values();
        }

        $customerOrders = collect();
        if ($user !== null || $guestOrderNumbers !== []) {
            $customerOrders = Order::query()
                ->with(['boatModel'])
                ->where(function ($query) use ($user, $guestOrderNumbers) {
                    if ($user !== null) {
                        $query->where('user_id', $user->id);
                    }
                    if ($guestOrderNumbers !== []) {
                        $method = $user !== null ? 'orWhereIn' : 'whereIn';
                        $query->{$method}('order_number', $guestOrderNumbers);
                    }
                })
                ->orderByDesc('order_date')
                ->orderByDesc('id')
                ->get()
                ->filter(function (Order $order) use ($request, $user) {
                    if ($user !== null && $order->user_id === $user->id) {
                        return true;
                    }

                    $token = GuestAccessTokenStore::resolveOrderToken($request, $order->order_number);

                    return GuestAccessTokenStore::matches($token, $order->access_token_hash);
                })
                ->map(fn (Order $order) => [
                    'id' => $order->id,
                    'orderNumber' => $order->order_number,
                    'status' => $order->status->value,
                    'statusLabel' => $order->status->label(),
                    'currency' => $order->currency,
                    'grandTotal' => (string) $order->grand_total,
                    'orderDate' => $order->order_date?->toDateString(),
                    'estimatedCompletionDate' => $order->estimated_completion_date?->toDateString(),
                    'boatName' => $order->boat_snapshot['name'] ?? $order->boatModel?->name ?? 'Fishing Boat',
                    'modelNumber' => $order->boat_snapshot['model_number'] ?? $order->boatModel?->model_number ?? '',
                    'customBoatName' => $order->configuration['boatName']['text'] ?? '',
                ])
                ->values();
        }

        return Inertia::render('customer/saved-designs', [
            'drafts' => $drafts->all(),
            'submittedRequests' => $submittedRequests->all(),
            'customerQuotations' => $customerQuotations->all(),
            'customerOrders' => $customerOrders->all(),
        ]);
    }
}
