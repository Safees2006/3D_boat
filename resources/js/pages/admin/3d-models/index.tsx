import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { FileInput } from '@astryxdesign/core/FileInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatModelAssetRow, AdminBoatModelOption, PaginatedPayload } from '@/types/admin';
import { Head, router } from '@inertiajs/react';
import { Box, CheckCircle2, Eye, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';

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
                            label="Upload GLB Version"
                            variant="primary"
                            icon={<Plus className="h-4 w-4" />}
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
                        />
                    }
                />

                {/* Filters */}
                <Card padding={4} elevation="low">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            runQuery();
                        }}
                        className="grid gap-3 sm:grid-cols-12"
                    >
                        <div className="sm:col-span-5">
                            <TextInput
                                label="Search Version or Boat"
                                startIcon={<Search className="h-4 w-4" />}
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="Version (e.g. 1.0.0), boat name, or notes..."
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-3">
                            <Selector
                                label="Boat Model"
                                hasSearch
                                value={boatModelId || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setBoatModelId(next);
                                    runQuery({ boat_model_id: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Boat Models' },
                                    ...boatModels.map((b) => ({ value: String(b.id), label: `${b.name} (${b.modelNumber})` })),
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <Selector
                                label="Version Status"
                                value={status || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setStatus(next);
                                    runQuery({ status: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Versions' },
                                    { value: 'active', label: 'Active Only' },
                                    { value: 'archived', label: 'Previous Versions' },
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="flex items-end gap-2 sm:col-span-2">
                            <Button label="Filter" type="submit" size="sm" variant="primary" width="100%" />
                            {(search || boatModelId || status) && (
                                <Button
                                    label="Clear Filters"
                                    tooltip="Clear Filters"
                                    size="sm"
                                    variant="secondary"
                                    isIconOnly
                                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                                    onClick={() => {
                                        setSearch('');
                                        setBoatModelId('');
                                        setStatus('');
                                        router.get('/admin/3d-models');
                                    }}
                                />
                            )}
                        </div>
                    </form>
                </Card>

                {/* Table */}
                <Card padding={0} elevation="low">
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
                                                <Badge
                                                    variant={asset.isActive ? 'success' : 'neutral'}
                                                    icon={
                                                        <StatusDot
                                                            variant={asset.isActive ? 'success' : 'neutral'}
                                                            label={asset.isActive ? 'Active Version' : 'Historical'}
                                                        />
                                                    }
                                                    label={asset.isActive ? 'Active Version' : 'Historical'}
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    <Button
                                                        label="Inspect 3D"
                                                        size="sm"
                                                        variant="secondary"
                                                        icon={<Eye className="h-3.5 w-3.5" />}
                                                        onClick={() => router.visit(`/admin/3d-models/${asset.id}`)}
                                                    />
                                                    {!asset.isActive && (
                                                        <Button
                                                            label="Set as Active Version"
                                                            tooltip="Set as Active Version"
                                                            size="sm"
                                                            variant="secondary"
                                                            isIconOnly
                                                            icon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                                            onClick={() => handleActivate(asset)}
                                                        />
                                                    )}
                                                    <Button
                                                        label="Delete Unreferenced Asset"
                                                        tooltip="Delete Unreferenced Asset"
                                                        size="sm"
                                                        variant="destructive"
                                                        isIconOnly
                                                        icon={<Trash2 className="h-3.5 w-3.5" />}
                                                        onClick={() => {
                                                            setDeleteError(null);
                                                            setDeletingAsset(asset);
                                                        }}
                                                    />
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
                </Card>
            </div>

            {/* Upload New GLB Asset Drawer */}
            <RightDrawer
                open={uploadOpen}
                onClose={() => setUploadOpen(false)}
                title="Upload New 3D GLB Version"
                subtitle="Uploads create a new versioned asset record and run server-side glTF 2.0 binary & mesh inspection."
                isDirty={
                    uploadOpen &&
                    (form.boat_model_id !== (boatModels[0] ? String(boatModels[0].id) : '') ||
                        form.asset_version !== '' ||
                        form.glb_file !== null ||
                        form.notes !== '' ||
                        form.rotation_x !== '0' ||
                        form.rotation_y !== '0' ||
                        form.rotation_z !== '0' ||
                        form.scale !== '1' ||
                        !form.activate_immediately)
                }
                isSubmitting={uploading}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Uploading...' : 'Upload & Inspect GLB'}
                            type="submit"
                            form="upload-glb-asset-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="upload-glb-asset-form" onSubmit={handleUploadSubmit} className="space-y-4">
                    <Selector
                        label="Target Boat Model"
                        isRequired
                        hasSearch
                        value={form.boat_model_id}
                        onChange={(val) => setForm((p) => ({ ...p, boat_model_id: val ?? '' }))}
                        placeholder="Select boat model..."
                        options={boatModels.map((b) => ({
                            value: String(b.id),
                            label: `${b.name} (${b.modelNumber})`,
                        }))}
                        status={errors.boat_model_id ? { type: 'error', message: errors.boat_model_id } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Asset Version Identifier"
                        isRequired
                        value={form.asset_version}
                        onChange={(value) => setForm((p) => ({ ...p, asset_version: value }))}
                        placeholder="e.g. 1.1.0-hull-uv"
                        description="Letters, numbers, dots, hyphens, and underscores only. Never overwrites previous versions."
                        status={errors.asset_version ? { type: 'error', message: errors.asset_version } : undefined}
                        width="100%"
                    />

                    <FileInput
                        label={`Binary GLB File (.glb, max ${Math.round(maxGlbSizeKb / 1024)} MB)`}
                        isRequired
                        mode="dropzone"
                        accept=".glb,model/gltf-binary"
                        value={form.glb_file}
                        onChange={(file) => setForm((p) => ({ ...p, glb_file: Array.isArray(file) ? (file[0] ?? null) : file }))}
                        status={errors.glb_file ? { type: 'error', message: errors.glb_file } : undefined}
                        width="100%"
                    />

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
                        <NumberInput
                            label="Rot X°"
                            size="sm"
                            step={1}
                            isIntegerOnly
                            value={Number(form.rotation_x) || 0}
                            onChange={(val) => setForm((p) => ({ ...p, rotation_x: String(val) }))}
                            width="100%"
                        />
                        <NumberInput
                            label="Rot Y°"
                            size="sm"
                            step={1}
                            isIntegerOnly
                            value={Number(form.rotation_y) || 0}
                            onChange={(val) => setForm((p) => ({ ...p, rotation_y: String(val) }))}
                            width="100%"
                        />
                        <NumberInput
                            label="Rot Z°"
                            size="sm"
                            step={1}
                            isIntegerOnly
                            value={Number(form.rotation_z) || 0}
                            onChange={(val) => setForm((p) => ({ ...p, rotation_z: String(val) }))}
                            width="100%"
                        />
                        <NumberInput
                            label="Scale"
                            size="sm"
                            step={0.05}
                            min={0.05}
                            max={100}
                            value={Number(form.scale) || 1}
                            onChange={(val) => setForm((p) => ({ ...p, scale: String(val || 1) }))}
                            width="100%"
                        />
                    </div>

                    <TextArea
                        label="Version Notes"
                        rows={2}
                        value={form.notes}
                        onChange={(value) => setForm((p) => ({ ...p, notes: value }))}
                        placeholder="Changelog, UV unwrapping updates, or part naming adjustments..."
                        width="100%"
                    />

                    <CheckboxInput
                        label="Activate immediately for new customer sessions"
                        value={form.activate_immediately}
                        onChange={(checked) => setForm((p) => ({ ...p, activate_immediately: checked }))}
                        size="sm"
                    />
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
