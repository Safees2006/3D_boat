<?php

namespace App\Services;

use Illuminate\Validation\ValidationException;

class GlbInspector
{
    private const GLTF_MAGIC = 0x46546C67; // 'glTF' little-endian

    private const JSON_CHUNK_TYPE = 0x4E4F534A; // 'JSON'

    private const BIN_CHUNK_TYPE = 0x004E4942; // 'BIN\0'

    /**
     * Validate binary GLB v2 contents and extract server-verified mesh, material, and UV metadata.
     * Rejects non-GLB binaries, malformed JSON chunks, external resource URIs, and excessive resource counts.
     *
     * @return array<string, mixed>
     */
    public function inspectBytes(string $bytes, string $errorKey = 'glb_file'): array
    {
        $totalLength = strlen($bytes);
        if ($totalLength < 20) {
            throw ValidationException::withMessages([
                $errorKey => ['Uploaded file is too small to be a valid binary GLB v2 model.'],
            ]);
        }

        $header = unpack('Vmagic/Vversion/Vlength/VchunkLength/VchunkType', substr($bytes, 0, 20));
        if (! is_array($header)) {
            throw ValidationException::withMessages([
                $errorKey => ['Unable to parse GLB binary header.'],
            ]);
        }

        if (($header['magic'] ?? 0) !== self::GLTF_MAGIC || ($header['version'] ?? 0) !== 2) {
            throw ValidationException::withMessages([
                $errorKey => ['Invalid GLB file: only glTF 2.0 binary (.glb) models are accepted.'],
            ]);
        }

        $declaredLength = (int) ($header['length'] ?? 0);
        if ($declaredLength < 20 || $declaredLength > $totalLength) {
            throw ValidationException::withMessages([
                $errorKey => ['Corrupted GLB header: declared file length does not match uploaded bytes.'],
            ]);
        }

        if (($header['chunkType'] ?? 0) !== self::JSON_CHUNK_TYPE) {
            throw ValidationException::withMessages([
                $errorKey => ['Invalid GLB layout: first chunk must be glTF JSON metadata.'],
            ]);
        }

        $jsonLength = (int) ($header['chunkLength'] ?? 0);
        if ($jsonLength <= 0 || (20 + $jsonLength) > $totalLength) {
            throw ValidationException::withMessages([
                $errorKey => ['Invalid GLB JSON chunk bounds.'],
            ]);
        }

        $jsonString = rtrim(substr($bytes, 20, $jsonLength), " \0");
        $gltf = json_decode($jsonString, true);
        if (! is_array($gltf)) {
            throw ValidationException::withMessages([
                $errorKey => ['GLB JSON metadata chunk is malformed and could not be decoded.'],
            ]);
        }

        $gltfVersion = (string) ($gltf['asset']['version'] ?? '');
        if (! str_starts_with($gltfVersion, '2')) {
            throw ValidationException::withMessages([
                $errorKey => ['GLB asset metadata must declare glTF version 2.x.'],
            ]);
        }

        // Security check: reject external buffer or image resource URIs inside GLB
        foreach (($gltf['buffers'] ?? []) as $buffer) {
            if (is_array($buffer) && isset($buffer['uri']) && is_string($buffer['uri'])) {
                if (! str_starts_with($buffer['uri'], 'data:')) {
                    throw ValidationException::withMessages([
                        $errorKey => ['GLB model must embed all buffers and cannot reference external buffer URIs.'],
                    ]);
                }
            }
        }

        foreach (($gltf['images'] ?? []) as $image) {
            if (is_array($image) && isset($image['uri']) && is_string($image['uri'])) {
                if (! str_starts_with($image['uri'], 'data:')) {
                    throw ValidationException::withMessages([
                        $errorKey => ['GLB model must embed all textures and cannot reference external image URIs.'],
                    ]);
                }
            }
        }

        $rawMaterials = is_array($gltf['materials'] ?? null) ? $gltf['materials'] : [];
        $rawMeshes = is_array($gltf['meshes'] ?? null) ? $gltf['meshes'] : [];
        $rawNodes = is_array($gltf['nodes'] ?? null) ? $gltf['nodes'] : [];

        $maxMeshes = (int) config('boatcraft.max_glb_meshes', 256);
        $maxMaterials = (int) config('boatcraft.max_glb_materials', 128);

        if (count($rawMeshes) === 0) {
            throw ValidationException::withMessages([
                $errorKey => ['GLB model contains zero 3D meshes.'],
            ]);
        }

        if (count($rawMeshes) > $maxMeshes || count($rawMaterials) > $maxMaterials) {
            throw ValidationException::withMessages([
                $errorKey => ["GLB exceeds resource limits (max {$maxMeshes} meshes and {$maxMaterials} materials)."],
            ]);
        }

        // Map mesh index -> referencing node names (in glTF, Three.js mesh.name often comes from node.name or mesh.name)
        $nodesByMeshIndex = [];
        foreach ($rawNodes as $nodeIdx => $node) {
            if (! is_array($node) || ! isset($node['mesh'])) {
                continue;
            }
            $meshIdx = (int) $node['mesh'];
            $nodeName = isset($node['name']) && trim((string) $node['name']) !== ''
                ? trim((string) $node['name'])
                : "Node_{$nodeIdx}";
            $nodesByMeshIndex[$meshIdx][] = $nodeName;
        }

        $materials = [];
        foreach ($rawMaterials as $matIdx => $mat) {
            if (! is_array($mat)) {
                continue;
            }
            $materials[] = [
                'index' => $matIdx,
                'name' => isset($mat['name']) && trim((string) $mat['name']) !== ''
                    ? trim((string) $mat['name'])
                    : "Material_{$matIdx}",
                'doubleSided' => (bool) ($mat['doubleSided'] ?? false),
            ];
        }

        $meshes = [];
        $anyUv0 = false;
        $anyUv1 = false;

        foreach ($rawMeshes as $meshIdx => $mesh) {
            if (! is_array($mesh)) {
                continue;
            }

            $primitives = is_array($mesh['primitives'] ?? null) ? $mesh['primitives'] : [];
            $meshMaterialNames = [];
            $hasUv0 = false;
            $hasUv1 = false;

            foreach ($primitives as $prim) {
                if (! is_array($prim)) {
                    continue;
                }
                $attrs = is_array($prim['attributes'] ?? null) ? $prim['attributes'] : [];
                if (isset($attrs['TEXCOORD_0'])) {
                    $hasUv0 = true;
                    $anyUv0 = true;
                }
                if (isset($attrs['TEXCOORD_1'])) {
                    $hasUv1 = true;
                    $anyUv1 = true;
                }
                if (isset($prim['material'])) {
                    $matIdx = (int) $prim['material'];
                    $matName = $materials[$matIdx]['name'] ?? "Material_{$matIdx}";
                    if (! in_array($matName, $meshMaterialNames, true)) {
                        $meshMaterialNames[] = $matName;
                    }
                }
            }

            $nodeNames = $nodesByMeshIndex[$meshIdx] ?? [];
            $meshName = isset($mesh['name']) && trim((string) $mesh['name']) !== ''
                ? trim((string) $mesh['name'])
                : ($nodeNames[0] ?? "Mesh_{$meshIdx}");

            $meshes[] = [
                'index' => $meshIdx,
                'name' => $nodeNames[0] ?? $meshName,
                'meshName' => $meshName,
                'nodeNames' => $nodeNames,
                'materials' => $meshMaterialNames,
                'primitiveCount' => count($primitives),
                'hasUv0' => $hasUv0,
                'hasUv1' => $hasUv1,
            ];
        }

        // Check if BIN chunk exists
        $hasBinaryBuffer = false;
        $binOffset = 20 + $jsonLength;
        if ($binOffset + 8 <= $totalLength) {
            $binHeader = unpack('Vlen/Vtype', substr($bytes, $binOffset, 8));
            if (is_array($binHeader) && ($binHeader['type'] ?? 0) === self::BIN_CHUNK_TYPE) {
                $hasBinaryBuffer = true;
            }
        }

        $uvChannels = [];
        if ($anyUv0) {
            $uvChannels[] = 'TEXCOORD_0';
        }
        if ($anyUv1) {
            $uvChannels[] = 'TEXCOORD_1';
        }

        return [
            'gltf_version' => $gltfVersion,
            'generator' => isset($gltf['asset']['generator']) ? (string) $gltf['asset']['generator'] : null,
            'file_size' => $totalLength,
            'mesh_count' => count($meshes),
            'material_count' => count($materials),
            'node_count' => count($rawNodes),
            'has_uv_map' => $anyUv0 || $anyUv1,
            'uv_channels' => $uvChannels,
            'has_binary_buffer' => $hasBinaryBuffer,
            'meshes' => $meshes,
            'materials' => $materials,
        ];
    }

    /**
     * Inspect an existing file on disk cleanly.
     *
     * @return array<string, mixed>|null
     */
    public function inspectPath(string $absolutePath): ?array
    {
        if (! is_file($absolutePath)) {
            return null;
        }

        $bytes = @file_get_contents($absolutePath);
        if ($bytes === false || $bytes === '') {
            return null;
        }

        return $this->inspectBytes($bytes);
    }
}
