<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateAdminPasswordRequest;
use App\Http\Requests\Admin\UpdateAdminProfileRequest;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class AdminProfileController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('admin/profile', [
            'profile' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'phoneNumber' => $user->phone_number,
                'roleLabel' => 'Admin',
                'lastLoginAt' => $user->last_login_at?->toIso8601String(),
                'createdAt' => $user->created_at?->toIso8601String(),
            ],
            'activeTab' => $request->routeIs('admin.settings') ? 'appearance' : 'profile',
        ]);
    }

    public function updateProfile(UpdateAdminProfileRequest $request): RedirectResponse
    {
        $user = $request->user();
        $validated = $request->validated();

        $newEmail = strtolower(trim((string) $validated['email']));
        $emailChanged = $newEmail !== strtolower($user->email);

        $user->fill([
            'name' => trim((string) $validated['name']),
            'email' => $newEmail,
            'phone_number' => isset($validated['phone_number']) && trim((string) $validated['phone_number']) !== ''
                ? trim((string) $validated['phone_number'])
                : null,
        ]);

        if ($emailChanged) {
            $user->email_verified_at = null;
        }

        $user->save();

        return back()->with('success', 'Your profile details have been updated.');
    }

    public function updatePassword(UpdateAdminPasswordRequest $request): RedirectResponse
    {
        $request->user()->update([
            'password' => Hash::make((string) $request->validated()['password']),
        ]);

        return back()->with('success', 'Your password has been updated.');
    }
}
