<?php

namespace App\Services\Admin;

use App\Enums\CustomizationAssetType;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Models\CustomizationRequestAsset;
use App\Models\User;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use ZipArchive;

class DesignExportService
{
    public function buildJsonDocument(
        array $configuration,
        BoatModel $boatModel,
        User $actor,
        ?BoatCustomizationDraft $design = null,
        ?Customer $customer = null,
        ?string $title = null,
        ?string $notes = null,
    ): array {
        $resolvedCustomer = $customer ?? $design?->customer;

        return [
            'exportedAt' => now()->toIso8601String(),
            'exportedBy' => $actor->name,
            'referenceNumber' => $design?->reference_number ?? 'STUDIO-SESSION',
            'title' => $title ?: ($design?->title ?: $boatModel->name.' Design'),
            'status' => $design?->status->value ?? 'studio_session',
            'notes' => $notes ?? $design?->notes,
            'boatModel' => [
                'id' => $boatModel->id,
                'name' => $boatModel->name,
                'slug' => $boatModel->slug,
                'modelNumber' => $boatModel->model_number,
                'assetVersion' => $design?->model_version ?? ($configuration['modelVersion'] ?? null),
            ],
            'customer' => $resolvedCustomer ? [
                'id' => $resolvedCustomer->id,
                'fullName' => $resolvedCustomer->full_name,
                'phoneNumber' => $resolvedCustomer->phone_number,
                'email' => $resolvedCustomer->email,
                'address' => $resolvedCustomer->address,
            ] : null,
            'configuration' => $configuration,
        ];
    }

    /**
     * @param  array<string, string>  $clientJpegViews
     */
    public function generatePdfBytes(
        array $configuration,
        BoatModel $boatModel,
        User $actor,
        ?BoatCustomizationDraft $design = null,
        ?Customer $customer = null,
        ?string $title = null,
        ?string $notes = null,
        array $clientJpegViews = [],
    ): string {
        $gdAvailable = extension_loaded('gd');
        $embeddedPreviews = [];

        $allowedAngles = ['perspective', 'left', 'right', 'front', 'back', 'top'];
        foreach ($allowedAngles as $angle) {
            if (isset($clientJpegViews[$angle]) && preg_match('/^data:image\/(jpeg|jpg);base64,/', $clientJpegViews[$angle])) {
                $embeddedPreviews[] = [
                    'angle' => $angle,
                    'dataUri' => $clientJpegViews[$angle],
                ];
            }
        }

        if ($embeddedPreviews === [] && $design !== null) {
            $design->loadMissing('previewImages');
            foreach ($design->previewImages as $asset) {
                if (! $gdAvailable && $asset->mime_type !== 'image/jpeg') {
                    continue;
                }
                $disk = Storage::disk($asset->storage_disk ?: config('boatcraft.asset_storage_disk', 'local'));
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
        }

        $embeddedLogoDataUri = null;
        $logoAsset = $this->resolveLogoAsset($configuration);
        if ($logoAsset !== null && ($gdAvailable || $logoAsset->mime_type === 'image/jpeg')) {
            $disk = Storage::disk($logoAsset->storage_disk ?: config('boatcraft.asset_storage_disk', 'local'));
            if ($disk->exists($logoAsset->storage_path)) {
                $bytes = $disk->get($logoAsset->storage_path);
                if ($bytes !== null && $bytes !== '') {
                    $embeddedLogoDataUri = 'data:'.$logoAsset->mime_type.';base64,'.base64_encode($bytes);
                }
            }
        }

        $resolvedCustomer = $customer ?? $design?->customer;
        $variantCode = $configuration['materialVariant'] ?? null;
        $variantLabel = null;
        if (is_string($variantCode) && $variantCode !== '') {
            if ($variantCode === 'plain') {
                $variantLabel = 'Plain Boat (Neutral Factory Finish)';
            } else {
                $asset = $design?->boatModelAsset ?? $boatModel->activeAsset;
                $matched = collect($asset?->inspection_metadata['material_variants'] ?? [])
                    ->firstWhere('code', $variantCode);
                $variantLabel = is_array($matched) ? ($matched['name'] ?? $variantCode) : $variantCode;
            }
        }

        $pdf = Pdf::loadView('pdf.saved-design-summary', [
            'referenceNumber' => $design?->reference_number ?? 'STUDIO-SESSION',
            'title' => $title ?: ($design?->title ?: $boatModel->name.' Design'),
            'statusLabel' => $design ? $design->status->label() : 'Live Studio Session',
            'boatNameModel' => $boatModel->name,
            'modelVersion' => $design?->model_version ?? ($configuration['modelVersion'] ?? '1.0.0'),
            'variantLabel' => $variantLabel,
            'exportedAt' => now()->format('Y-m-d H:i'),
            'preparedBy' => $actor->name,
            'customer' => $resolvedCustomer ? [
                'fullName' => $resolvedCustomer->full_name,
                'phoneNumber' => $resolvedCustomer->phone_number,
                'email' => $resolvedCustomer->email,
                'address' => $resolvedCustomer->address,
            ] : [],
            'notes' => $notes ?? $design?->notes,
            'configuration' => $configuration,
            'embeddedPreviews' => $embeddedPreviews,
            'embeddedLogoDataUri' => $embeddedLogoDataUri,
        ])->setPaper('a4');

        return $pdf->output();
    }

    public function downloadPdf(
        array $configuration,
        BoatModel $boatModel,
        User $actor,
        ?BoatCustomizationDraft $design = null,
        ?Customer $customer = null,
        ?string $title = null,
        ?string $notes = null,
        array $clientJpegViews = [],
    ): HttpResponse {
        $bytes = $this->generatePdfBytes($configuration, $boatModel, $actor, $design, $customer, $title, $notes, $clientJpegViews);
        $base = Str::slug($design?->reference_number ?: $boatModel->slug.'-studio');

        return response($bytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => "attachment; filename=\"BoatCraft-{$base}-specification.pdf\"",
        ]);
    }

