<?php

namespace App\Services;

use App\Enums\CustomizationAssetType;
use App\Models\CustomizationRequest;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Storage;

class CustomizationSummaryPdfService
{
    public function download(CustomizationRequest $record): HttpResponse
    {
        $record->loadMissing(['assets', 'statusHistories']);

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
