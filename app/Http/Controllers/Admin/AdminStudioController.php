<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Policies\BoatCustomizationDraftPolicy;
use App\Services\Admin\AdminLogoService;
use App\Services\Admin\AdminSavedDesignService;
use App\Services\Admin\DesignExportService;
use App\Services\BoatConfiguratorOptionsService;
use App\Services\BoatCustomizationService;
use App\Support\ApiResponse;
use App\Support\BoatPresenter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class AdminStudioController extends Controller
{
    public function __construct(
        private BoatConfiguratorOptionsService $optionsService,
        private BoatCustomizationService $customizationService,
        private AdminSavedDesignService $savedDesignService,
        private AdminLogoService $logoService,
        private DesignExportService $exportService,
        private BoatCustomizationDraftPolicy $draftPolicy,
    ) {}

    public function index(Request $request): Response
    {
        $boatModelsQuery = BoatModel::query()
            ->with(['category:id,name,slug', 'activeAsset'])
            ->where('is_active', true)
            ->whereHas('activeAsset')
            ->orderBy('sort_order')
            ->orderBy('name')
            ->get();

        $boatOptions = $boatModelsQuery->map(fn (BoatModel $b) => [
            'id' => $b->id,
            'slug' => $b->slug,
            'name' => $b->name,
            'modelNumber' => $b->model_number,
            'categoryName' => $b->category?->name ?? 'Fishing Boat',
            'activeAssetVersion' => $b->activeAsset?->asset_version ?? '1.0.0',
        ])->values()->all();

        $restoredDesign = null;
        $restoreError = null;
        $selectedBoatPayload = null;

        $requestedBoatSlug = trim((string) $request->query('boat', ''));
        $designParam = $request->query('design');
        if ($designParam !== null && $designParam !== '') {
            $design = is_numeric($designParam)
                ? BoatCustomizationDraft::query()->with('boatModel:id,slug')->find((int) $designParam)
                : BoatCustomizationDraft::query()->with('boatModel:id,slug')->where('reference_number', (string) $designParam)->first();

            if ($design === null) {
                $restoreError = 'The requested saved design could not be found.';
            } elseif ($requestedBoatSlug !== '' && $design->boatModel?->slug !== $requestedBoatSlug) {
                $restoreError = 'This saved design belongs to a different boat model.';
            } else {
                $this->authorize('view', $design);
                $payload = $this->savedDesignService->buildStudioPayload($design);
                if (! $payload['compatible']) {
                    $restoreError = $payload['error'];
                    $selectedBoatPayload = $payload['boatModel'] ?? null;
                } else {
                    $selectedBoatPayload = $payload['boatModel'];
                    $restoredDesign = $payload['design'];
                }
            }
        }

        if ($selectedBoatPayload === null) {
            /** @var BoatModel|null $chosenBoat */
            $chosenBoat = $requestedBoatSlug !== ''
                ? ($boatModelsQuery->firstWhere('slug', $requestedBoatSlug)
                    ?? BoatModel::query()
                        ->with(['category:id,name,slug', 'activeAsset'])
                        ->where('slug', $requestedBoatSlug)
                        ->where('is_active', true)
                        ->first())
                : null;
            $chosenBoat ??= $boatModelsQuery->first();

            if ($chosenBoat !== null) {
                $selectedBoatPayload = BoatPresenter::configuratorModel($chosenBoat);
                $selectedBoatPayload['plainConfiguration'] = $this->optionsService->resolvePlainStudioDefaults(
                    $chosenBoat,
                    $chosenBoat->activeAsset,
                    $selectedBoatPayload['parts'] ?? [],
                );
                // Enforce neutral plain boat defaults on Studio entry
                $selectedBoatPayload['defaultConfiguration'] = $selectedBoatPayload['plainConfiguration'];
                $selectedBoatPayload['defaultCameraView'] = 'perspective';
            }
        }

        $customers = Customer::query()
            ->orderBy('full_name')
            ->limit(250)
            ->get(['id', 'full_name', 'phone_number', 'email', 'address'])
            ->map(fn (Customer $c) => [
                'id' => $c->id,
                'fullName' => $c->full_name,
                'phoneNumber' => $c->phone_number,
                'email' => $c->email,
                'address' => $c->address,
            ])
            ->values()
            ->all();

        $initialCustomerId = is_numeric($request->query('customer')) && ! $request->boolean('fresh')
            ? (int) $request->query('customer')
            : ($request->filled('customer') && $restoredDesign === null
                ? (int) $request->query('customer')
                : ($restoredDesign['customerId'] ?? null));

        return Inertia::render('admin/studio/index', [
            'boatOptions' => $boatOptions,
            'boatModel' => $selectedBoatPayload,
            'restoredDesign' => $restoredDesign,
            'restoreError' => $restoreError,
            'customers' => $customers,
            'initialCustomerId' => $initialCustomerId,
            'libraryLogos' => $this->logoService->activeStudioLogos(),
            'studioSessionNonce' => $request->boolean('fresh') ? (string) Str::uuid() : null,
        ]);
    }

    public function saveDesign(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'design_id' => ['nullable', 'integer', 'exists:boat_customization_drafts,id'],
            'boat_model_slug' => ['required', 'string', 'exists:boat_models,slug'],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'title' => ['nullable', 'string', 'max:160'],
            'status' => ['nullable', 'string', 'in:draft,approved'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'configuration' => ['required', 'array'],
            'previews' => ['nullable', 'array'],
            'previews.*' => ['nullable', 'string'],
        ]);

        $boatModel = BoatModel::query()
            ->where('slug', $validated['boat_model_slug'])
            ->where('is_active', true)
            ->firstOrFail();

        $existing = null;
        if (! empty($validated['design_id'])) {
            $existing = BoatCustomizationDraft::query()->findOrFail((int) $validated['design_id']);
            $this->authorize('update', $existing);
        }

        $saved = $this->savedDesignService->save(
            $request->user(),
            $boatModel,
            $validated,
            $existing,
        );

        return ApiResponse::created([
            'id' => $saved->id,
            'referenceNumber' => $saved->reference_number,
            'title' => $saved->title,
            'status' => $saved->status->value,
            'statusLabel' => $saved->status->label(),
            'customerId' => $saved->customer_id,
            'modelVersion' => $saved->model_version,
            'updatedAt' => $saved->updated_at?->toIso8601String(),
        ], $existing ? "Saved design {$saved->reference_number} updated." : "Design {$saved->reference_number} saved.");
    }

    public function uploadLogo(Request $request): JsonResponse
    {
        $maxKb = (int) config('boatcraft.max_logo_size_kb', 5120);
        $validated = $request->validate([
            'image' => ['required', 'file', 'mimes:png,jpg,jpeg,webp', "max:{$maxKb}"],
            'display_name' => ['nullable', 'string', 'max:120'],
        ]);

        $logo = $this->logoService->store($request->file('image'), [
            'display_name' => $validated['display_name'] ?? null,
            'is_active' => true,
        ], $request->user());

        return ApiResponse::created([
            'uuid' => $logo->uuid,
            'assetType' => $logo->asset_type->value,
            'mimeType' => $logo->mime_type,
            'fileSize' => $logo->file_size,
            'width' => $logo->width,
            'height' => $logo->height,
            'displayName' => $logo->display_name,
            'previewUrl' => route('admin.logos.file', ['uuid' => $logo->uuid], false),
        ], 'Custom logo uploaded.');
    }

    public function exportPdf(Request $request): HttpResponse
    {
        [$boatModel, $normalized, $customer, $title, $notes, $jpegViews] = $this->validateExportPayload($request);

        return $this->exportService->downloadPdf(
            configuration: $normalized,
            boatModel: $boatModel,
            actor: $request->user(),
            design: null,
            customer: $customer,
            title: $title,
            notes: $notes,
            clientJpegViews: $jpegViews,
        );
    }

    public function exportZip(Request $request): BinaryFileResponse
    {
        [$boatModel, $normalized, $customer, $title, $notes, $jpegViews, $pngViews] = $this->validateExportPayload($request);

        return $this->exportService->downloadZip(
            configuration: $normalized,
            boatModel: $boatModel,
            actor: $request->user(),
            design: null,
            customer: $customer,
            title: $title,
            notes: $notes,
            pngViews: $pngViews,
            jpegViews: $jpegViews,
            customizedGlb: $request->file('customized_glb'),
        );
    }

    /**
     * @return array{0: BoatModel, 1: array<string, mixed>, 2: ?Customer, 3: ?string, 4: ?string, 5: array<string, string>, 6: array<string, string>}
     */
    private function validateExportPayload(Request $request): array
    {
        $rawConfig = $request->input('configuration');
        if (is_string($rawConfig)) {
            $decoded = json_decode($rawConfig, true);
            if (is_array($decoded)) {
                $request->merge(['configuration' => $decoded]);
            }
        }

        $validated = $request->validate([
            'boat_model_slug' => ['required', 'string', 'exists:boat_models,slug'],
            'configuration' => ['required', 'array'],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'title' => ['nullable', 'string', 'max:160'],
            'notes' => ['nullable', 'string', 'max:2000'],
            'png_views' => ['nullable', 'array'],
            'png_views.*' => ['nullable', 'string'],
            'jpeg_views' => ['nullable', 'array'],
            'jpeg_views.*' => ['nullable', 'string'],
            'customized_glb' => ['nullable', 'file', 'max:51200'],
        ]);

        $boatModel = BoatModel::query()
            ->with(['activeAsset'])
            ->where('slug', $validated['boat_model_slug'])
            ->firstOrFail();

        $asset = $boatModel->assets()
            ->where('asset_version', (string) ($validated['configuration']['modelVersion'] ?? ''))
            ->first() ?? $boatModel->activeAsset;

        abort_if($asset === null, 422, 'No active 3D asset exists for export.');

        ['normalized' => $normalized] = $this->customizationService->validateAndNormalize(
            $boatModel,
            $asset,
            $validated['configuration'],
            $request->user(),
            [],
        );

        $customer = ! empty($validated['customer_id'])
            ? Customer::query()->find((int) $validated['customer_id'])
            : null;

        return [
            $boatModel,
            $normalized,
            $customer,
            $validated['title'] ?? null,
            $validated['notes'] ?? null,
            is_array($validated['jpeg_views'] ?? null) ? $validated['jpeg_views'] : [],
            is_array($validated['png_views'] ?? null) ? $validated['png_views'] : [],
        ];
    }
}
