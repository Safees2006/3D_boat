<?php

namespace App\Http\Controllers\Customer;

use App\Enums\CustomizationAssetType;
use App\Http\Controllers\Controller;
use App\Models\CustomizationRequest;
use App\Policies\CustomizationRequestPolicy;
use App\Services\CustomizationAssetService;
use App\Services\CustomizationSummaryPdfService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class CustomizationRequestConfirmationController extends Controller
{
    public function __construct(
        private CustomizationRequestPolicy $requestPolicy,
        private CustomizationAssetService $assetService,
        private CustomizationSummaryPdfService $summaryPdfService,
    ) {}

    /**
     * Render the customization request confirmation page for authorized owners/guests.
     */
    public function show(Request $request, string $reference): Response
    {
        $record = CustomizationRequest::query()
            ->with(['boatModel.category', 'assets', 'statusHistories'])
            ->where('reference_number', $reference)
            ->firstOrFail();

        $user = $request->user();
        $guestToken = GuestAccessTokenStore::resolveRequestToken($request, $record->reference_number);

        abort_unless(
            $this->requestPolicy->view($user, $record, $guestToken),
            403,
            'You are not authorized to view this customization request.',
        );

        $previews = $record->assets
            ->where('asset_type', CustomizationAssetType::PreviewImage)
            ->map(fn ($asset) => [
                'uuid' => $asset->uuid,
                'angle' => $asset->preview_angle ?? 'perspective',
                'url' => $this->assetService->temporarySignedUrl($asset, 60),
            ])
            ->values()
            ->all();

        $logoAsset = $record->assets
            ->firstWhere('asset_type', CustomizationAssetType::CustomLogo);

        return Inertia::render('customer/customization-request-confirmation', [
            'requestSummary' => [
                'id' => $record->id,
                'referenceNumber' => $record->reference_number,
                'status' => $record->status->value,
                'statusLabel' => $record->status->label(),
                'submittedAt' => $record->submitted_at->toIso8601String(),
                'modelVersion' => $record->model_version,
                'schemaVersion' => $record->schema_version,
                'boatSnapshot' => $record->boat_snapshot,
                'customerSnapshot' => $record->customer_snapshot,
                'configuration' => $record->configuration,
                'additionalRequirements' => $record->additional_requirements,
                'previews' => $previews,
                'logoUrl' => $logoAsset ? $this->assetService->temporarySignedUrl($logoAsset, 60) : null,
                'pdfDownloadUrl' => route('customization-requests.pdf', ['reference' => $record->reference_number]),
            ],
        ]);
    }

    /**
     * Generate and download a PDF customization request summary.
     */
    public function pdf(Request $request, string $reference): HttpResponse
    {
        $record = CustomizationRequest::query()
            ->with(['assets', 'statusHistories'])
            ->where('reference_number', $reference)
            ->firstOrFail();

        $user = $request->user();
        $guestToken = GuestAccessTokenStore::resolveRequestToken($request, $record->reference_number);

        abort_unless(
            $this->requestPolicy->view($user, $record, $guestToken),
            403,
            'You are not authorized to download this customization request summary.',
        );

        return $this->summaryPdfService->download($record);
    }
}
