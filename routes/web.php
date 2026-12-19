<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Web Entry Routes — Private Boat Yard Software
|--------------------------------------------------------------------------
|
| BoatCraft operates strictly as a private internal Admin application.
| Public landing pages, public boat catalogues, public self-service portals,
| and mobile webviews are disabled; unauthenticated visitors redirect to
| /admin/login.
|
*/

Route::get('/', function (Request $request) {
    $user = $request->user();

    if ($user !== null && $user->isActiveAdmin()) {
        return redirect()->route('admin.dashboard');
    }

    return redirect()->route('admin.login');
})->name('home');

Route::get('dashboard', function (Request $request) {
    $user = $request->user();

    if ($user !== null && $user->isActiveAdmin()) {
        return redirect()->route('admin.dashboard');
    }

    return redirect()->route('admin.login');
})->name('dashboard');

require __DIR__.'/admin.php';
require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
