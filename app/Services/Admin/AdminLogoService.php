<?php

namespace App\Services\Admin;

use App\Enums\CustomizationAssetType;
use App\Models\BoatCustomizationDraft;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestAsset;
use App\Models\Order;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AdminLogoService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $scope = (string) ($filters['scope'] ?? '');
        $status = (string) ($filters['status'] ?? '');

        return CustomizationRequestAsset::query()
            ->where('asset_type', CustomizationAssetType::CustomLogo->value)
            ->with(['uploader:id,name', 'draft:id,reference_number,title'])
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('display_name', 'like', $like)
                        ->orWhere('uuid', 'like', $like)
                        ->orWhereHas('draft', fn (Builder $dq) => $dq->where('reference_number', 'like', $like)->orWhere('title', 'like', $like));
                });
            })
            ->when($scope === 'library', fn (Builder $query) => $query->where('is_library_logo', true))
            ->when($scope === 'design_uploads', fn (Builder $query) => $query->where('is_library_logo', false))
            ->when($status === 'active', fn (Builder $query) => $query->where('is_active', true))
            ->when($status === 'inactive', fn (Builder $query) => $query->where('is_active', false))
            ->orderByDesc('is_library_logo')
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Active reusable logos for quick selection inside the Boat Customization Studio.
     *
     * @return list<array<string, mixed>>
     */
    public function activeStudioLogos(): array
    {
        return CustomizationRequestAsset::query()
            ->where('asset_type', CustomizationAssetType::CustomLogo->value)
            ->where('is_active', true)
            ->where('is_library_logo', true)
            ->orderBy('display_name')
            ->orderByDesc('id')
            ->limit(100)
            ->get()
            ->map(fn (CustomizationRequestAsset $logo) => [
                'id' => $logo->id,
                'uuid' => $logo->uuid,
                'name' => $logo->display_name ?: 'Logo #'.$logo->id,
                'mimeType' => $logo->mime_type,
                'width' => $logo->width,
                'height' => $logo->height,
                'fileUrl' => route('admin.logos.file', ['uuid' => $logo->uuid], false),
            ])
            ->values()
            ->all();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function store(UploadedFile $file, array $data, User $actor): CustomizationRequestAsset
    {
        $mime = (string) ($file->getMimeType() ?: $file->getClientMimeType());
        $imageInfo = @getimagesize($file->getRealPath() ?: '');
        if ($imageInfo === false) {
            throw ValidationException::withMessages([
                'image' => ['The uploaded logo could not be verified as a valid image.'],
            ]);
        }

        [$width, $height] = $imageInfo;
        $ext = match ($mime) {
            'image/png' => 'png',
            'image/webp' => 'webp',
            default => 'jpg',
        };

        $uuid = (string) Str::uuid();
        $disk = (string) config('boatcraft.asset_storage_disk', 'local');
        $path = "customizations/logos/library/{$uuid}.{$ext}";

        $contents = file_get_contents($file->getRealPath() ?: '');
        if ($contents === false || ! Storage::disk($disk)->put($path, $contents)) {
            throw ValidationException::withMessages([
                'image' => ['Unable to store logo image on disk.'],
            ]);
        }

        $displayName = isset($data['display_name']) && trim((string) $data['display_name']) !== ''
            ? trim((string) $data['display_name'])
            : pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME);

        return CustomizationRequestAsset::query()->create([
            'uuid' => $uuid,
            'user_id' => $actor->id,
            'uploaded_by' => $actor->id,
            'asset_type' => CustomizationAssetType::CustomLogo->value,
            'display_name' => Str::limit($displayName ?: 'Yard Logo', 120, ''),
            'storage_disk' => $disk,
            'storage_path' => $path,
            'mime_type' => $mime,
            'file_size' => (int) ($file->getSize() ?? strlen($contents)),
            'width' => (int) $width,
            'height' => (int) $height,
            'is_library_logo' => true,
            'is_active' => (bool) ($data['is_active'] ?? true),
            'expires_at' => null,
        ]);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function update(CustomizationRequestAsset $logo, array $data): CustomizationRequestAsset
    {
        $logo->update([
            'display_name' => isset($data['display_name']) && trim((string) $data['display_name']) !== ''
                ? trim((string) $data['display_name'])
                : $logo->display_name,
            'is_library_logo' => array_key_exists('is_library_logo', $data) ? (bool) $data['is_library_logo'] : $logo->is_library_logo,
            'is_active' => array_key_exists('is_active', $data) ? (bool) $data['is_active'] : $logo->is_active,
        ]);

        return $logo->fresh();
    }

    public function delete(CustomizationRequestAsset $logo): void
    {
        $uuid = $logo->uuid;
        $inDraft = $logo->draft_id !== null
            || BoatCustomizationDraft::query()->where('configuration', 'like', "%{$uuid}%")->exists();
        $inOrder = Order::query()->where('configuration', 'like', "%{$uuid}%")->exists();
        $inRequest = $logo->customization_request_id !== null
            || CustomizationRequest::query()->where('configuration', 'like', "%{$uuid}%")->exists();

        if ($inDraft || $inOrder || $inRequest) {
            throw ValidationException::withMessages([
                'logo' => ['This logo is referenced by an existing saved design or order and cannot be deleted. Deactivate it instead.'],
            ]);
        }

        $disk = $logo->storage_disk ?: config('boatcraft.asset_storage_disk', 'local');
        if ($logo->storage_path !== '' && Storage::disk($disk)->exists($logo->storage_path)) {
            Storage::disk($disk)->delete($logo->storage_path);
        }

        $logo->delete();
    }
}
