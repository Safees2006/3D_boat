<?php

namespace App\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class PublicMediaStorage
{
    public const ALLOWED_IMAGE_MIMES = [
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/webp' => 'webp',
    ];

    /**
     * Validate actual raster image contents using finfo + getimagesizefromstring,
     * store under a randomized filename on the public disk, and return a root-relative path.
     */
    public static function storeImage(
        UploadedFile $file,
        string $directory,
        string $errorKey = 'image',
        int $minDimension = 16,
        int $maxDimension = 4096,
    ): string {
        $realPath = $file->getRealPath();
        $contents = $realPath ? @file_get_contents($realPath) : false;

        if ($contents === false || $contents === '') {
            throw ValidationException::withMessages([
                $errorKey => ['Unable to read uploaded image file.'],
            ]);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->buffer($contents) ?: '';

        if (! array_key_exists($detectedMime, self::ALLOWED_IMAGE_MIMES)) {
            throw ValidationException::withMessages([
                $errorKey => ['Uploaded file must be a valid PNG, JPEG, or WebP image.'],
            ]);
        }

        $dimensions = @getimagesizefromstring($contents);
        if ($dimensions === false || ! isset($dimensions[0], $dimensions[1])) {
            throw ValidationException::withMessages([
                $errorKey => ['Uploaded image could not be decoded safely.'],
            ]);
        }

        [$width, $height] = $dimensions;
        if ($width < $minDimension || $height < $minDimension || $width > $maxDimension || $height > $maxDimension) {
            throw ValidationException::withMessages([
                $errorKey => ["Image dimensions must be between {$minDimension}px and {$maxDimension}px."],
            ]);
        }

        $extension = self::ALLOWED_IMAGE_MIMES[$detectedMime];
        $safeDirectory = trim($directory, '/');
        $filename = Str::uuid()->toString().'.'.$extension;
        $relativeStoragePath = "{$safeDirectory}/{$filename}";

        Storage::disk('public')->put($relativeStoragePath, $contents);

        return "storage/{$relativeStoragePath}";
    }

    /**
     * Delete a managed public-storage file safely while leaving shipped static assets untouched.
     */
    public static function deleteIfManaged(?string $path): void
    {
        if ($path === null || $path === '') {
            return;
        }

        $normalized = ltrim($path, '/');
        if (! str_starts_with($normalized, 'storage/')) {
            return;
        }

        $relativeDiskPath = substr($normalized, strlen('storage/'));
        if ($relativeDiskPath !== '' && Storage::disk('public')->exists($relativeDiskPath)) {
            Storage::disk('public')->delete($relativeDiskPath);
        }
    }

    /**
     * Check whether a managed storage file or shipped public asset exists.
     */
    public static function exists(?string $path): bool
    {
        if ($path === null || trim($path) === '') {
            return false;
        }

        $normalized = ltrim(trim($path), '/');
        if (str_starts_with($normalized, 'storage/')) {
            $relativeDiskPath = substr($normalized, strlen('storage/'));

            return $relativeDiskPath !== '' && Storage::disk('public')->exists($relativeDiskPath);
        }

        return is_file(public_path($normalized));
    }
}
