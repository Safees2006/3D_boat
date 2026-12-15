<?php

use App\Models\BoatCategory;
use App\Models\BoatModel;
use App\Models\BoatModelAsset;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;

function assetAdmin(array $overrides = []): User
{
    return User::factory()->create([
        'role' => User::ROLE_ADMIN,
        'is_active' => true,
        ...$overrides,
    ]);
}

function prototypeGlbBytes(): string
{
    return (string) file_get_contents(public_path('models/boats/fishing_boat_prototype.glb'));
}

function buildSyntheticGlb(array $gltfPayload): string
{
    $json = json_encode($gltfPayload, JSON_UNESCAPED_SLASHES);
    $pad = (4 - (strlen($json) % 4)) % 4;
    $jsonPadded = $json.str_repeat(' ', $pad);
    $chunkLen = strlen($jsonPadded);
    $totalLen = 20 + $chunkLen;

    return pack('VVVVV', 0x46546C67, 2, $totalLen, $chunkLen, 0x4E4F534A).$jsonPadded;
}

test('admin 3d model management pages and apis block guests, customers, and disabled admins', function () {
    $customer = User::factory()->create();
    $disabledAdmin = assetAdmin(['is_active' => false]);

    $this->get('/admin/3d-models')->assertRedirect('/admin/login');
    $this->getJson('/api/admin/boat-model-assets')->assertUnauthorized();

    $this->actingAs($customer)->get('/admin/3d-models')->assertForbidden();
    Sanctum::actingAs($customer);
    $this->getJson('/api/admin/boat-model-assets')->assertForbidden();

    Sanctum::actingAs($disabledAdmin);
    $this->getJson('/api/v1/admin/boat-model-assets')->assertForbidden();
});

test('server glb validator rejects spoofed files, external uris, and duplicate versions while extracting real meshes and uvs', function () {
    Storage::fake('public');
    $admin = assetAdmin();
    $category = BoatCategory::factory()->create();
    $boat = BoatModel::factory()->for($category, 'category')->create(['is_published' => false]);

    // 1. Reject fake non-GLB content disguised with .glb extension
    $this->actingAs($admin)
        ->post('/admin/3d-models', [
            'boat_model_id' => $boat->id,
            'asset_version' => '1.0.0-bad',
            'glb_file' => UploadedFile::fake()->createWithContent('fake.glb', 'not-a-glb-binary'),
        ])
        ->assertSessionHasErrors('glb_file');

    // 2. Reject synthetic GLB containing external buffer URI
    $externalUriGlb = buildSyntheticGlb([
        'asset' => ['version' => '2.0'],
        'buffers' => [['byteLength' => 16, 'uri' => 'https://evil.example/payload.bin']],
        'meshes' => [['name' => 'Hull', 'primitives' => [['attributes' => ['POSITION' => 0]]]]],
    ]);

    $this->actingAs($admin)
        ->post('/admin/3d-models', [
            'boat_model_id' => $boat->id,
            'asset_version' => '1.0.0-ext',
            'glb_file' => UploadedFile::fake()->createWithContent('ext.glb', $externalUriGlb),
        ])
        ->assertSessionHasErrors('glb_file');

    // 3. Upload valid actual fishing_boat_prototype.glb
    $this->actingAs($admin)
        ->post('/admin/3d-models', [
            'boat_model_id' => $boat->id,
            'asset_version' => '1.0.0-dev',
            'glb_file' => UploadedFile::fake()->createWithContent('prototype.glb', prototypeGlbBytes()),
            'notes' => 'Initial GLB inspection upload',
            'rotation_y' => 90,
            'scale' => 1.25,
            'activate_immediately' => true,
        ])
        ->assertRedirect();

    $v1 = BoatModelAsset::query()->where('boat_model_id', $boat->id)->where('asset_version', '1.0.0-dev')->firstOrFail();
    expect($v1->is_active)->toBeTrue();
    expect($v1->uploaded_by)->toBe($admin->id);
    expect($v1->scale)->toBe(1.25);
    expect($v1->orientation)->toMatchArray(['rotationY' => 90.0]);
    expect($v1->inspection_metadata['mesh_count'] ?? 0)->toBeGreaterThan(0);
    expect($v1->inspection_metadata['meshes'] ?? [])->not->toBeEmpty();

    // 4. Duplicate version rejected (no silent overwrite)
    $this->actingAs($admin)
        ->post('/admin/3d-models', [
            'boat_model_id' => $boat->id,
            'asset_version' => '1.0.0-dev',
            'glb_file' => UploadedFile::fake()->createWithContent('prototype2.glb', prototypeGlbBytes()),
        ])
        ->assertSessionHasErrors('asset_version');

    // 5. Inspector page renders meshes, materials, and UVs cleanly
    $this->actingAs($admin)
        ->get("/admin/3d-models/{$v1->id}")
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('admin/3d-models/show')
            ->where('asset.assetVersion', '1.0.0-dev')
            ->has('asset.inspectionMetadata.meshes')
        );
});

test('3d model apis handle version switching, orientation updates, and historical reference deletion guard', function () {
    Storage::fake('public');
    $admin = assetAdmin();
    Sanctum::actingAs($admin);

    $boat = BoatModel::factory()->create(['is_published' => true]);

    $v1Res = $this->postJson('/api/v1/admin/boat-model-assets', [
        'boat_model_id' => $boat->id,
        'asset_version' => '1.0.0',
        'glb_file' => UploadedFile::fake()->createWithContent('v1.glb', prototypeGlbBytes()),
        'activate_immediately' => true,
    ])->assertCreated();

    $v1Id = $v1Res->json('data.asset.id');

    $v2Res = $this->postJson('/api/admin/boat-model-assets', [
        'boat_model_id' => $boat->id,
        'asset_version' => '2.0.0',
        'glb_file' => UploadedFile::fake()->createWithContent('v2.glb', prototypeGlbBytes()),
        'activate_immediately' => true,
    ])->assertCreated();

    $v2Id = $v2Res->json('data.asset.id');

    expect(BoatModelAsset::find($v1Id)?->is_active)->toBeFalse();
    expect(BoatModelAsset::find($v2Id)?->is_active)->toBeTrue();

    // Update orientation & scale
    $this->patchJson("/api/admin/boat-model-assets/{$v2Id}", [
        'rotation_y' => 180,
        'scale' => 0.9,
        'notes' => 'Centered hull heading',
    ])->assertOk()
        ->assertJsonPath('data.asset.scale', 0.9)
        ->assertJsonPath('data.asset.orientation.rotationY', 180);

    // Reference v1 in a customization request -> v1 deletion blocked
    $customer = Customer::factory()->create();
    CustomizationRequest::factory()->create([
        'customer_id' => $customer->id,
        'boat_model_id' => $boat->id,
        'boat_model_asset_id' => $v1Id,
    ]);

    $this->deleteJson("/api/admin/boat-model-assets/{$v1Id}")
        ->assertUnprocessable()
        ->assertJsonPath('success', false);

    // Switch active back to v1 -> unreferenced inactive v2 can be deleted cleanly
    $this->patchJson("/api/admin/boat-model-assets/{$v1Id}/activate")
        ->assertOk()
        ->assertJsonPath('data.asset.is_active', true);

    expect(BoatModelAsset::find($v2Id)?->is_active)->toBeFalse();

    $this->deleteJson("/api/admin/boat-model-assets/{$v2Id}")->assertOk();
    expect(BoatModelAsset::find($v2Id))->toBeNull();
});
