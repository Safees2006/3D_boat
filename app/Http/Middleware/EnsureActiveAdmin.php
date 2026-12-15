<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Symfony\Component\HttpFoundation\Response;

class EnsureActiveAdmin
{
    /**
     * Allow only active Admin users (`role === 'admin'` + `is_active = true`).
     * Regular customers and deactivated accounts are strictly denied.
     */
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user === null) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'Unauthenticated.',
                    'errors' => null,
                ], 401);
            }

            return redirect()->route('admin.login');
        }

        if (! $user->isAdminPortalUser()) {
            abort(403, 'You do not have administrative portal access.');
        }

        if (! $user->is_active) {
            if ($request->is('api/*') || $request->expectsJson()) {
                return response()->json([
                    'success' => false,
                    'message' => 'This administrative account has been deactivated.',
                    'errors' => null,
                ], 403);
            }

            if ($request->hasSession()) {
                Auth::guard('web')->logout();
                $request->session()->invalidate();
                $request->session()->regenerateToken();
            }

            return redirect()
                ->route('admin.login')
                ->withErrors(['email' => 'Your administrative account has been deactivated.']);
        }

        return $next($request);
    }
}
