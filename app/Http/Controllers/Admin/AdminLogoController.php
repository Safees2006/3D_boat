<?php

namespace App\Http\Controllers\Admin;

use App\Enums\CustomizationAssetType;
use App\Http\Controllers\Controller;
use App\Models\CustomizationRequestAsset;
use App\Services\Admin\AdminLogoService;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminLogoController extends Controller
{
    public function __construct(
        private AdminLogoService $logoService,
    ) {}

    public function index(Request $request): Response
    {
        $validated = $request->validate([
            'search' => ['nullable', 'string', 'max:120'],
            'scope' => ['nullable', 'string', 'in:library,design_uploads'],
            'status' => ['nullable', 'string', 'in:active,inactive'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $perPage = min(max((int) ($validated['per_page'] ?? 15), 1), 100);
        $logos = $this->logoService->paginate($validated, $perPage)->through(fn (CustomizationRequestAsset $logo) => [
            'id' => $logo->id,
            'uuid' => $logo->uuid,
            'displayName' => $logo->display_name ?: ('Logo #'.$logo->id),
            'mimeType' => $logo->mime_type,
            'fileSize' => $logo->file_size,
            'width' => $logo->width,
            'height' => $logo->height,
            'isLibraryLogo' => (bool) $logo->is_library_logo,
            'isActive' => (bool) $logo->is_active,
            'draftReference' => $logo->draft?->reference_number,
            'uploaderName' => $logo->uploader?->name ?? 'System',
            'fileUrl' => route('admin.logos.file', ['uuid' => $logo->uuid], false),
            'createdAt' => $logo->created_at?->toIso8601String(),
        ]);

        return Inertia::render('admin/logos/index', [
            'logos' => $logos,
            'filters' => [
                'search' => (string) ($validated['search'] ?? ''),
                'scope' => (string) ($validated['scope'] ?? ''),
                'status' => (string) ($validated['status'] ?? ''),
            ],
        ]);
    }

    public function store(Request $request): RedirectResponse|JsonResponse
    {
        $maxKb = (int) config('boatcraft.max_logo_size_kb', 5120);
        $validated = $request->validate([
            'display_name' => ['nullable', 'string', 'min:2', 'max:120'],
            'image' => ['required', 'file', 'mimes:png,jpg,jpeg,webp', "max:{$maxKb}"],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $logo = $this->logoService->store($request->file('image'), $validated, $request->user());

        if ($request->expectsJson()) {
            return ApiResponse::created([
                'id' => $logo->id,
                'uuid' => $logo->uuid,
                'name' => $logo->display_name ?: ('Logo #'.$logo->id),
                'mimeType' => $logo->mime_type,
                'width' => $logo->width,
                'height' => $logo->height,
                'fileUrl' => route('admin.logos.file', ['uuid' => $logo->uuid], false),
            ], 'Logo uploaded.');
        }

        return back()->with('success', "Logo \"{$logo->display_name}\" uploaded to Boat Management -> Logos.");
    }

    public function update(Request $request, int $id): RedirectResponse
    {
        $logo = CustomizationRequestAsset::query()
            ->where('asset_type', CustomizationAssetType::CustomLogo->value)
            ->findOrFail($id);

        $validated = $request->validate([
            'display_name' => ['required', 'string', 'min:2', 'max:120'],
            'is_library_logo' => ['nullable', 'boolean'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $this->logoService->update($logo, $validated);

        return back()->with('success', 'Logo details updated.');
    }

    public function updateStatus(Request $request, int $id): RedirectResponse
    {
        $logo = CustomizationRequestAsset::query()
            ->where('asset_type', CustomizationAssetType::CustomLogo->value)
            ->findOrFail($id);

        $validated = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $this->logoService->update($logo, $validated);

        return back()->with('success', $validated['is_active'] ? 'Logo activated.' : 'Logo deactivated.');
    }

    public function destroy(int $id): RedirectResponse
    {
        $logo = CustomizationRequestAsset::query()
            ->where('asset_type', CustomizationAssetType::CustomLogo->value)
            ->findOrFail($id);

        $this->logoService->delete($logo);

        return back()->with('success', 'Logo deleted.');
    }

    public function streamFile(string $uuid): StreamedResponse
    {
        $logo = CustomizationRequestAsset::query()
            ->where('uuid', $uuid)
            ->where('asset_type', CustomizationAssetType::CustomLogo->value)
            ->firstOrFail();

        $disk = $logo->storage_disk ?: config('boatcraft.asset_storage_disk', 'local');
        if ($logo->storage_path === '' || ! Storage::disk($disk)->exists($logo->storage_path)) {
            abort(404, 'Logo file not found.');
        }

        return response()->stream(function () use ($disk, $logo): void {
            $stream = Storage::disk($disk)->readStream($logo->storage_path);
            if ($stream !== false) {
                fpassthru($stream);
                fclose($stream);
            }
        }, 200, [
            'Content-Type' => $logo->mime_type,
            'Cache-Control' => 'private, max-age=3600',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
