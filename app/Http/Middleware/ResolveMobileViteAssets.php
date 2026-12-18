<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

class ResolveMobileViteAssets
{
    /**
     * Ensure mobile WebView routes and non-loopback / mobile clients always resolve
     * compiled production /build bundles instead of inaccessible desktop Vite HMR
     * hosts such as http://[::1]:5173 when a build manifest exists.
     *
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        Vite::useHotFile(
            $this->shouldBypassDevHotServer($request)
                ? storage_path('framework/mobile-webview.hot')
                : public_path('hot'),
        );

        return $next($request);
    }

    private function shouldBypassDevHotServer(Request $request): bool
    {
        if (! file_exists(public_path('build/manifest.json'))) {
            return false;
        }

        if ($request->is('mobile', 'mobile/*')) {
            return true;
        }

        $hotFile = public_path('hot');
        if (! file_exists($hotFile)) {
            return false;
        }

        $hotUrl = trim((string) @file_get_contents($hotFile));
        if ($hotUrl === '') {
            return true;
        }

        $hotHost = strtolower((string) parse_url($hotUrl, PHP_URL_HOST));
        $hotHostStripped = trim($hotHost, '[]');

        if (! in_array($hotHostStripped, ['localhost', '127.0.0.1', '::1', '0.0.0.0'], true)) {
            return false;
        }

        $requestHost = strtolower(trim($request->getHost(), '[]'));
        if (! in_array($requestHost, ['localhost', '127.0.0.1', '::1'], true)) {
            return true;
        }

        $userAgent = (string) $request->userAgent();

        return preg_match('/\b(Android|Mobile|iPhone|iPad|iPod|wv)\b/i', $userAgent) === 1;
    }
}
