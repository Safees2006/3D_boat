<?php

namespace App\Services;

use App\Enums\CustomizationAssetType;
use App\Models\Quotation;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Storage;

class QuotationPdfService
{
    /**
     * Generate downloadable PDF directly from persisted quotation data (never exposes private_notes).
     */
    public function download(Quotation $quotation): HttpResponse
    {
        $quotation->loadMissing([
            'items',
            'customizationRequest.assets',
            'acceptances',
        ]);

        $gdAvailable = extension_loaded('gd');
        $embeddedPreviews = [];

        $assets = $quotation->customizationRequest?->assets ?? collect();
        foreach ($assets->where('asset_type', CustomizationAssetType::PreviewImage) as $asset) {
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

        $latestAcceptance = $quotation->acceptances
            ->firstWhere('revision_number', $quotation->current_revision_number)
            ?? $quotation->acceptances->first();

        $pdf = Pdf::loadView('pdf.quotation', [
            'quotation' => $quotation,
            'embeddedPreviews' => $embeddedPreviews,
            'latestAcceptance' => $latestAcceptance,
        ])->setPaper('a4');

        return $pdf->download("BoatCraft-Quotation-{$quotation->quotation_number}.pdf");
    }
}
