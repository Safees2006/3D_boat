<?php

use App\Models\User;
use App\Support\ApiResponse;
use Illuminate\Pagination\LengthAwarePaginator;
use Laravel\Sanctum\Sanctum;

test('api v1 health endpoint returns standardized success response', function () {
    $response = $this->getJson('/api/v1/health');

    $response->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('message', 'BoatCraft API v1 is operational.')
        ->assertJsonPath('data.status', 'healthy')
        ->assertJsonPath('data.api_version', 'v1')
        ->assertJsonStructure([
            'success',
            'message',
            'data' => ['status', 'app', 'api_version', 'timestamp'],
        ]);
});

test('unauthenticated api v1 request returns json 401 envelope without accept header', function () {
    $response = $this->get('/api/v1/user');

    $response->assertUnauthorized()
        ->assertHeader('content-type', 'application/json')
        ->assertExactJson([
            'success' => false,
            'message' => 'Unauthenticated.',
            'errors' => null,
        ]);
});

test('authenticated active admin sanctum user can access api v1 user endpoint and customer is forbidden', function () {
    $customer = User::factory()->create();
    Sanctum::actingAs($customer);
    $this->getJson('/api/v1/user')->assertForbidden();

    $user = User::factory()->admin()->create();
    Sanctum::actingAs($user);

    $response = $this->getJson('/api/v1/user');

    $response->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonPath('data.id', $user->id)
        ->assertJsonPath('data.email', $user->email);
});

test('missing api v1 route returns json 404 envelope', function () {
    $response = $this->get('/api/v1/non-existent-endpoint');

    $response->assertNotFound()
        ->assertHeader('content-type', 'application/json')
        ->assertExactJson([
            'success' => false,
            'message' => 'Resource not found.',
            'errors' => null,
        ]);
});

test('api response paginated helper formats collection envelope consistently', function () {
    $paginator = new LengthAwarePaginator(
        items: [['id' => 1, 'name' => 'Cruiser 28']],
        total: 1,
        perPage: 15,
        currentPage: 1,
        options: ['path' => 'http://localhost/api/v1/boats'],
    );

    $response = ApiResponse::paginated($paginator, 'Boats retrieved.');
    $payload = $response->getData(true);

    expect($response->getStatusCode())->toBe(200)
        ->and($payload['success'])->toBeTrue()
        ->and($payload['message'])->toBe('Boats retrieved.')
        ->and($payload['data'])->toBe([['id' => 1, 'name' => 'Cruiser 28']])
        ->and($payload['meta'])->toMatchArray([
            'current_page' => 1,
            'from' => 1,
            'last_page' => 1,
            'per_page' => 15,
            'to' => 1,
            'total' => 1,
        ])
        ->and($payload['links'])->toHaveKeys(['first', 'last', 'prev', 'next']);
});
