<?php

it('redirects root to admin login when unauthenticated', function () {
    $response = $this->get('/');

    $response->assertRedirect('/admin/login');
});
