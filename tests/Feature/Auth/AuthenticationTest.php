<?php

use App\Models\User;

test('login route redirects to admin login screen', function () {
    $response = $this->get('/login');

    $response->assertRedirect('/admin/login');
});

test('active admin users can authenticate using the admin login screen', function () {
    $admin = User::factory()->admin()->create();

    $response = $this->post('/admin/login', [
        'email' => $admin->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('admin.dashboard', absolute: false));
});

test('customer role accounts cannot authenticate into private yard portal', function () {
    $user = User::factory()->create(['role' => User::ROLE_CUSTOMER]);

    $this->post('/admin/login', [
        'email' => $user->email,
        'password' => 'password',
    ])->assertSessionHasErrors('email');

    $this->assertGuest();
});

test('users can not authenticate with invalid password', function () {
    $admin = User::factory()->admin()->create();

    $this->post('/admin/login', [
        'email' => $admin->email,
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('admin users can logout', function () {
    $admin = User::factory()->admin()->create();

    $response = $this->actingAs($admin)->post('/admin/logout');

    $this->assertGuest();
    $response->assertRedirect('/admin/login');
});
