<?php

use App\Models\User;

test('guests are redirected to the admin login page', function () {
    $this->get('/dashboard')->assertRedirect('/admin/login');
});

test('non-admin users are redirected from dashboard back to admin login', function () {
    $this->actingAs(User::factory()->create(['role' => User::ROLE_CUSTOMER]));

    $this->get('/dashboard')->assertRedirect(route('admin.login', absolute: false));
});

test('active admins visiting dashboard are redirected to admin dashboard', function () {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->get('/dashboard')
        ->assertRedirect(route('admin.dashboard', absolute: false));
});
