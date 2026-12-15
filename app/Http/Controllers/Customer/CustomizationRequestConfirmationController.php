<?php

namespace App\Http\Controllers\Customer;

use App\Enums\CustomizationAssetType;
use App\Http\Controllers\Controller;
use App\Models\CustomizationRequest;
use App\Policies\CustomizationRequestPolicy;
use App\Services\CustomizationAssetService;
use App\Support\GuestAccessTokenStore;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class CustomizationRequestConfirmationController extends Controller
{
    public function __construct(
        private CustomizationRequestPolicy $requestPolicy,
        private CustomizationAssetService $assetService,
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

        $gdAvailable = extension_loaded('gd');

        $embeddedPreviews = [];
        foreach ($record->assets->where('asset_type', CustomizationAssetType::PreviewImage) as $asset) {
            if (! $gdAvailable && $asset->mime_type !== 'image/jpeg') {
                continue;
            }

            $disk = Storage::disk($asset->storage_disk);
            if (! $disk->exists($asset->storage_path)) {
                continue;
            }

            $bytes = $disk->get($asset->storage_path);
            if ($bytes !== null && $bytes !== '') {
                $embeddedPreviews[] = [
                    'angle' => $asset->preview_angle ?? 'perspective',
                    'dataUri' => 'data:'.$asset->mime_type.';base64,'.base64_encode($bytes),
                ];
            }
        }

        $embeddedLogoDataUri = null;
        $logoAsset = $record->assets->firstWhere('asset_type', CustomizationAssetType::CustomLogo);
        if ($logoAsset !== null && ($gdAvailable || $logoAsset->mime_type === 'image/jpeg')) {
            $disk = Storage::disk($logoAsset->storage_disk);
            if ($disk->exists($logoAsset->storage_path)) {
                $bytes = $disk->get($logoAsset->storage_path);
                if ($bytes !== null && $bytes !== '') {
                    $embeddedLogoDataUri = 'data:'.$logoAsset->mime_type.';base64,'.base64_encode($bytes);
                }
            }
        }

        $pdf = Pdf::loadView('pdf.customization-request-summary', [
            'requestRecord' => $record,
            'embeddedPreviews' => $embeddedPreviews,
            'embeddedLogoDataUri' => $embeddedLogoDataUri,
        ])->setPaper('a4');

        return $pdf->download("BoatCraft-Request-{$record->reference_number}.pdf");
    }
}
