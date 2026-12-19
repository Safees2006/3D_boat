<?php

namespace App\Http\Controllers\Admin;

use App\Enums\SavedDesignStatus;
use App\Http\Controllers\Controller;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Models\CustomizationRequestAsset;
use App\Services\Admin\AdminSavedDesignService;
use App\Services\Admin\DesignExportService;
use App\Support\PublicAssetUrl;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminSavedDesignController extends Controller
{
    public function __construct(
        private AdminSavedDesignService $savedDesignService,
        private DesignExportService $exportService,
    ) {}

    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'status' => ['nullable', 'string', 'in:draft,approved,ordered,archived'],
            'customer_id' => ['nullable', 'integer'],
            'boat_model_id' => ['nullable', 'integer'],
            'sort_by' => ['nullable', 'string', 'in:reference_number,title,status,created_at,updated_at'],
            'sort_dir' => ['nullable', 'string', 'in:asc,desc'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $paginator = $this->savedDesignService->paginate($validated, $perPage);

        $designs = $paginator->through(function (BoatCustomizationDraft $design) {
            $preview = $design->previewImages->firstWhere('preview_angle', 'perspective')
                ?? $design->previewImages->first();

            return [
                'id' => $design->id,
                'referenceNumber' => $design->reference_number ?? sprintf('DES-%06d', $design->id),
                'title' => $design->title ?: ($design->boatModel?->name.' Design'),
                'status' => $design->status->value,
                'statusLabel' => $design->status->label(),
                'customerId' => $design->customer_id,
                'customerName' => $design->customer?->full_name ?? 'Walk-in / Unassigned',
                'customerPhone' => $design->customer?->phone_number,
                'boatModelId' => $design->boat_model_id,
                'boatModelSlug' => $design->boatModel?->slug ?? '',
                'boatModelName' => $design->boatModel?->name ?? 'Fishing Boat',
                'boatModelNumber' => $design->boatModel?->model_number ?? '',
                'modelVersion' => $design->model_version,
                'boatName' => $design->configuration['boatName']['text'] ?? '',
                'designPattern' => $design->configuration['designPattern']['patternId'] ?? 'plain',
                'thumbnailUrl' => $preview
                    ? route('admin.saved-designs.asset-preview', ['id' => $design->id, 'uuid' => $preview->uuid], false)
                    : PublicAssetUrl::web($design->boatModel?->thumbnail_path),
                'ordersCount' => (int) ($design->orders_count ?? 0),
                'createdByName' => $design->creator?->name ?? 'Admin',
                'createdAt' => $design->created_at?->toIso8601String(),
                'updatedAt' => $design->updated_at?->toIso8601String(),
            ];
        });

        $statuses = array_map(
            static fn (SavedDesignStatus $s) => ['value' => $s->value, 'label' => $s->label()],
            SavedDesignStatus::cases(),
        );

        $boatModels = BoatModel::query()->orderBy('name')->get(['id', 'name', 'model_number'])->map(fn ($b) => [
            'id' => $b->id,
            'name' => $b->name,
            'modelNumber' => $b->model_number,
        ])->values()->all();

        $customers = Customer::query()->orderBy('full_name')->limit(200)->get(['id', 'full_name', 'phone_number'])->map(fn ($c) => [
            'id' => $c->id,
            'fullName' => $c->full_name,
            'phoneNumber' => $c->phone_number,
        ])->values()->all();

        return Inertia::render('admin/saved-designs/index', [
            'designs' => $designs,
            'statuses' => $statuses,
            'boatModels' => $boatModels,
            'customers' => $customers,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
                'customer_id' => (string) ($validated['customer_id'] ?? ''),
                'boat_model_id' => (string) ($validated['boat_model_id'] ?? ''),
                'sort_by' => (string) ($validated['sort_by'] ?? 'updated_at'),
                'sort_dir' => (string) ($validated['sort_dir'] ?? 'desc'),
            ],
        ]);
    }

    public function show(int $id): Response
    {
        $design = BoatCustomizationDraft::query()->findOrFail($id);
        $this->authorize('view', $design);

        $customers = Customer::query()->orderBy('full_name')->limit(200)->get(['id', 'full_name', 'phone_number'])->map(fn ($c) => [
            'id' => $c->id,
            'fullName' => $c->full_name,
            'phoneNumber' => $c->phone_number,
        ])->values()->all();

        $statuses = array_map(
            static fn (SavedDesignStatus $s) => ['value' => $s->value, 'label' => $s->label()],
            SavedDesignStatus::cases(),
        );

        return Inertia::render('admin/saved-designs/show', [
            'design' => $this->savedDesignService->detailPayload($design),
            'customers' => $customers,
            'statuses' => $statuses,
            'defaultCurrency' => (string) config('boatcraft.default_currency', 'LKR'),
        ]);
    }

    public function update(Request $request, int $id): RedirectResponse
    {
        $design = BoatCustomizationDraft::query()->findOrFail($id);
        $this->authorize('update', $design);

        $validated = $request->validate([
            'title' => ['required', 'string', 'min:2', 'max:160'],
            'customer_id' => ['nullable', 'integer', 'exists:customers,id'],
            'status' => ['required', 'string', 'in:draft,approved,ordered,archived'],
            'notes' => ['nullable', 'string', 'max:2000'],
        ]);

        $status = SavedDesignStatus::from($validated['status']);

        $design->update([
            'title' => trim($validated['title']),
            'customer_id' => $validated['customer_id'] ?? null,
            'status' => $status,
            'notes' => isset($validated['notes']) && trim((string) $validated['notes']) !== '' ? trim((string) $validated['notes']) : null,
            'archived_at' => $status === SavedDesignStatus::Archived ? ($design->archived_at ?? now()) : null,
            'updated_by' => $request->user()->id,
        ]);

        return back()->with('success', "Saved design {$design->reference_number} updated.");
    }

    public function duplicate(Request $request, int $id): RedirectResponse
    {
        $design = BoatCustomizationDraft::query()->findOrFail($id);
        $this->authorize('view', $design);

        $copy = $this->savedDesignService->duplicate($design, $request->user());

        return redirect()
            ->route('admin.saved-designs.show', ['id' => $copy->id])
            ->with('success', "Duplicated design created as {$copy->reference_number}.");
    }

    public function archive(Request $request, int $id): RedirectResponse
    {
        $design = BoatCustomizationDraft::query()->findOrFail($id);
        $this->authorize('update', $design);

        $this->savedDesignService->archive($design, $request->user());

        return back()->with('success', "Saved design {$design->reference_number} archived.");
    }

    public function restore(Request $request, int $id): RedirectResponse
    {
        $design = BoatCustomizationDraft::query()->findOrFail($id);
        $this->authorize('update', $design);

        $this->savedDesignService->restoreFromArchive($design, $request->user());

        return back()->with('success', "Saved design {$design->reference_number} restored.");
    }

    public function exportJson(Request $request, int $id): JsonResponse
    {
        $design = BoatCustomizationDraft::query()->with(['customer', 'boatModel'])->findOrFail($id);
        $this->authorize('view', $design);

        $payload = $this->exportService->buildJsonDocument(
            configuration: is_array($design->configuration) ? $design->configuration : [],
            boatModel: $design->boatModel,
            actor: $request->user(),
            design: $design,
        );

        $filename = strtolower((string) ($design->reference_number ?? "design-{$design->id}")).'-configuration.json';

        return response()->json($payload, 200, [
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    }

    public function exportPdf(Request $request, int $id): HttpResponse
    {
        $design = BoatCustomizationDraft::query()->with(['customer', 'boatModel', 'previewImages'])->findOrFail($id);
        $this->authorize('view', $design);

        return $this->exportService->downloadPdf(
            configuration: is_array($design->configuration) ? $design->configuration : [],
            boatModel: $design->boatModel,
            actor: $request->user(),
            design: $design,
        );
    }

    public function exportZip(Request $request, int $id): BinaryFileResponse
    {
        $design = BoatCustomizationDraft::query()->with(['customer', 'boatModel', 'previewImages'])->findOrFail($id);
        $this->authorize('view', $design);

        $validated = $request->validate([
            'png_views' => ['nullable', 'array'],
            'png_views.*' => ['nullable', 'string'],
            'jpeg_views' => ['nullable', 'array'],
            'jpeg_views.*' => ['nullable', 'string'],
            'customized_glb' => ['nullable', 'file', 'max:51200'],
        ]);

        return $this->exportService->downloadZip(
            configuration: is_array($design->configuration) ? $design->configuration : [],
            boatModel: $design->boatModel,
            actor: $request->user(),
            design: $design,
            pngViews: is_array($validated['png_views'] ?? null) ? $validated['png_views'] : [],
            jpegViews: is_array($validated['jpeg_views'] ?? null) ? $validated['jpeg_views'] : [],
            customizedGlb: $request->file('customized_glb'),
        );
    }

    public function streamAsset(int $id, string $uuid): StreamedResponse
    {
        $design = BoatCustomizationDraft::query()->findOrFail($id);
        $this->authorize('view', $design);

        $asset = CustomizationRequestAsset::query()
            ->where('draft_id', $design->id)
            ->where('uuid', $uuid)
            ->firstOrFail();

        $disk = $asset->storage_disk ?: config('boatcraft.asset_storage_disk', 'local');
        if ($asset->storage_path === '' || ! Storage::disk($disk)->exists($asset->storage_path)) {
            abort(404, 'Preview asset not found.');
        }

        return response()->stream(function () use ($disk, $asset): void {
            $stream = Storage::disk($disk)->readStream($asset->storage_path);
            if ($stream !== false) {
                fpassthru($stream);
                fclose($stream);
            }
        }, 200, [
            'Content-Type' => $asset->mime_type,
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