    /**
     * Package PNG/JPG views, PDF specification, JSON configuration, custom logo, and
     * client-exported customized GLB binary into a downloadable ZIP archive.
     *
     * @param  array<string, string>  $pngViews
     * @param  array<string, string>  $jpegViews
     */
    public function downloadZip(
        array $configuration,
        BoatModel $boatModel,
        User $actor,
        ?BoatCustomizationDraft $design = null,
        ?Customer $customer = null,
        ?string $title = null,
        ?string $notes = null,
        array $pngViews = [],
        array $jpegViews = [],
        ?UploadedFile $customizedGlb = null,
    ): BinaryFileResponse {
        if (! class_exists(ZipArchive::class)) {
            abort(500, 'PHP ZipArchive extension is required to build design ZIP packages.');
        }

        $ref = $design?->reference_number ?? Str::slug($boatModel->slug.'-studio');
        $tempDir = storage_path('app/temp-exports');
        if (! is_dir($tempDir)) {
            @mkdir($tempDir, 0775, true);
        }

        $zipPath = $tempDir.'/'.Str::uuid().'.zip';
        $zip = new ZipArchive;
        if ($zip->open($zipPath, ZipArchive::CREATE | ZipArchive::OVERWRITE) !== true) {
            abort(500, 'Unable to initialize ZIP package archive.');
        }

        $jsonPayload = $this->buildJsonDocument($configuration, $boatModel, $actor, $design, $customer, $title, $notes);
        $zip->addFromString('design-configuration.json', json_encode($jsonPayload, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE));

        $pdfBytes = $this->generatePdfBytes($configuration, $boatModel, $actor, $design, $customer, $title, $notes, $jpegViews);
        $zip->addFromString('design-specification.pdf', $pdfBytes);

        // Include client-rendered high-res PNG/JPG views, falling back to stored previews on disk
        $addedAngles = false;
        foreach (['perspective', 'left', 'right', 'front', 'back', 'top'] as $angle) {
            if (isset($pngViews[$angle]) && preg_match('/^data:image\/png;base64,(.+)$/', $pngViews[$angle], $m)) {
                $bin = base64_decode($m[1], true);
                if ($bin !== false && strlen($bin) >= 100) {
                    $zip->addFromString("views/{$angle}.png", $bin);
                    $addedAngles = true;
                }
            }
            if (isset($jpegViews[$angle]) && preg_match('/^data:image\/(jpeg|jpg);base64,(.+)$/', $jpegViews[$angle], $m)) {
                $bin = base64_decode($m[2], true);
                if ($bin !== false && strlen($bin) >= 100) {
                    $zip->addFromString("views/{$angle}.jpg", $bin);
                    $addedAngles = true;
                }
            }
        }

        if (! $addedAngles && $design !== null) {
            $design->loadMissing('previewImages');
            foreach ($design->previewImages as $asset) {
                $disk = Storage::disk($asset->storage_disk ?: config('boatcraft.asset_storage_disk', 'local'));
                if (! $disk->exists($asset->storage_path)) {
                    continue;
                }
                $bytes = $disk->get($asset->storage_path);
                if ($bytes !== null && $bytes !== '') {
                    $ext = $asset->mime_type === 'image/png' ? 'png' : 'jpg';
                    $angle = $asset->preview_angle ?? 'perspective';
                    $zip->addFromString("views/{$angle}.{$ext}", $bytes);
                }
            }
        }

        // Only embed an actually customized binary GLB (validated glTF magic header), never the uncustomized original
        if ($customizedGlb !== null && $customizedGlb->isValid()) {
            $glbBytes = file_get_contents($customizedGlb->getRealPath() ?: '');
            if ($glbBytes !== false && strlen($glbBytes) >= 12 && substr($glbBytes, 0, 4) === 'glTF') {
                $zip->addFromString("model/{$ref}-customized.glb", $glbBytes);
            }
        }

        $logoAsset = $this->resolveLogoAsset($configuration);
        if ($logoAsset !== null) {
            $disk = Storage::disk($logoAsset->storage_disk ?: config('boatcraft.asset_storage_disk', 'local'));
            if ($disk->exists($logoAsset->storage_path)) {
                $logoBytes = $disk->get($logoAsset->storage_path);
                if ($logoBytes !== null && $logoBytes !== '') {
                    $ext = pathinfo($logoAsset->storage_path, PATHINFO_EXTENSION) ?: 'png';
                    $zip->addFromString("assets/custom-logo.{$ext}", $logoBytes);
                }
            }
        }

        $readme = implode("\r\n", [
            "BoatCraft Yard Design Package — {$ref}",
            'Boat Model: '.$boatModel->name.' ('.$boatModel->model_number.')',
            'Exported: '.now()->toDateTimeString().' by '.$actor->name,
            '',
            'Contents:',
            '- design-specification.pdf : Printable yard/customer build specification',
            '- design-configuration.json : Exact serialized customization configuration',
            '- views/*.png & views/*.jpg : Rendered multi-angle 3D boat previews',
            '- model/*-customized.glb : Customized GLB with baked hull materials/graphics (when triggered from live 3D canvas)',
            '- assets/custom-logo.* : Custom boat logo (when attached)',
        ]);
        $zip->addFromString('README.txt', $readme);

        $zip->close();

        return response()
            ->download($zipPath, "BoatCraft-{$ref}-design-package.zip", ['Content-Type' => 'application/zip'])
            ->deleteFileAfterSend(true);
    }

    /**
     * @param  array<string, mixed>  $configuration
     */
    private function resolveLogoAsset(array $configuration): ?CustomizationRequestAsset
    {
        $assetUuid = $configuration['customLogo']['assetId'] ?? null;
        if (! is_string($assetUuid) || $assetUuid === '') {
            return null;
        }

        return CustomizationRequestAsset::query()
            ->where('uuid', $assetUuid)
            ->where('asset_type', CustomizationAssetType::CustomLogo->value)
            ->first();
    }
}
