import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatModelAssetRow, AdminBoatModelOption, PaginatedPayload } from '@/types/admin';
import { Head, Link, router } from '@inertiajs/react';
import { Box, CheckCircle2, Eye, Layers, Plus, RotateCcw, Search, Trash2, UploadCloud } from 'lucide-react';
import { ChangeEvent, FormEvent, useState } from 'react';

interface AdminThreeDModelsIndexProps {
    assets: PaginatedPayload<AdminBoatModelAssetRow>;
    boatModels: AdminBoatModelOption[];
    maxGlbSizeKb: number;
    filters: {
        search: string;
        boat_model_id: string;
        status: string;
    };
}

function formatBytes(bytes: number | null): string {
    if (!bytes || bytes <= 0) return '—';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function AdminThreeDModelsIndex({ assets, boatModels, maxGlbSizeKb, filters }: AdminThreeDModelsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [boatModelId, setBoatModelId] = useState(filters.boat_model_id);
    const [status, setStatus] = useState(filters.status);
    const [uploadOpen, setUploadOpen] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState<number>(0);
    const [errors, setErrors] = useState<Record<string, string>>({});
    const [deletingAsset, setDeletingAsset] = useState<AdminBoatModelAssetRow | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);

    const [form, setForm] = useState<{
        boat_model_id: string;
        asset_version: string;
        glb_file: File | null;
        notes: string;
        rotation_x: string;
        rotation_y: string;
        rotation_z: string;
        scale: string;
        activate_immediately: boolean;
    }>({
        boat_model_id: boatModels[0] ? String(boatModels[0].id) : '',
        asset_version: '',
        glb_file: null,
        notes: '',
        rotation_x: '0',
        rotation_y: '0',
        rotation_z: '0',
        scale: '1',
        activate_immediately: true,
    });

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            boat_model_id: boatModelId,
            status,
            ...overrides,
        };

        router.get(
            '/admin/3d-models',
            {
                search: merged.search || undefined,
                boat_model_id: merged.boat_model_id || undefined,
                status: merged.status || undefined,
            },
            { preserveState: true },
        );
    };

    const handleUploadSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!form.glb_file) {
            setErrors({ glb_file: 'Select a valid .glb binary model file to upload.' });
            return;
        }

        const payload = new FormData();
        payload.append('boat_model_id', form.boat_model_id);
        payload.append('asset_version', form.asset_version);
        payload.append('glb_file', form.glb_file);
        payload.append('notes', form.notes);
        payload.append('rotation_x', form.rotation_x || '0');
        payload.append('rotation_y', form.rotation_y || '0');
        payload.append('rotation_z', form.rotation_z || '0');
        payload.append('scale', form.scale || '1');
        payload.append('activate_immediately', form.activate_immediately ? '1' : '0');

        router.post('/admin/3d-models', payload, {
            preserveScroll: true,
            onStart: () => {
                setUploading(true);
                setUploadProgress(0);
                setErrors({});
            },
            onProgress: (progress) => {
                setUploadProgress(progress?.percentage ?? 0);
            },
            onError: (errs) => setErrors(errs),
            onSuccess: () => setUploadOpen(false),
            onFinish: () => setUploading(false),
        });
    };

    const handleActivate = (asset: AdminBoatModelAssetRow) => {
        router.patch(`/admin/3d-models/${asset.id}/activate`, {}, { preserveScroll: true });
    };

    const handleConfirmDelete = () => {
        if (!deletingAsset) return;
        setDeleteError(null);
        router.delete(`/admin/3d-models/${deletingAsset.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeletingAsset(null),
            onError: (errs) => setDeleteError(errs.asset ?? 'Unable to delete this 3D asset version.'),
        });
    };

    return (
        <AdminLayout
            title="3D Models"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: '3D Models', href: '/admin/3d-models' },
            ]}
        >
            <Head title="3D Models Management — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title="3D Model Versions"
                    description="Upload binary GLB v2 boat hulls, verify server-inspected meshes and UV channels, configure scale & orientation, and manage active versions."
                    actions={
                        <Button
                            type="button"
                            onClick={() => {
                                setErrors({});
                                setUploadProgress(0);
                                setForm({
                                    boat_model_id: boatModels[0] ? String(boatModels[0].id) : '',
                                    asset_version: '',
                                    glb_file: null,
                                    notes: '',
                                    rotation_x: '0',
                                    rotation_y: '0',
                                    rotation_z: '0',
                                    scale: '1',
                                    activate_immediately: true,
                                });
                                setUploadOpen(true);
                            }}
                            className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                        >
                            <Plus className="mr-1.5 h-4 w-4" />
                            Upload GLB Version
                        </Button>
                    }
                />

                {/* Filters */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        runQuery();
                    }}
                    className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
                >
                    <div className="space-y-1 sm:col-span-5">
                        <Label htmlFor="glb-search" className="text-xs text-slate-600 dark:text-slate-300">
                            Search Version or Boat
                        </Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="glb-search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Version (e.g. 1.0.0), boat name, or notes..."
                                className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                            />
                        </div>
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                        <Label htmlFor="glb-boat" className="text-xs text-slate-600 dark:text-slate-300">
                            Boat Model
                        </Label>
                        <select
                            id="glb-boat"
                            value={boatModelId}
                            onChange={(e) => {
                                setBoatModelId(e.target.value);
                                runQuery({ boat_model_id: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Boat Models</option>
                            {boatModels.map((b) => (
                                <option key={b.id} value={String(b.id)}>
                                    {b.name} ({b.modelNumber})
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="glb-status" className="text-xs text-slate-600 dark:text-slate-300">
                            Version Status
                        </Label>
                        <select
                            id="glb-status"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                runQuery({ status: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Versions</option>
                            <option value="active">Active Only</option>
                            <option value="archived">Previous Versions</option>
                        </select>
                    </div>

                    <div className="flex items-end gap-2 sm:col-span-2">
                        <Button type="submit" size="sm" className="w-full bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            Filter
                        </Button>
                        {(search || boatModelId || status) && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setSearch('');
                                    setBoatModelId('');
                                    setStatus('');
                                    router.get('/admin/3d-models');
                                }}
                                title="Clear Filters"
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                        )}
                    </div>
                </form>

                {/* Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {assets.data.length === 0 ? (
                        <EmptyState
                            icon={Box}
                            title="No 3D Model Assets Found"
                            description="Upload a GLB v2 boat model to inspect meshes, materials, and UVs or switch active versions."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Boat Model</th>
                                        <th className="px-4 py-3">Version</th>
                                        <th className="px-4 py-3">GLB Inspection</th>
                                        <th className="px-4 py-3">Size / Uploader</th>
                                        <th className="px-4 py-3">Usage</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {assets.data.map((asset) => (
                                        <tr key={asset.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <p className="font-semibold text-slate-900 dark:text-white">{asset.boatModelName}</p>
                                                <p className="font-mono text-[11px] text-[#126B9A] dark:text-sky-400">{asset.boatModelNumber}</p>
                                            </td>
                                            <td className="px-4 py-3">
                                                <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200">
                                                    v{asset.assetVersion}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                {asset.meshCount > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        <span className="rounded bg-sky-50 px-1.5 py-0.5 text-[11px] font-medium text-sky-700 dark:bg-sky-950 dark:text-sky-300">
                                                            {asset.meshCount} meshes
                                                        </span>
                                                        <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                            {asset.materialCount} mats
                                                        </span>
                                                        <span
                                                            className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                                                asset.hasUvMap
                                                                    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                                    : 'bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300'
                                                            }`}
                                                        >
                                                            {asset.hasUvMap ? 'UV Ready' : 'No UV'}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-slate-400">Open inspector to scan</span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                <p className="font-medium tabular-nums">{formatBytes(asset.fileSize)}</p>
                                                <p className="text-[11px] text-slate-500 dark:text-slate-400">{asset.uploaderName}</p>
                                            </td>
                                            <td className="px-4 py-3 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                                                {asset.customizationRequestsCount} req · {asset.customizationDraftsCount} drafts
                                            </td>
                                            <td className="px-4 py-3">
                                                <span
                                                    className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                                        asset.isActive
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                    }`}
                                                >
                                                    {asset.isActive ? 'Active Version' : 'Historical'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Link
                                                        href={`/admin/3d-models/${asset.id}`}
                                                        className="inline-flex h-8 items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                        Inspect 3D
                                                    </Link>
                                                    {!asset.isActive && (
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => handleActivate(asset)}
                                                            title="Set as Active Version"
                                                            className="h-8 px-2 text-emerald-600 dark:text-emerald-400"
                                                        >
                                                            <CheckCircle2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    )}
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setDeleteError(null);
                                                            setDeletingAsset(asset);
                                                        }}
                                                        title="Delete Unreferenced Asset"
                                                        className="h-8 px-2 text-rose-600 hover:bg-rose-50 dark:text-rose-400"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}

                    <AdminPagination
                        currentPage={assets.current_page}
                        lastPage={assets.last_page}
                        total={assets.total}
                        from={assets.from}
                        to={assets.to}
                        links={assets.links}
                    />
                </div>
            </div>

            {/* Upload New GLB Asset Drawer */}
            <RightDrawer
                open={uploadOpen}
                onClose={() => setUploadOpen(false)}
                title="Upload New 3D GLB Version"
                subtitle="Uploads create a new versioned asset record and run server-side glTF 2.0 binary & mesh inspection."
            >
                <form onSubmit={handleUploadSubmit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="glb-up-boat">Target Boat Model *</Label>
                        <select
                            id="glb-up-boat"
                            value={form.boat_model_id}
                            onChange={(e) => setForm((p) => ({ ...p, boat_model_id: e.target.value }))}
                            required
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">Select boat model...</option>
                            {boatModels.map((b) => (
                                <option key={b.id} value={String(b.id)}>
                                    {b.name} ({b.modelNumber})
                                </option>
                            ))}
                        </select>
                        <InputError message={errors.boat_model_id} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="glb-up-ver">Asset Version Identifier *</Label>
                        <Input
                            id="glb-up-ver"
                            value={form.asset_version}
                            onChange={(e) => setForm((p) => ({ ...p, asset_version: e.target.value }))}
                            placeholder="e.g. 1.1.0-hull-uv"
                            required
                        />
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            Letters, numbers, dots, hyphens, and underscores only. Never overwrites previous versions.
                        </p>
                        <InputError message={errors.asset_version} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="glb-up-file">Binary GLB File (.glb, max {Math.round(maxGlbSizeKb / 1024)} MB) *</Label>
                        <label
                            htmlFor="glb-up-file"
                            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/70 px-4 py-6 text-center transition hover:border-[#0891B2] dark:border-slate-700 dark:bg-slate-950/60"
                        >
                            <UploadCloud className="h-6 w-6 text-[#0891B2]" />
                            <span className="mt-2 text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {form.glb_file ? form.glb_file.name : 'Choose .glb binary 3D model file'}
                            </span>
                            {form.glb_file && <span className="mt-0.5 text-[11px] text-slate-500">{formatBytes(form.glb_file.size)}</span>}
                        </label>
                        <input
                            id="glb-up-file"
                            type="file"
                            accept=".glb,model/gltf-binary"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, glb_file: e.target.files?.[0] ?? null }))}
                            className="sr-only"
                        />
                        <InputError message={errors.glb_file} />
                    </div>

                    {uploading && (
                        <div className="space-y-1">
                            <div className="flex justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
                                <span>Uploading & inspecting GLB...</span>
                                <span>{uploadProgress}%</span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                                <div
                                    className="h-full bg-[#0891B2] transition-all duration-200"
                                    style={{ width: `${Math.max(8, uploadProgress)}%` }}
                                />
                            </div>
                        </div>
                    )}

                    <div className="grid grid-cols-4 gap-2">
                        <div className="space-y-1">
                            <Label htmlFor="glb-rx" className="text-xs">
                                Rot X°
                            </Label>
                            <Input
                                id="glb-rx"
                                type="number"
                                step="1"
                                value={form.rotation_x}
                                onChange={(e) => setForm((p) => ({ ...p, rotation_x: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="glb-ry" className="text-xs">
                                Rot Y°
                            </Label>
                            <Input
                                id="glb-ry"
                                type="number"
                                step="1"
                                value={form.rotation_y}
                                onChange={(e) => setForm((p) => ({ ...p, rotation_y: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="glb-rz" className="text-xs">
                                Rot Z°
                            </Label>
                            <Input
                                id="glb-rz"
                                type="number"
                                step="1"
                                value={form.rotation_z}
                                onChange={(e) => setForm((p) => ({ ...p, rotation_z: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="glb-scale" className="text-xs">
                                Scale
                            </Label>
                            <Input
                                id="glb-scale"
                                type="number"
                                step="0.05"
                                min="0.05"
                                max="100"
                                value={form.scale}
                                onChange={(e) => setForm((p) => ({ ...p, scale: e.target.value }))}
                            />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="glb-notes">Version Notes</Label>
                        <textarea
                            id="glb-notes"
                            rows={2}
                            value={form.notes}
                            onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                            placeholder="Changelog, UV unwrapping updates, or part naming adjustments..."
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                    </div>

                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                        <input
                            type="checkbox"
                            checked={form.activate_immediately}
                            onChange={(e) => setForm((p) => ({ ...p, activate_immediately: e.target.checked }))}
                        />
                        <Layers className="h-3.5 w-3.5 text-[#0891B2]" />
                        Activate immediately for new customer sessions
                    </label>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setUploadOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={uploading} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {uploading ? 'Uploading...' : 'Upload & Inspect GLB'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deletingAsset !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingAsset(null);
                        setDeleteError(null);
                    }
                }}
                title={`Delete Asset v${deletingAsset?.assetVersion ?? ''}?`}
                description={
                    deleteError
                        ? deleteError
                        : 'Only unreferenced historical assets can be deleted. Assets referenced by customer drafts or requests are strictly preserved.'
                }
                confirmLabel="Delete Asset Version"
                variant="danger"
                onConfirm={handleConfirmDelete}
            />
        </AdminLayout>
    );
}
