<?php

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function catSampleJpegBytes(): string
{
    return (string) file_get_contents(public_path('images/boats/fishing-boat-prototype-main.jpg'));
}

function catAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

test('admin boat categories pages and apis reject customers, disabled admins, and guests', function () {
    $customer = User::factory()->create();
    $disabledAdmin = catAdmin(['is_active' => false]);

    $this->get('/admin/boat-categories')->assertRedirect('/admin/login');
    $this->getJson('/api/admin/boat-categories')->assertUnauthorized();

    $this->actingAs($customer)->get('/admin/boat-categories')->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/boat-categories')->assertForbidden();
    $this->postJson('/api/admin/boat-categories', ['name' => 'Coastal Craft'])->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/v1/admin/boat-categories')->assertForbidden();
});

test('admin can list, create with unique slug & image, edit, toggle status, and safely delete boat categories via web', function () {
    Storage::fake('public');
    $admin = catAdmin();

    $this->actingAs($admin)
        ->post('/admin/boat-categories', [
            'name' => 'Single-Day Coastal',
            'description' => 'One-day FRP fishing hull category.',
            'sort_order' => 2,
            'is_active' => true,
            'image' => UploadedFile::fake()->createWithContent('coastal.jpg', catSampleJpegBytes()),
        ])
        ->assertRedirect();

    $first = BoatCategory::query()->where('name', 'Single-Day Coastal')->firstOrFail();
    expect($first->slug)->toBe('single-day-coastal');
    expect($first->image_path)->toStartWith('storage/boat-categories/');

    // Duplicate name generates unique slug automatically
    $this->actingAs($admin)
        ->post('/admin/boat-categories', [
            'name' => 'Single-Day Coastal',
            'sort_order' => 3,
            'is_active' => true,
        ])
        ->assertRedirect();

    $second = BoatCategory::query()->where('id', '!=', $first->id)->where('name', 'Single-Day Coastal')->firstOrFail();
    expect($second->slug)->toBe('single-day-coastal-2');

    // Attach a boat model to $first to verify safe deletion protection
    BoatModel::factory()->for($first, 'category')->create([
        'is_active' => true,
        'is_published' => true,
    ]);

    // Filter, search, sort & linked boat count work
    $this->actingAs($admin)
        ->get('/admin/boat-categories?search=Single-Day&status=active&sort_by=boat_models_count&sort_dir=desc')
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/boat-categories/index')
            ->has('categories.data', 2)
            ->where('categories.data.0.boatModelsCount', 1)
        );

    // Deactivating $first hides it from public customer API and catalogue page
    $this->actingAs($admin)
        ->patch("/admin/boat-categories/{$first->id}/status", ['is_active' => false])
        ->assertRedirect();

    expect($first->fresh()->is_active)->toBeFalse();

    $publicCategories = $this->getJson('/api/boat-categories')->assertOk()->json('data');
    expect(collect($publicCategories)->pluck('slug')->all())->not->toContain($first->slug);

    // Deletion blocked when linked to an existing boat model
    $this->actingAs($admin)
        ->delete("/admin/boat-categories/{$first->id}")
        ->assertSessionHasErrors('category');
    expect(BoatCategory::query()->find($first->id))->not->toBeNull();

    // Unreferenced category can be updated and deleted cleanly
    $this->actingAs($admin)
        ->patch("/admin/boat-categories/{$second->id}", [
            'name' => 'Multi-Day Offshore',
            'description' => 'Updated offshore hull category.',
            'sort_order' => 1,
            'is_active' => true,
        ])
        ->assertRedirect();

    expect($second->fresh()->slug)->toBe('multi-day-offshore');

    $this->actingAs($admin)
        ->delete("/admin/boat-categories/{$second->id}")
        ->assertRedirect();

    expect(BoatCategory::query()->find($second->id))->toBeNull();
});

test('admin boat categories rest apis support pagination, image validation, status updates, and safe deletion', function () {
    Storage::fake('public');
    $admin = catAdmin();
    Sanctum::actingAs($admin);

    // Reject spoofed non-image upload
    $this->postJson('/api/admin/boat-categories', [
        'name' => 'Spoof Category',
        'image' => UploadedFile::fake()->createWithContent('bad.png', 'not-an-image'),
    ])->assertUnprocessable();

    $createResponse = $this->postJson('/api/v1/admin/boat-categories', [
        'name' => 'Outrigger Canoes',
        'description' => 'Traditional outrigger category.',
        'sort_order' => 5,
        'is_active' => true,
        'image' => UploadedFile::fake()->createWithContent('canoe.jpg', catSampleJpegBytes()),
    ])->assertCreated();

    $catId = $createResponse->json('data.category.id');
    expect($createResponse->json('data.category.slug'))->toBe('outrigger-canoes');
    expect($createResponse->json('data.category.image_url'))->toContain('/storage/boat-categories/');

    $this->getJson('/api/admin/boat-categories?per_page=1')
        ->assertOk()
        ->assertJsonPath('success', true)
        ->assertJsonCount(1, 'data')
        ->assertJsonPath('meta.total', 1);

    $this->getJson("/api/admin/boat-categories/{$catId}")
        ->assertOk()
        ->assertJsonPath('data.category.slug', 'outrigger-canoes');

    $this->patchJson("/api/admin/boat-categories/{$catId}/status", [
        'is_active' => false,
    ])->assertOk()->assertJsonPath('data.category.is_active', false);

    BoatCategory::factory()->create(['name' => 'Lagoon Boats']);
    $linkedBoat = BoatModel::factory()->for(BoatCategory::query()->findOrFail($catId), 'category')->create();

    $this->deleteJson("/api/admin/boat-categories/{$catId}")
        ->assertUnprocessable()
        ->assertJsonPath('success', false);

    $linkedBoat->delete();
    $this->deleteJson("/api/admin/boat-categories/{$catId}")
        ->assertOk()
        ->assertJsonPath('success', true);
});
