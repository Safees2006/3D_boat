import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import InputError from '@/components/input-error';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import AdminLayout from '@/layouts/admin-layout';
import { AdminBoatPartAssetOption, AdminBoatPartRow, AdminBoatPartSelectedAsset, PaginatedPayload } from '@/types/admin';
import { Head, router } from '@inertiajs/react';
import { ChevronDown, ChevronUp, Layers, Loader2, Paintbrush, Pencil, Plus, Power, Sparkles, Trash2 } from 'lucide-react';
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
    const [expandedPartIds, setExpandedPartIds] = useState<number[]>([]);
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

    const toggleExpandedPart = (partId: number) => {
        setExpandedPartIds((prev) => (prev.includes(partId) ? prev.filter((id) => id !== partId) : [...prev, partId]));
    };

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
                                <Button
                                    label="Auto-Detect Prototype Groups"
                                    size="sm"
                                    variant="secondary"
                                    icon={<Sparkles className="h-3.5 w-3.5 text-[#0891B2]" />}
                                    onClick={handleAutoDetect}
                                />
                                <Button
                                    label="Add Part Mapping"
                                    size="sm"
                                    variant="primary"
                                    icon={<Plus className="h-3.5 w-3.5" />}
                                    onClick={openCreateDrawer}
                                />
                            </div>
                        )
                    }
                />

                {/* Asset Version Selector */}
                <Card width="100%" padding={4} elevation="low">
                    <Selector
                        label="Target 3D Boat Asset Version"
                        hasSearch
                        value={filters.boat_model_asset_id || ''}
                        placeholder="No 3D assets uploaded yet"
                        onChange={(val) => switchAsset(val ?? '')}
                        options={assetOptions.map((opt) => ({
                            value: String(opt.id),
                            label: `${opt.boatModelName} (${opt.boatModelNumber}) — v${opt.assetVersion}${opt.isActive ? ' [Active]' : ''}`,
                        }))}
                        width="100%"
                    />
                </Card>

                {selectedAsset ? (
                    <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
                        {/* 3D Highlight & Colour Sandbox (~60% desktop width) */}
                        <div className="min-w-0 w-full space-y-4 lg:sticky lg:top-0">
                            {selectedAsset.glbUrl && (
                                <Suspense
                                    fallback={
                                        <div className="flex h-[360px] items-center justify-center rounded-xl bg-slate-900 text-white sm:h-[440px] lg:h-[520px]">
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
                                        heightClassName="h-[360px] sm:h-[440px] lg:h-[520px]"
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
                                <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
                                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                                        <Paintbrush className="h-4 w-4 shrink-0 text-[#0891B2]" />
                                        <div className="min-w-0">
                                            <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                                                Testing: {selectedPart.displayName} ({selectedPart.partKey})
                                            </p>
                                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                                Highlighting {selectedPart.meshNames.length} mapped mesh(es) independently
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex shrink-0 items-center gap-2">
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
                                            label="Reset Preview"
                                            size="sm"
                                            variant="secondary"
                                            onClick={() =>
                                                setTestColors((prev) => {
                                                    const next = { ...prev };
                                                    delete next[selectedPart.partKey];
                                                    return next;
                                                })
                                            }
                                        />
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Mapped Parts List (~40% desktop width) */}
                        <div className="min-w-0 w-full">
                            <Card width="100%" padding={0} elevation="low">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3.5 dark:border-slate-800">
                                    <div className="min-w-0">
                                        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                            Mapped Parts ({parts.total})
                                        </h2>
                                        <p className="text-xs text-slate-500 dark:text-slate-400">
                                            Select a part to highlight meshes and preview colours on the 3D boat.
                                        </p>
                                    </div>
                                </div>

                                {parts.data.length === 0 ? (
                                    <EmptyState
                                        icon={Layers}
                                        title="No Parts Mapped Yet"
                                        description="Use Auto-Detect Prototype Groups or Add Part Mapping to link GLB meshes to customization groups."
                                        action={
                                            <Button
                                                label="Auto-Detect Prototype Groups"
                                                size="sm"
                                                variant="primary"
                                                icon={<Sparkles className="h-3.5 w-3.5" />}
                                                onClick={handleAutoDetect}
                                            />
                                        }
                                    />
                                ) : (
                                    <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {parts.data.map((part) => {
                                            const isSelected = selectedPartId === part.id;
                                            const isExpanded = expandedPartIds.includes(part.id);
                                            const previewHex = testColors[part.partKey] ?? part.defaultColor;
                                            const hasLongMappings = part.meshNames.length > 3 || part.materialNames.length > 2;
                                            const visibleMeshes = isExpanded ? part.meshNames : part.meshNames.slice(0, 3);
                                            const visibleMaterials = isExpanded ? part.materialNames : part.materialNames.slice(0, 2);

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
                                                    <div className="flex flex-wrap items-start justify-between gap-3">
                                                        <div className="flex min-w-0 flex-1 items-start gap-3">
                                                            <span
                                                                className="mt-0.5 h-8 w-8 shrink-0 rounded-lg border border-slate-300 shadow-2xs dark:border-slate-700"
                                                                style={{ backgroundColor: previewHex }}
                                                                title={`Preview colour: ${previewHex.toUpperCase()}`}
                                                            />
                                                            <div className="min-w-0 flex-1">
                                                                <div className="flex flex-wrap items-center gap-1.5">
                                                                    <p className="text-sm font-semibold break-words text-slate-900 dark:text-white">
                                                                        {part.displayName}
                                                                    </p>
                                                                    <Badge variant="neutral" label={part.partKey} />
                                                                    <Badge
                                                                        variant={part.isActive ? 'success' : 'neutral'}
                                                                        label={part.isActive ? 'Active' : 'Inactive'}
                                                                    />
                                                                </div>

                                                                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
                                                                    <span>
                                                                        Default:{' '}
                                                                        <span className="font-mono font-medium uppercase text-slate-700 dark:text-slate-300">
                                                                            {part.defaultColor}
                                                                        </span>
                                                                    </span>
                                                                    <span>{part.isCustomizable ? 'Customizable' : 'Locked'}</span>
                                                                    <span>{part.allowCustomHex ? 'Custom HEX' : 'Swatches Only'}</span>
                                                                    <span>Order #{part.sortOrder}</span>
                                                                </div>
                                                            </div>
                                                        </div>

                                                        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                                            <Button
                                                                label="Edit Part"
                                                                tooltip="Edit Part"
                                                                size="sm"
                                                                variant="secondary"
                                                                isIconOnly
                                                                icon={<Pencil className="h-3.5 w-3.5" />}
                                                                onClick={() => openEditDrawer(part)}
                                                            />
                                                            <Button
                                                                label={part.isActive ? 'Deactivate Part' : 'Activate Part'}
                                                                tooltip={part.isActive ? 'Deactivate Part' : 'Activate Part'}
                                                                size="sm"
                                                                variant="secondary"
                                                                isIconOnly
                                                                icon={<Power className="h-3.5 w-3.5" />}
                                                                onClick={() =>
                                                                    router.patch(
                                                                        `/admin/customizable-parts/${part.id}/status`,
                                                                        { is_active: !part.isActive },
                                                                        { preserveScroll: true },
                                                                    )
                                                                }
                                                            />
                                                            <Button
                                                                label="Delete Part"
                                                                tooltip="Delete Part"
                                                                size="sm"
                                                                variant="destructive"
                                                                isIconOnly
                                                                icon={<Trash2 className="h-3.5 w-3.5" />}
                                                                onClick={() => setDeletingPart(part)}
                                                            />
                                                        </div>
                                                    </div>

                                                    {/* Wrapped Mesh & Material Mappings */}
                                                    <div className="mt-3 space-y-2 sm:pl-11">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                                                Meshes ({part.meshNames.length}):
                                                            </span>
                                                            {visibleMeshes.length > 0 ? (
                                                                visibleMeshes.map((meshName) => (
                                                                    <span
                                                                        key={meshName}
                                                                        title={meshName}
                                                                        className="inline-block max-w-full rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] break-all text-slate-700 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-200"
                                                                    >
                                                                        {meshName}
                                                                    </span>
                                                                ))
                                                            ) : (
                                                                <span className="text-[11px] text-slate-400">None</span>
                                                            )}
                                                            {!isExpanded && part.meshNames.length > 3 && (
                                                                <span className="text-[11px] font-medium text-[#126B9A] dark:text-sky-400">
                                                                    +{part.meshNames.length - 3} more
                                                                </span>
                                                            )}
                                                        </div>

                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                                                Materials ({part.materialNames.length}):
                                                            </span>
                                                            {visibleMaterials.length > 0 ? (
                                                                visibleMaterials.map((matName) => (
                                                                    <span
                                                                        key={matName}
                                                                        title={matName}
                                                                        className="inline-block max-w-full rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] break-all text-slate-600 dark:bg-slate-800/60 dark:text-slate-300"
                                                                    >
                                                                        {matName}
                                                                    </span>
                                                                ))
                                                            ) : (
                                                                <span className="text-[11px] text-slate-400">Inherited from mesh</span>
                                                            )}
                                                            {!isExpanded && part.materialNames.length > 2 && (
                                                                <span className="text-[11px] font-medium text-[#126B9A] dark:text-sky-400">
                                                                    +{part.materialNames.length - 2} more
                                                                </span>
                                                            )}
                                                        </div>

                                                        {hasLongMappings && (
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    toggleExpandedPart(part.id);
                                                                }}
                                                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#126B9A] hover:text-[#092D40] dark:text-sky-400 dark:hover:text-sky-200"
                                                            >
                                                                {isExpanded ? (
                                                                    <>
                                                                        <ChevronUp className="h-3.5 w-3.5" />
                                                                        Show fewer mappings
                                                                    </>
                                                                ) : (
                                                                    <>
                                                                        <ChevronDown className="h-3.5 w-3.5" />
                                                                        Show all {part.meshNames.length} meshes &amp; {part.materialNames.length} materials
                                                                    </>
                                                                )}
                                                            </button>
                                                        )}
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
                            </Card>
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
                isDirty={
                    drawerOpen &&
                    (editingPart
                        ? form.part_key !== editingPart.partKey ||
                          form.display_name !== editingPart.displayName ||
                          form.default_color !== editingPart.defaultColor ||
                          form.allow_custom_hex !== editingPart.allowCustomHex ||
                          form.is_customizable !== editingPart.isCustomizable ||
                          form.sort_order !== editingPart.sortOrder ||
                          form.is_active !== editingPart.isActive ||
                          JSON.stringify(form.mesh_names) !== JSON.stringify(editingPart.meshNames)
                        : form.part_key !== '' ||
                          form.display_name !== '' ||
                          form.mesh_names.length > 0 ||
                          form.default_color !== '#2563EB')
                }
                isSubmitting={submitting}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : editingPart ? 'Save Part Mapping' : 'Create Part Mapping'}
                            type="submit"
                            form="boat-part-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="boat-part-drawer-form" onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <TextInput
                            label="Part Identifier"
                            isRequired
                            value={form.part_key}
                            onChange={(value) => setForm((p) => ({ ...p, part_key: value }))}
                            placeholder="e.g. Hull_Main"
                            status={errors.part_key ? { type: 'error', message: errors.part_key } : undefined}
                            width="100%"
                        />

                        <TextInput
                            label="Display Name"
                            isRequired
                            value={form.display_name}
                            onChange={(value) => setForm((p) => ({ ...p, display_name: value }))}
                            placeholder="e.g. Main Body Hull"
                            status={errors.display_name ? { type: 'error', message: errors.display_name } : undefined}
                            width="100%"
                        />
                    </div>

                    {/* Mesh Multi-Selector */}
                    <div className="space-y-1.5">
                        <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">
                            Associated GLB Meshes ({form.mesh_names.length} selected) *
                        </span>
                        <div className="max-h-48 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2.5 dark:border-slate-800">
                            {selectedAsset?.detectedMeshes.map((mesh) => {
                                const checked = form.mesh_names.includes(mesh.name);
                                return (
                                    <label
                                        key={mesh.index}
                                        className={`flex min-w-0 cursor-pointer items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-xs ${
                                            checked ? 'bg-[#0891B2]/15 font-semibold text-[#092D40] dark:text-sky-200' : ''
                                        }`}
                                    >
                                        <span className="flex min-w-0 flex-1 items-center gap-2">
                                            <input type="checkbox" className="shrink-0" checked={checked} onChange={() => toggleMeshSelection(mesh.name)} />
                                            <span className="truncate font-mono" title={mesh.name}>{mesh.name}</span>
                                        </span>
                                        <span className="max-w-[40%] shrink-0 truncate text-[11px] text-slate-400" title={mesh.materials.join(', ')}>
                                            {mesh.materials.join(', ')}
                                        </span>
                                    </label>
                                );
                            })}
                        </div>
                        <InputError message={errors.mesh_names} />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <span className="block text-xs font-medium text-slate-700 dark:text-slate-200">Default Colour (HEX) *</span>
                            <div className="flex items-center gap-2">
                                <input
                                    type="color"
                                    value={form.default_color}
                                    onChange={(e) => setForm((p) => ({ ...p, default_color: e.target.value.toUpperCase() }))}
                                    aria-label="Default colour picker"
                                    className="h-9 w-11 cursor-pointer rounded border border-slate-200"
                                />
                                <div className="min-w-0 flex-1">
                                    <TextInput
                                        label="Default colour HEX"
                                        isLabelHidden
                                        size="sm"
                                        value={form.default_color}
                                        onChange={(val) => setForm((p) => ({ ...p, default_color: val }))}
                                        status={errors.default_color ? { type: 'error', message: errors.default_color } : undefined}
                                        width="100%"
                                    />
                                </div>
                            </div>
                        </div>

                        <NumberInput
                            label="Display Order"
                            size="sm"
                            min={0}
                            isIntegerOnly
                            value={form.sort_order}
                            onChange={(val) => setForm((p) => ({ ...p, sort_order: val }))}
                            width="100%"
                        />
                    </div>

                    <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <CheckboxInput
                            label="Customizable by customers"
                            size="sm"
                            value={form.is_customizable}
                            onChange={(checked) => setForm((p) => ({ ...p, is_customizable: checked }))}
                        />
                        <CheckboxInput
                            label="Allow custom HEX picker"
                            size="sm"
                            value={form.allow_custom_hex}
                            onChange={(checked) => setForm((p) => ({ ...p, allow_custom_hex: checked }))}
                        />
                        <CheckboxInput
                            label="Active on this 3D asset version"
                            size="sm"
                            value={form.is_active}
                            onChange={(checked) => setForm((p) => ({ ...p, is_active: checked }))}
                        />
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
