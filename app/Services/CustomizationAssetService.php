<?php

namespace App\Services;

use App\Enums\CustomizationAssetType;
use App\Models\CustomizationRequestAsset;
use App\Models\User;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpFoundation\StreamedResponse;

class CustomizationAssetService
{
    private const MIME_TO_EXTENSION = [
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/webp' => 'webp',
    ];

    private const IMAGETYPE_TO_MIME = [
        IMAGETYPE_PNG => 'image/png',
        IMAGETYPE_JPEG => 'image/jpeg',
        IMAGETYPE_WEBP => 'image/webp',
    ];

    /**
     * Validate and securely store an uploaded image asset on the private disk.
     *
     * @return array{asset: CustomizationRequestAsset, guestToken: ?string}
     */
    public function storeUploadedImage(
        UploadedFile $file,
        CustomizationAssetType $assetType,
        ?User $user = null,
        ?string $previewAngle = null,
        ?string $existingGuestToken = null,
    ): array {
        if (! $file->isValid()) {
            throw ValidationException::withMessages([
                'file' => ['The uploaded file could not be processed.'],
            ]);
        }

        $maxKb = $assetType === CustomizationAssetType::CustomLogo
            ? (int) config('boatcraft.max_logo_size_kb', 5120)
            : (int) config('boatcraft.max_preview_size_kb', 8192);
        $maxBytes = $maxKb * 1024;

        $realPath = $file->getRealPath();
        if ($realPath === false) {
            throw ValidationException::withMessages([
                'file' => ['Unable to read uploaded file stream.'],
            ]);
        }

        $bytes = file_get_contents($realPath);
        if ($bytes === false || strlen($bytes) === 0) {
            throw ValidationException::withMessages([
                'file' => ['The uploaded file is empty.'],
            ]);
        }

        if (strlen($bytes) > $maxBytes) {
            throw ValidationException::withMessages([
                'file' => ["File size exceeds the maximum allowed {$maxKb} KB limit."],
            ]);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->buffer($bytes);
        if (! is_string($detectedMime) || ! array_key_exists($detectedMime, self::MIME_TO_EXTENSION)) {
            throw ValidationException::withMessages([
                'file' => ['Only valid PNG, JPEG, and WebP images are supported.'],
            ]);
        }

        $imageInfo = @getimagesizefromstring($bytes);
        if ($imageInfo === false) {
            throw ValidationException::withMessages([
                'file' => ['The uploaded file could not be decoded as a valid image.'],
            ]);
        }

        $width = (int) ($imageInfo[0] ?? 0);
        $height = (int) ($imageInfo[1] ?? 0);
        $imageType = (int) ($imageInfo[2] ?? 0);
        $expectedMime = self::IMAGETYPE_TO_MIME[$imageType] ?? null;

        if ($expectedMime !== $detectedMime) {
            throw ValidationException::withMessages([
                'file' => ['Image file signature does not match its detected content type.'],
            ]);
        }

        $minDim = (int) config('boatcraft.min_image_dimension_px', 16);
        $maxDim = (int) config('boatcraft.max_image_dimension_px', 4096);
        if ($width < $minDim || $height < $minDim || $width > $maxDim || $height > $maxDim) {
            throw ValidationException::withMessages([
                'file' => ["Image dimensions must be between {$minDim}px and {$maxDim}px."],
            ]);
        }

        $uuid = (string) Str::uuid();
        $extension = self::MIME_TO_EXTENSION[$detectedMime];
        $disk = (string) config('boatcraft.asset_storage_disk', 'local');
        $storagePath = sprintf(
            'customization-assets/%s/%s/%s.%s',
            now()->format('Y'),
            now()->format('m'),
            $uuid,
            $extension,
        );

        $stored = Storage::disk($disk)->put($storagePath, $bytes);
        if (! $stored) {
            throw new \RuntimeException('Failed to persist customization asset to private storage.');
        }

        $plainGuestToken = null;
        $tokenHash = null;

        if ($user === null) {
            if ($existingGuestToken !== null && $existingGuestToken !== '') {
                $plainGuestToken = $existingGuestToken;
                $tokenHash = GuestAccessTokenStore::hash($existingGuestToken);
            } else {
                $generated = GuestAccessTokenStore::generate();
                $plainGuestToken = $generated['plain'];
                $tokenHash = $generated['hash'];
            }
        }

        try {
            $asset = CustomizationRequestAsset::create([
                'uuid' => $uuid,
                'user_id' => $user?->id,
                'asset_type' => $assetType,
                'storage_disk' => $disk,
                'storage_path' => $storagePath,
                'mime_type' => $detectedMime,
                'file_size' => strlen($bytes),
                'width' => $width,
                'height' => $height,
                'preview_angle' => $previewAngle,
                'access_token_hash' => $tokenHash,
                'expires_at' => now()->addHours((int) config('boatcraft.temp_asset_expiration_hours', 24)),
            ]);
        } catch (\Throwable $e) {
            Storage::disk($disk)->delete($storagePath);
            throw $e;
        }

        return [
            'asset' => $asset,
            'guestToken' => $plainGuestToken,
        ];
    }

    public function streamResponse(CustomizationRequestAsset $asset): StreamedResponse
    {
        $disk = Storage::disk($asset->storage_disk);
        abort_unless($disk->exists($asset->storage_path), 404, 'Asset file not found.');

        return $disk->response($asset->storage_path, null, [
            'Content-Type' => $asset->mime_type,
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, max-age=1800',
        ]);
    }

    public function temporarySignedUrl(CustomizationRequestAsset $asset, int $minutes = 30): string
    {
        return URL::temporarySignedRoute(
            'customization-assets.signed',
            now()->addMinutes($minutes),
            ['uuid' => $asset->uuid],
        );
    }

    /**
     * Remove expired temporary assets that were never attached to a request.
     */
    public function pruneExpiredTemporaryAssets(): int
    {
        $deleted = 0;

        CustomizationRequestAsset::query()
            ->whereNull('customization_request_id')
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->chunkById(100, function ($assets) use (&$deleted) {
                foreach ($assets as $asset) {
                    Storage::disk($asset->storage_disk)->delete($asset->storage_path);
                    $asset->delete();
                    $deleted++;
                }
            });

        return $deleted;
    }

    /**
     * Delete a list of [disk, path] pairs when rolling back failed operations.
     *
     * @param  list<array{disk: string, path: string}>  $storedFiles
     */
    public function deleteStoredFiles(array $storedFiles): void
    {
        foreach ($storedFiles as $item) {
            Storage::disk($item['disk'])->delete($item['path']);
        }
    }
}
