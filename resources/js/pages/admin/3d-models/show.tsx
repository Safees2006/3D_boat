import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { PageHeader } from '@/components/admin/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatModelAssetDetail } from '@/types/admin';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Box, CheckCircle2, Layers, Loader2, Save, Trash2 } from 'lucide-react';
import { FormEvent, lazy, Suspense, useState } from 'react';

const LazyAdminGlbViewer = lazy(() => import('@/components/admin/AdminGlbViewer').then((mod) => ({ default: mod.AdminGlbViewer })));

interface AssetVersionSummary {
    id: number;
    assetVersion: string;
    isActive: boolean;
    createdAt: string | null;
}

interface AdminThreeDModelShowProps {
    asset: AdminBoatModelAssetDetail;
    versions: AssetVersionSummary[];
}

export default function AdminThreeDModelShow({ asset, versions }: AdminThreeDModelShowProps) {
    const [rotX, setRotX] = useState(asset.orientation.rotationX ?? 0);
    const [rotY, setRotY] = useState(asset.orientation.rotationY ?? 0);
    const [rotZ, setRotZ] = useState(asset.orientation.rotationZ ?? 0);
    const [scale, setScale] = useState(asset.scale ?? 1);
    const [notes, setNotes] = useState(asset.notes ?? '');
    const [saving, setSaving] = useState(false);
    const [selectedMesh, setSelectedMesh] = useState<string | null>(null);
    const [deleteOpen, setDeleteOpen] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const inspection = asset.inspectionMetadata;

    const handleSaveSettings = (e: FormEvent) => {
        e.preventDefault();
        router.patch(
            `/admin/3d-models/${asset.id}`,
            {
                rotation_x: rotX,
                rotation_y: rotY,
                rotation_z: rotZ,
                scale,
                notes,
            },
            {
                preserveScroll: true,
                onStart: () => setSaving(true),
                onFinish: () => setSaving(false),
            },
        );
    };

    const handleDelete = () => {
        setDeleteError(null);
        router.delete(`/admin/3d-models/${asset.id}`, {
            onError: (errs) => setDeleteError(errs.asset ?? 'Unable to delete referenced asset version.'),
        });
    };

    return (
        <AdminLayout
            title={`3D Inspector — v${asset.assetVersion}`}
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: '3D Models', href: '/admin/3d-models' },
                { title: `v${asset.assetVersion}`, href: `/admin/3d-models/${asset.id}` },
            ]}
        >
            <Head title={`3D Model v${asset.assetVersion} — BoatCraft Admin`} />

            <div className="space-y-6">
                <PageHeader
                    title={`${asset.boatModel?.name ?? 'Boat Model'} — Asset v${asset.assetVersion}`}
                    description={`Uploaded by ${asset.uploaderName} · ${inspection?.mesh_count ?? 0} verified meshes · ${inspection?.material_count ?? 0} materials`}
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link
                                href="/admin/3d-models"
                                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                All 3D Assets
                            </Link>
                            {!asset.isActive && (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={() => router.patch(`/admin/3d-models/${asset.id}/activate`, {}, { preserveScroll: true })}
                                    className="bg-emerald-600 text-white hover:bg-emerald-700"
                                >
                                    <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                                    Activate This Version
                                </Button>
                            )}
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setDeleteError(null);
                                    setDeleteOpen(true);
                                }}
                                className="text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                            >
                                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                                Delete
                            </Button>
                        </div>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Interactive R3F 3D Preview */}
                    <div className="space-y-5 lg:col-span-7">
                        {asset.glbUrl ? (
                            <Suspense
                                fallback={
                                    <div className="flex h-[450px] items-center justify-center rounded-xl border border-slate-200 bg-slate-900 text-white">
                                        <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                                    </div>
                                }
                            >
                                <LazyAdminGlbViewer
                                    modelUrl={asset.glbUrl}
                                    modelName={`${asset.boatModel?.name ?? 'Hull'} v${asset.assetVersion}`}
                                    orientation={{ rotationX: rotX, rotationY: rotY, rotationZ: rotZ }}
                                    scale={scale}
                                    highlightedMeshes={selectedMesh ? [selectedMesh] : []}
                                    onSelectMesh={(meshName) => setSelectedMesh(meshName === selectedMesh ? null : meshName)}
                                />
                            </Suspense>
                        ) : (
                            <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-rose-300 bg-rose-50 text-xs text-rose-700 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-300">
                                GLB file URL is missing or unavailable.
                            </div>
                        )}

                        {/* Server-Verified Meshes, Materials & UV Mapping Table */}
                        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-3 flex items-center justify-between gap-2">
                                <div>
                                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                        Server-Inspected Meshes & UV Mapping ({inspection?.mesh_count ?? 0})
                                    </h3>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                        Click any mesh row to highlight it on the 3D boat viewer above.
                                    </p>
                                </div>
                                <span
                                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                        inspection?.has_uv_map
                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                            : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                    }`}
                                >
                                    {inspection?.has_uv_map ? `UVs: ${(inspection.uv_channels ?? ['TEXCOORD_0']).join(', ')}` : 'No UV Channels'}
                                </span>
                            </div>

                            {!inspection || inspection.meshes.length === 0 ? (
                                <p className="text-xs text-slate-500 dark:text-slate-400">No mesh metadata detected for this GLB asset.</p>
                            ) : (
                                <div className="max-h-72 overflow-auto rounded-lg border border-slate-200 dark:border-slate-800">
                                    <table className="w-full text-left text-xs">
                                        <thead className="sticky top-0 bg-slate-50 font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                                            <tr>
                                                <th className="px-3 py-2">Mesh Identifier</th>
                                                <th className="px-3 py-2">Materials</th>
                                                <th className="px-3 py-2">UV0 / UV1</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {inspection.meshes.map((mesh) => {
                                                const active = selectedMesh === mesh.name || selectedMesh === mesh.meshName;
                                                return (
                                                    <tr
                                                        key={mesh.index}
                                                        onClick={() => setSelectedMesh(active ? null : mesh.name)}
                                                        className={`cursor-pointer transition ${
                                                            active
                                                                ? 'bg-[#0891B2]/15 text-[#092D40] dark:bg-sky-950 dark:text-sky-200'
                                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                                                        }`}
                                                    >
                                                        <td className="px-3 py-2 font-mono font-semibold">{mesh.name}</td>
                                                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                                            {mesh.materials.length > 0 ? mesh.materials.join(', ') : 'Default'}
                                                        </td>
                                                        <td className="px-3 py-2">
                                                            <div className="flex gap-1">
                                                                {mesh.hasUv0 && (
                                                                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                                                        TEXCOORD_0
                                                                    </span>
                                                                )}
                                                                {mesh.hasUv1 && (
                                                                    <span className="rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                                                                        TEXCOORD_1
                                                                    </span>
                                                                )}
                                                                {!mesh.hasUv0 && !mesh.hasUv1 && <span className="text-slate-400">None</span>}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Right Column: Orientation/Scale + Version History */}
                    <div className="space-y-5 lg:col-span-5">
                        <form
                            onSubmit={handleSaveSettings}
                            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                        >
                            <div className="flex items-center gap-2">
                                <Box className="h-4 w-4 text-[#0891B2]" />
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Orientation, Scale & Notes</h3>
                            </div>

                            <div className="grid grid-cols-3 gap-2.5">
                                <div className="space-y-1">
                                    <Label htmlFor="edit-rx" className="text-xs">
                                        Rotation X°
                                    </Label>
                                    <Input id="edit-rx" type="number" step="1" value={rotX} onChange={(e) => setRotX(Number(e.target.value) || 0)} />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="edit-ry" className="text-xs">
                                        Rotation Y°
                                    </Label>
                                    <Input id="edit-ry" type="number" step="1" value={rotY} onChange={(e) => setRotY(Number(e.target.value) || 0)} />
                                </div>
                                <div className="space-y-1">
                                    <Label htmlFor="edit-rz" className="text-xs">
                                        Rotation Z°
                                    </Label>
                                    <Input id="edit-rz" type="number" step="1" value={rotZ} onChange={(e) => setRotZ(Number(e.target.value) || 0)} />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="edit-scale" className="text-xs">
                                    Scale Multiplier
                                </Label>
                                <Input
                                    id="edit-scale"
                                    type="number"
                                    step="0.05"
                                    min="0.05"
                                    max="100"
                                    value={scale}
                                    onChange={(e) => setScale(Number(e.target.value) || 1)}
                                />
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="edit-notes" className="text-xs">
                                    Version Notes
                                </Label>
                                <textarea
                                    id="edit-notes"
                                    rows={3}
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                />
                            </div>

                            <Button type="submit" disabled={saving} className="w-full bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                                <Save className="mr-1.5 h-3.5 w-3.5" />
                                {saving ? 'Saving...' : 'Save Orientation & Notes'}
                            </Button>
                        </form>

                        {/* Version History */}
                        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            <div className="mb-3 flex items-center gap-2">
                                <Layers className="h-4 w-4 text-[#0891B2]" />
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Version History ({versions.length})</h3>
                            </div>

                            <ul className="space-y-2">
                                {versions.map((ver) => (
                                    <li
                                        key={ver.id}
                                        className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                                            ver.id === asset.id
                                                ? 'border-[#0891B2] bg-[#0891B2]/5 dark:bg-sky-950/40'
                                                : 'border-slate-200 dark:border-slate-800'
                                        }`}
                                    >
                                        <div>
                                            <Link
                                                href={`/admin/3d-models/${ver.id}`}
                                                className="font-mono font-bold text-slate-900 hover:text-[#126B9A] dark:text-white dark:hover:text-sky-300"
                                            >
                                                v{ver.assetVersion}
                                            </Link>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                {ver.createdAt ? new Date(ver.createdAt).toLocaleDateString() : ''}
                                            </p>
                                        </div>
                                        <span
                                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                ver.isActive
                                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                    : 'bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                                            }`}
                                        >
                                            {ver.isActive ? 'Active' : 'Historical'}
                                        </span>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    </div>
                </div>
            </div>

            <ConfirmActionDialog
                open={deleteOpen}
                onOpenChange={setDeleteOpen}
                title={`Delete 3D Asset v${asset.assetVersion}?`}
                description={
                    deleteError ? deleteError : 'Historical versions referenced by customer drafts or customization requests cannot be deleted.'
                }
                confirmLabel="Delete Asset Version"
                variant="danger"
                onConfirm={handleDelete}
            />
        </AdminLayout>
    );
}
