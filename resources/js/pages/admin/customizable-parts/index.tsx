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
import { AdminBoatPartAssetOption, AdminBoatPartRow, AdminBoatPartSelectedAsset, PaginatedPayload } from '@/types/admin';
import { Head, router } from '@inertiajs/react';
import { Layers, Loader2, Paintbrush, Pencil, Plus, Power, Sparkles, Trash2 } from 'lucide-react';
import { FormEvent, lazy, Suspense, useMemo, useState } from 'react';

const LazyAdminGlbViewer = lazy(() => import('@/components/admin/AdminGlbViewer').then((mod) => ({ default: mod.AdminGlbViewer })));

interface AdminBoatPartsIndexProps {
    parts: PaginatedPayload<AdminBoatPartRow>;
    assetOptions: AdminBoatPartAssetOption[];
    selectedAsset: AdminBoatPartSelectedAsset | null;
    filters: {
        boat_model_asset_id: string;
        search: string;
        status: string;
    };
}

export default function AdminBoatPartsIndex({ parts, assetOptions, selectedAsset, filters }: AdminBoatPartsIndexProps) {
    const [selectedPartId, setSelectedPartId] = useState<number | null>(null);
    const [testColors, setTestColors] = useState<Record<string, string>>({});
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingPart, setEditingPart] = useState<AdminBoatPartRow | null>(null);
    const [deletingPart, setDeletingPart] = useState<AdminBoatPartRow | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [form, setForm] = useState<{
        part_key: string;
        display_name: string;
        mesh_names: string[];
        material_names: string[];
        default_color: string;
        allow_custom_hex: boolean;
        is_customizable: boolean;
        sort_order: number;
        is_active: boolean;
    }>({
        part_key: '',
        display_name: '',
        mesh_names: [],
        material_names: [],
        default_color: '#2563EB',
        allow_custom_hex: true,
        is_customizable: true,
        sort_order: 1,
        is_active: true,
    });

    const selectedPart = useMemo(() => parts.data.find((p) => p.id === selectedPartId) ?? null, [parts.data, selectedPartId]);

    const highlightedMeshes = useMemo(() => {
        if (drawerOpen) return form.mesh_names;
        return selectedPart?.meshNames ?? [];
    }, [drawerOpen, form.mesh_names, selectedPart]);

    // Map part defaults + live test color overrides per mesh name cleanly
    const meshColorOverrides = useMemo(() => {
        const map: Record<string, string> = {};
        parts.data.forEach((part) => {
            if (!part.isActive) return;
            const hex = testColors[part.partKey] ?? part.defaultColor;
            part.meshNames.forEach((mesh) => {
                map[mesh] = hex;
            });
        });

        if (drawerOpen) {
            form.mesh_names.forEach((mesh) => {
                map[mesh] = form.default_color;
            });
        }

        return map;
    }, [parts.data, testColors, drawerOpen, form.mesh_names, form.default_color]);

    const switchAsset = (assetId: string) => {
        setSelectedPartId(null);
        setTestColors({});
        router.get('/admin/customizable-parts', { boat_model_asset_id: assetId || undefined });
    };

    const toggleMeshSelection = (meshName: string) => {
        setForm((prev) => {
            const exists = prev.mesh_names.includes(meshName);
            const nextMeshes = exists ? prev.mesh_names.filter((m) => m !== meshName) : [...prev.mesh_names, meshName];

            const matchedMaterials = new Set<string>();
            selectedAsset?.detectedMeshes.forEach((m) => {
                if (nextMeshes.includes(m.name) || nextMeshes.includes(m.meshName)) {
                    m.materials.forEach((mat) => matchedMaterials.add(mat));
                }
            });

            return {
                ...prev,
                mesh_names: nextMeshes,
                material_names: Array.from(matchedMaterials),
            };
        });
    };

    const openCreateDrawer = () => {
        setErrors({});
        setEditingPart(null);
        setForm({
            part_key: '',
            display_name: '',
            mesh_names: [],
            material_names: [],
            default_color: '#2563EB',
            allow_custom_hex: true,
            is_customizable: true,
            sort_order: parts.data.length + 1,
            is_active: true,
        });
        setDrawerOpen(true);
    };

    const openEditDrawer = (part: AdminBoatPartRow) => {
        setErrors({});
        setEditingPart(part);
        setForm({
            part_key: part.partKey,
            display_name: part.displayName,
            mesh_names: [...part.meshNames],
            material_names: [...part.materialNames],
            default_color: part.defaultColor,
            allow_custom_hex: part.allowCustomHex,
            is_customizable: part.isCustomizable,
            sort_order: part.sortOrder,
            is_active: part.isActive,
        });
        setDrawerOpen(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!selectedAsset) return;

        const payload = {
            boat_model_asset_id: selectedAsset.id,
            part_key: form.part_key,
            display_name: form.display_name,
            mesh_names: form.mesh_names,
            material_names: form.material_names,
            default_color: form.default_color,
            allow_custom_hex: form.allow_custom_hex,
            is_customizable: form.is_customizable,
            sort_order: form.sort_order,
            is_active: form.is_active,
        };

        if (editingPart) {
            router.patch(`/admin/customizable-parts/${editingPart.id}`, payload, {
                preserveScroll: true,
                onStart: () => {
                    setSubmitting(true);
                    setErrors({});
                },
                onError: (errs) => setErrors(errs),
                onSuccess: () => setDrawerOpen(false),
                onFinish: () => setSubmitting(false),
            });
            return;
        }

        router.post('/admin/customizable-parts', payload, {
            preserveScroll: true,
            onStart: () => {
                setSubmitting(true);
                setErrors({});
            },
            onError: (errs) => setErrors(errs),
            onSuccess: () => setDrawerOpen(false),
            onFinish: () => setSubmitting(false),
        });
    };

    const handleAutoDetect = () => {
        if (!selectedAsset) return;
        router.post('/admin/customizable-parts/seed-defaults', { boat_model_asset_id: selectedAsset.id }, { preserveScroll: true });
    };

    return (
        <AdminLayout
            title="Customizable Parts"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: 'Customizable Parts', href: '/admin/customizable-parts' },
            ]}
        >
            <Head title="Customizable Parts — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title="Customizable Boat Parts"
                    description="Map logical customization groups (such as Hull_Main, Hull_Bottom, Gunwale) to actual GLB meshes, highlight parts in 3D, and test colours before saving."
                    actions={
                        selectedAsset && (
                            <div className="flex flex-wrap items-center gap-2">
                                <Button type="button" variant="outline" size="sm" onClick={handleAutoDetect}>
                                    <Sparkles className="mr-1.5 h-3.5 w-3.5 text-[#0891B2]" />
                                    Auto-Detect Prototype Groups
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={openCreateDrawer}
                                    className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                >
                                    <Plus className="mr-1.5 h-3.5 w-3.5" />
                                    Add Part Mapping
                                </Button>
                            </div>
                        )
                    }
                />

                {/* Asset Version Selector */}
                <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900">
                    <div className="flex-1 space-y-1">
                        <Label htmlFor="cp-asset" className="text-xs text-slate-600 dark:text-slate-300">
                            Target 3D Boat Asset Version
                        </Label>
                        <select
                            id="cp-asset"
                            value={filters.boat_model_asset_id}
                            onChange={(e) => switchAsset(e.target.value)}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            {assetOptions.length === 0 ? (
                                <option value="">No 3D assets uploaded yet</option>
                            ) : (
                                assetOptions.map((opt) => (
                                    <option key={opt.id} value={String(opt.id)}>
                                        {opt.boatModelName} ({opt.boatModelNumber}) — v{opt.assetVersion} {opt.isActive ? '[Active]' : ''}
                                    </option>
                                ))
                            )}
                        </select>
                    </div>
                </div>

                {selectedAsset ? (
                    <div className="grid gap-6 lg:grid-cols-12">
                        {/* 3D Highlight & Colour Sandbox */}
                        <div className="space-y-4 lg:col-span-6">
                            {selectedAsset.glbUrl && (
                                <Suspense
                                    fallback={
                                        <div className="flex h-[430px] items-center justify-center rounded-xl bg-slate-900 text-white">
                                            <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                                        </div>
                                    }
                                >
                                    <LazyAdminGlbViewer
                                        modelUrl={selectedAsset.glbUrl}
                                        modelName={`${selectedAsset.boatModelName} v${selectedAsset.assetVersion}`}
                                        orientation={selectedAsset.orientation}
                                        scale={selectedAsset.scale}
                                        highlightedMeshes={highlightedMeshes}
                                        meshColorOverrides={meshColorOverrides}
                                        onSelectMesh={(meshName) => {
                                            if (drawerOpen) {
                                                toggleMeshSelection(meshName);
                                            }
                                        }}
                                    />
                                </Suspense>
                            )}

                            {/* Live Test Color Sandbox */}
                            {selectedPart && (
                                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex items-center gap-2.5">
                                        <Paintbrush className="h-4 w-4 text-[#0891B2]" />
                                        <div>
                                            <p className="text-xs font-semibold text-slate-900 dark:text-white">
                                                Testing: {selectedPart.displayName} ({selectedPart.partKey})
                                            </p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                Highlighting {selectedPart.meshNames.length} mapped mesh(es) independently
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <input
                                            type="color"
                                            value={testColors[selectedPart.partKey] ?? selectedPart.defaultColor}
                                            onChange={(e) =>
                                                setTestColors((prev) => ({
                                                    ...prev,
                                                    [selectedPart.partKey]: e.target.value,
                                                }))
                                            }
                                            className="h-8 w-10 cursor-pointer rounded border border-slate-200"
                                            title="Test colour on 3D boat before saving"
                                        />
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            onClick={() =>
                                                setTestColors((prev) => {
                                                    const next = { ...prev };
                                                    delete next[selectedPart.partKey];
                                                    return next;
                                                })
                                            }
                                        >
                                            Reset Preview
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Mapped Parts List */}
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs lg:col-span-6 dark:border-slate-800 dark:bg-slate-900">
                            {parts.data.length === 0 ? (
                                <EmptyState
                                    icon={Layers}
                                    title="No Parts Mapped Yet"
                                    description="Use Auto-Detect Prototype Groups or Add Part Mapping to link GLB meshes to customization groups."
                                    action={
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={handleAutoDetect}
                                            className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                        >
                                            <Sparkles className="mr-1.5 h-3.5 w-3.5" />
                                            Auto-Detect Prototype Groups
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {parts.data.map((part) => {
                                        const isSelected = selectedPartId === part.id;
                                        return (
                                            <div
                                                key={part.id}
                                                onClick={() => setSelectedPartId(isSelected ? null : part.id)}
                                                className={`cursor-pointer p-4 transition ${
                                                    isSelected
                                                        ? 'bg-[#0891B2]/10 dark:bg-sky-950/40'
                                                        : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                                                }`}
                                            >
                                                <div className="flex items-start justify-between gap-3">
                                                    <div className="flex items-center gap-3">
                                                        <span
                                                            className="h-7 w-7 shrink-0 rounded-lg border border-slate-300 shadow-2xs dark:border-slate-700"
                                                            style={{ backgroundColor: testColors[part.partKey] ?? part.defaultColor }}
                                                        />
                                                        <div>
                                                            <div className="flex items-center gap-2">
                                                                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                                                                    {part.displayName}
                                                                </p>
                                                                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                    {part.partKey}
                                                                </span>
                                                                {!part.isActive && (
                                                                    <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                                        Inactive
                                                                    </span>
                                                                )}
                                                            </div>
                                                            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                                                                Meshes: <span className="font-mono">{part.meshNames.join(', ')}</span>
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => openEditDrawer(part)}
                                                            className="h-7 px-2"
                                                        >
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() =>
                                                                router.patch(
                                                                    `/admin/customizable-parts/${part.id}/status`,
                                                                    { is_active: !part.isActive },
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                            className="h-7 px-2"
                                                        >
                                                            <Power className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => setDeletingPart(part)}
                                                            className="h-7 px-2 text-rose-600 dark:text-rose-400"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                            <AdminPagination
                                currentPage={parts.current_page}
                                lastPage={parts.last_page}
                                total={parts.total}
                                from={parts.from}
                                to={parts.to}
                                links={parts.links}
                            />
                        </div>
                    </div>
                ) : (
                    <EmptyState
                        icon={Layers}
                        title="No 3D Asset Version Selected"
                        description="Upload a binary GLB 3D boat asset first under Boat Management -> 3D Models."
                    />
                )}
            </div>

            {/* Create / Edit Mapping Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingPart ? `Edit Part: ${editingPart.displayName}` : 'Add Customizable Part Mapping'}
                subtitle="Group one or more GLB meshes under a stable customization identifier."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="part-key">Part Identifier *</Label>
                            <Input
                                id="part-key"
                                value={form.part_key}
                                onChange={(e) => setForm((p) => ({ ...p, part_key: e.target.value }))}
                                placeholder="e.g. Hull_Main"
                                required
                            />
                            <InputError message={errors.part_key} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="part-name">Display Name *</Label>
                            <Input
                                id="part-name"
                                value={form.display_name}
                                onChange={(e) => setForm((p) => ({ ...p, display_name: e.target.value }))}
                                placeholder="e.g. Main Body Hull"
                                required
                            />
                            <InputError message={errors.display_name} />
                        </div>
                    </div>

                    {/* Mesh Multi-Selector */}
                    <div className="space-y-1.5">
                        <Label>Associated GLB Meshes ({form.mesh_names.length} selected) *</Label>
                        <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
                            {selectedAsset?.detectedMeshes.map((mesh) => {
                                const checked = form.mesh_names.includes(mesh.name);
                                return (
                                    <label
                                        key={mesh.index}
                                        className={`flex cursor-pointer items-center justify-between rounded-md px-2.5 py-1.5 text-xs ${
                                            checked ? 'bg-[#0891B2]/15 font-semibold text-[#092D40] dark:text-sky-200' : ''
                                        }`}
                                    >
                                        <span className="flex items-center gap-2">
                                            <input type="checkbox" checked={checked} onChange={() => toggleMeshSelection(mesh.name)} />
                                            <span className="font-mono">{mesh.name}</span>
                                        </span>
                                        <span className="text-[11px] text-slate-400">{mesh.materials.join(', ')}</span>
                                    </label>
                                );
                            })}
                        </div>
                        <InputError message={errors.mesh_names} />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="part-color">Default Colour (HEX) *</Label>
                            <div className="flex items-center gap-2">
                                <input
                                    type="color"
                                    value={form.default_color}
                                    onChange={(e) => setForm((p) => ({ ...p, default_color: e.target.value.toUpperCase() }))}
                                    className="h-9 w-11 cursor-pointer rounded border border-slate-200"
                                />
                                <Input
                                    id="part-color"
                                    value={form.default_color}
                                    onChange={(e) => setForm((p) => ({ ...p, default_color: e.target.value }))}
                                    className="font-mono"
                                />
                            </div>
                            <InputError message={errors.default_color} />
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="part-order">Display Order</Label>
                            <Input
                                id="part-order"
                                type="number"
                                min={0}
                                value={form.sort_order}
                                onChange={(e) => setForm((p) => ({ ...p, sort_order: Number(e.target.value) || 0 }))}
                            />
                        </div>
                    </div>

                    <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={form.is_customizable}
                                onChange={(e) => setForm((p) => ({ ...p, is_customizable: e.target.checked }))}
                            />
                            Customizable by customers
                        </label>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={form.allow_custom_hex}
                                onChange={(e) => setForm((p) => ({ ...p, allow_custom_hex: e.target.checked }))}
                            />
                            Allow custom HEX picker
                        </label>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={form.is_active}
                                onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                            />
                            Active on this 3D asset version
                        </label>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={submitting} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {editingPart ? 'Save Part Mapping' : 'Create Part Mapping'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deletingPart !== null}
                onOpenChange={(open) => !open && setDeletingPart(null)}
                title={`Remove "${deletingPart?.displayName ?? ''}"?`}
                description="Removes this logical customizable part mapping from the selected 3D asset version."
                confirmLabel="Remove Part Mapping"
                variant="danger"
                onConfirm={() => {
                    if (!deletingPart) return;
                    router.delete(`/admin/customizable-parts/${deletingPart.id}`, {
                        preserveScroll: true,
                        onSuccess: () => setDeletingPart(null),
                    });
                }}
            />
        </AdminLayout>
    );
}
