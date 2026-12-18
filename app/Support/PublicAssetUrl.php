<?php

namespace App\Support;

class PublicAssetUrl
{
    /**
     * Convert a relative public path into an absolute mobile-accessible HTTP URL.
     */
    public static function absolute(?string $path): ?string
    {
        if ($path === null || $path === '') {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return url(ltrim($path, '/'));
    }

    /**
     * Alias for API resources needing absolute mobile-accessible public asset URLs.
     */
    public static function api(?string $path): ?string
    {
        return self::absolute($path);
    }

    /**
     * Convert a relative public path into a root-relative web URL.
     */
    public static function web(?string $path): ?string
    {
        if ($path === null || $path === '') {
            return null;
        }

        if (str_starts_with($path, 'http://') || str_starts_with($path, 'https://')) {
            return $path;
        }

        return '/'.ltrim($path, '/');
    }
}
