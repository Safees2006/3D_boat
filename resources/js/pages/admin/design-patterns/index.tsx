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
import { DEFAULT_BOAT_NAME_CONFIG } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { AdminDesignPatternBoatOption, AdminDesignPatternRow, PaginatedPayload } from '@/types/admin';
import { type DesignPatternId } from '@/types/configurator';
import { Head, router } from '@inertiajs/react';
import { Eye, Link2, Loader2, Pencil, Plus, Power, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react';
import { FormEvent, lazy, Suspense, useState } from 'react';

const LazyBoatCanvasViewer = lazy(() => import('@/components/configurator/BoatCanvasViewer').then((mod) => ({ default: mod.BoatCanvasViewer })));

interface AdminDesignPatternsIndexProps {
    patterns: PaginatedPayload<AdminDesignPatternRow>;
    boatModels: AdminDesignPatternBoatOption[];
    filters: {
        search: string;
        status: string;
        renderer_type: string;
        boat_model_id: string;
    };
}

const PROCEDURAL_IDS = new Set(['plain', 'classic_stripe', 'wave', 'arrow', 'shark', 'multi_colour']);

export default function AdminDesignPatternsIndex({ patterns, boatModels, filters }: AdminDesignPatternsIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [rendererType, setRendererType] = useState(filters.renderer_type);
    const [boatFilter, setBoatFilter] = useState(filters.boat_model_id);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingPattern, setEditingPattern] = useState<AdminDesignPatternRow | null>(null);
    const [previewingPattern, setPreviewingPattern] = useState<AdminDesignPatternRow | null>(null);
    const [previewBoatId, setPreviewBoatId] = useState<number>(boatModels.find((b) => b.glbUrl)?.id ?? 0);
    const [compatPattern, setCompatPattern] = useState<AdminDesignPatternRow | null>(null);
    const [compatBoatIds, setCompatBoatIds] = useState<number[]>([]);
    const [deletingPattern, setDeletingPattern] = useState<AdminDesignPatternRow | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [form, setForm] = useState<{
        name: string;
        code: string;
        description: string;
        renderer_type: 'procedural' | 'uv_mask';
        primary_default_color: string;
        secondary_default_color: string;
        accent_default_color: string;
        ch_primary: boolean;
        ch_secondary: boolean;
        ch_accent: boolean;
        sort_order: number;
        is_active: boolean;
        preview_image: File | null;
        mask_image: File | null;
    }>({
        name: '',
        code: '',
        description: '',
        renderer_type: 'procedural',
        primary_default_color: '#06B6D4',
        secondary_default_color: '#FFFFFF',
        accent_default_color: '#DC2626',
        ch_primary: true,
        ch_secondary: true,
        ch_accent: true,
        sort_order: 0,
        is_active: true,
        preview_image: null,
        mask_image: null,
    });

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            status,
            renderer_type: rendererType,
            boat_model_id: boatFilter,
            ...overrides,
        };

        router.get(
            '/admin/design-patterns',
            {
                search: merged.search || undefined,
                status: merged.status || undefined,
                renderer_type: merged.renderer_type || undefined,
                boat_model_id: merged.boat_model_id || undefined,
            },
            { preserveState: true },
        );
    };

    const openCreateDrawer = () => {
        setErrors({});
        setEditingPattern(null);
        setForm({
            name: '',
            code: '',
            description: '',
            renderer_type: 'procedural',
            primary_default_color: '#06B6D4',
            secondary_default_color: '#FFFFFF',
            accent_default_color: '#DC2626',
            ch_primary: true,
            ch_secondary: true,
            ch_accent: true,
            sort_order: patterns.total + 1,
            is_active: true,
            preview_image: null,
            mask_image: null,
        });
        setDrawerOpen(true);
    };

    const openEditDrawer = (pat: AdminDesignPatternRow) => {
        setErrors({});
        setEditingPattern(pat);
        setForm({
            name: pat.name,
            code: pat.code,
            description: pat.description ?? '',
            renderer_type: pat.rendererType,
            primary_default_color: pat.primaryDefaultColor,
            secondary_default_color: pat.secondaryDefaultColor,
            accent_default_color: pat.accentDefaultColor,
            ch_primary: pat.customizableChannels.primary,
            ch_secondary: pat.customizableChannels.secondary,
            ch_accent: pat.customizableChannels.accent,
            sort_order: pat.sortOrder,
            is_active: pat.isActive,
            preview_image: null,
            mask_image: null,
        });
        setDrawerOpen(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        const payload = new FormData();
        payload.append('name', form.name);
        payload.append('code', form.code);
        payload.append('description', form.description);
        payload.append('renderer_type', form.renderer_type);
        payload.append('primary_default_color', form.primary_default_color);
        payload.append('secondary_default_color', form.secondary_default_color);
        payload.append('accent_default_color', form.accent_default_color);
        payload.append(
            'customizable_channels',
            JSON.stringify({
                primary: form.ch_primary,
                secondary: form.ch_secondary,
                accent: form.ch_accent,
            }),
        );
        payload.append('sort_order', String(form.sort_order));
        payload.append('is_active', form.is_active ? '1' : '0');
        if (form.preview_image) payload.append('preview_image', form.preview_image);
        if (form.mask_image) payload.append('mask_image', form.mask_image);

        const targetUrl = editingPattern ? `/admin/design-patterns/${editingPattern.id}` : '/admin/design-patterns';
        if (editingPattern) {
            payload.append('_method', 'patch');
        }

        router.post(targetUrl, payload, {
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

    const handleSaveCompatibility = (e: FormEvent) => {
        e.preventDefault();
        if (!compatPattern) return;

        router.post(
            `/admin/design-patterns/${compatPattern.id}/compatibility`,
            {
                entries: compatBoatIds.map((id) => ({ boat_model_id: id, boat_model_asset_id: null })),
            },
            {
                preserveScroll: true,
                onError: (errs) => setErrors(errs),
                onSuccess: () => setCompatPattern(null),
            },
        );
    };

    const previewBoat = boatModels.find((b) => b.id === previewBoatId) ?? null;
    const previewPatternCode: DesignPatternId =
        previewingPattern && PROCEDURAL_IDS.has(previewingPattern.code) ? (previewingPattern.code as DesignPatternId) : 'classic_stripe';

    return (
        <AdminLayout
            title="Design Patterns"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: 'Design Patterns', href: '/admin/design-patterns' },
            ]}
        >
            <Head title="Design Patterns — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title="Design Pattern Management"
                    description="Manage Sri Lankan fishing boat graphic templates, default primary/secondary/accent colours, UV mask compatibility, and 3D previews."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                label="Import Built-In Templates"
                                size="sm"
                                variant="secondary"
                                icon={<Sparkles className="h-3.5 w-3.5 text-[#0891B2]" />}
                                onClick={() => router.post('/admin/design-patterns/seed-templates', {}, { preserveScroll: true })}
                            />
                            <Button
                                label="Add Pattern"
                                size="sm"
                                variant="primary"
                                icon={<Plus className="h-3.5 w-3.5" />}
                                onClick={openCreateDrawer}
                            />
                        </div>
                    }
                />

                {/* Search & Filters */}
                <Card padding={4} elevation="low">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            runQuery();
                        }}
                        className="grid gap-3 sm:grid-cols-12"
                    >
                        <div className="sm:col-span-4">
                            <TextInput
                                label="Search Patterns"
                                startIcon={<Search className="h-4 w-4" />}
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="Name, code, description..."
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-3">
                            <Selector
                                label="Boat Model Compatibility"
                                hasSearch
                                value={boatFilter || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setBoatFilter(next);
                                    runQuery({ boat_model_id: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Boats' },
                                    ...boatModels.map((b) => ({ value: String(b.id), label: b.name })),
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <Selector
                                label="Renderer Type"
                                value={rendererType || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setRendererType(next);
                                    runQuery({ renderer_type: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Types' },
                                    { value: 'procedural', label: 'Procedural Hull' },
                                    { value: 'uv_mask', label: 'UV Mask Texture' },
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <Selector
                                label="Status"
                                value={status || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setStatus(next);
                                    runQuery({ status: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All' },
                                    { value: 'active', label: 'Active' },
                                    { value: 'inactive', label: 'Inactive' },
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="flex items-end gap-1 sm:col-span-1">
                            <Button label="Go" type="submit" size="sm" variant="primary" width="100%" />
                            {(search || status || rendererType || boatFilter) && (
                                <Button
                                    label="Clear Filters"
                                    tooltip="Clear Filters"
                                    size="sm"
                                    variant="secondary"
                                    isIconOnly
                                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                                    onClick={() => {
                                        setSearch('');
                                        setStatus('');
                                        setRendererType('');
                                        setBoatFilter('');
                                        router.get('/admin/design-patterns');
                                    }}
                                />
                            )}
                        </div>
                    </form>
                </Card>

                {/* Live 3D Pattern Preview Card (when selected) */}
                {previewingPattern && (
                    <Card padding={5} elevation="low">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">3D Pattern Preview: {previewingPattern.name}</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Previewing primary ({previewingPattern.primaryDefaultColor}), secondary ({previewingPattern.secondaryDefaultColor}
                                    ), and accent ({previewingPattern.accentDefaultColor}) colours on {previewBoat?.name ?? 'boat'}.
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Selector
                                    label="Preview boat model"
                                    isLabelHidden
                                    size="sm"
                                    value={String(previewBoatId)}
                                    onChange={(val) => val && setPreviewBoatId(Number(val))}
                                    options={boatModels
                                        .filter((b) => b.glbUrl)
                                        .map((b) => ({ value: String(b.id), label: b.name }))}
                                    width={220}
                                />
                                <Button label="Close 3D Preview" size="sm" variant="secondary" onClick={() => setPreviewingPattern(null)} />
                            </div>
                        </div>

                        {previewBoat?.glbUrl ? (
                            <div className="h-[380px] overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
                                <Suspense
                                    fallback={
                                        <div className="flex h-full items-center justify-center bg-slate-900 text-white">
                                            <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                                        </div>
                                    }
                                >
                                    <LazyBoatCanvasViewer
                                        modelUrl={previewBoat.glbUrl}
                                        modelName={previewBoat.name}
                                        colors={{
                                            ...DEFAULT_FISHING_BOAT_COLORS,
                                            Design_01: previewingPattern.primaryDefaultColor,
                                            Design_02: previewingPattern.secondaryDefaultColor,
                                            Design_03: previewingPattern.accentDefaultColor,
                                        }}
                                        patternId={previewPatternCode}
                                        boatName={DEFAULT_BOAT_NAME_CONFIG}
                                        stickers={[]}
                                        customLogo={null}
                                        customLogoImage={null}
                                        parts={previewBoat.parts}
                                        assetScale={previewBoat.assetScale}
                                        assetOrientation={previewBoat.assetOrientation}
                                        activePart="Hull_Main"
                                        readOnly
                                    />
                                </Suspense>
                            </div>
                        ) : (
                            <p className="text-xs text-amber-600">Select a boat model with an active 3D GLB asset to preview.</p>
                        )}
                    </Card>
                )}

                {/* Patterns Table */}
                <Card padding={0} elevation="low">
                    {patterns.data.length === 0 ? (
                        <EmptyState
                            icon={Sparkles}
                            title="No Design Patterns Found"
                            description="Import the 6 built-in traditional Sri Lankan hull design templates or create a custom pattern."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Pattern</th>
                                        <th className="px-4 py-3">Renderer</th>
                                        <th className="px-4 py-3">Default Channels</th>
                                        <th className="px-4 py-3">Compatible Boats</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {patterns.data.map((pat) => (
                                        <tr key={pat.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex h-10 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
                                                        {pat.previewImageUrl ? (
                                                            <img src={pat.previewImageUrl} alt={pat.name} className="h-full w-full object-cover" />
                                                        ) : (
                                                            <div className="flex h-full w-full">
                                                                <span className="flex-1" style={{ backgroundColor: pat.primaryDefaultColor }} />
                                                                <span className="flex-1" style={{ backgroundColor: pat.secondaryDefaultColor }} />
                                                                <span className="flex-1" style={{ backgroundColor: pat.accentDefaultColor }} />
                                                            </div>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-slate-900 dark:text-white">{pat.name}</p>
                                                        <p className="font-mono text-[11px] text-[#126B9A] dark:text-sky-400">{pat.code}</p>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs">
                                                <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                                                    {pat.rendererType === 'uv_mask' ? 'UV Texture Mask' : 'Curved Procedural'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-1.5">
                                                    <span
                                                        className="h-5 w-5 rounded border border-slate-300"
                                                        style={{ backgroundColor: pat.primaryDefaultColor }}
                                                        title={`Primary: ${pat.primaryDefaultColor}`}
                                                    />
                                                    <span
                                                        className="h-5 w-5 rounded border border-slate-300"
                                                        style={{ backgroundColor: pat.secondaryDefaultColor }}
                                                        title={`Secondary: ${pat.secondaryDefaultColor}`}
                                                    />
                                                    <span
                                                        className="h-5 w-5 rounded border border-slate-300"
                                                        style={{ backgroundColor: pat.accentDefaultColor }}
                                                        title={`Accent: ${pat.accentDefaultColor}`}
                                                    />
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-xs font-medium text-slate-700 dark:text-slate-300">
                                                {pat.boatModelsCount} boat(s)
                                            </td>
                                            <td className="px-4 py-3">
                                                <Badge
                                                    variant={pat.isActive ? 'success' : 'neutral'}
                                                    icon={
                                                        <StatusDot
                                                            variant={pat.isActive ? 'success' : 'neutral'}
                                                            label={pat.isActive ? 'Active' : 'Inactive'}
                                                        />
                                                    }
                                                    label={pat.isActive ? 'Active' : 'Inactive'}
                                                />
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-1">
                                                    <Button
                                                        label="Preview on 3D Boat"
                                                        tooltip="Preview on 3D Boat"
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Eye className="h-3.5 w-3.5" />}
                                                        onClick={() => setPreviewingPattern(pat)}
                                                    />
                                                    <Button
                                                        label="Assign Compatible Boat Models"
                                                        tooltip="Assign Compatible Boat Models"
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Link2 className="h-3.5 w-3.5" />}
                                                        onClick={() => {
                                                            setErrors({});
                                                            setCompatPattern(pat);
                                                            setCompatBoatIds(pat.compatibleBoatIds);
                                                        }}
                                                    />
                                                    <Button
                                                        label="Edit Pattern"
                                                        tooltip="Edit Pattern"
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Pencil className="h-3.5 w-3.5" />}
                                                        onClick={() => openEditDrawer(pat)}
                                                    />
                                                    <Button
                                                        label={pat.isActive ? 'Deactivate Pattern' : 'Activate Pattern'}
                                                        tooltip={pat.isActive ? 'Deactivate Pattern' : 'Activate Pattern'}
                                                        size="sm"
                                                        variant="secondary"
                                                        isIconOnly
                                                        icon={<Power className="h-3.5 w-3.5" />}
                                                        onClick={() =>
                                                            router.patch(
                                                                `/admin/design-patterns/${pat.id}/status`,
                                                                { is_active: !pat.isActive },
                                                                { preserveScroll: true },
                                                            )
                                                        }
                                                    />
                                                    <Button
                                                        label="Delete Pattern"
                                                        tooltip="Delete Pattern"
                                                        size="sm"
                                                        variant="destructive"
                                                        isIconOnly
                                                        icon={<Trash2 className="h-3.5 w-3.5" />}
                                                        onClick={() => {
                                                            setDeleteError(null);
                                                            setDeletingPattern(pat);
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
                        currentPage={patterns.current_page}
                        lastPage={patterns.last_page}
                        total={patterns.total}
                        from={patterns.from}
                        to={patterns.to}
                        links={patterns.links}
                    />
                </Card>
            </div>

            {/* Add/Edit Pattern Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingPattern ? `Edit Pattern: ${editingPattern.name}` : 'Create Design Pattern'}
                subtitle="Configure pattern template identifier, default colours, colour channels, and preview/mask images."
                isDirty={
                    drawerOpen &&
                    (editingPattern
                        ? form.name !== editingPattern.name ||
                          form.code !== editingPattern.code ||
                          form.description !== (editingPattern.description ?? '') ||
                          form.renderer_type !== editingPattern.rendererType ||
                          form.primary_default_color !== editingPattern.primaryDefaultColor ||
                          form.secondary_default_color !== editingPattern.secondaryDefaultColor ||
                          form.accent_default_color !== editingPattern.accentDefaultColor ||
                          form.ch_primary !== editingPattern.customizableChannels.primary ||
                          form.ch_secondary !== editingPattern.customizableChannels.secondary ||
                          form.ch_accent !== editingPattern.customizableChannels.accent ||
                          form.sort_order !== editingPattern.sortOrder ||
                          form.is_active !== editingPattern.isActive ||
                          form.preview_image !== null ||
                          form.mask_image !== null
                        : form.name !== '' ||
                          form.code !== '' ||
                          form.description !== '' ||
                          form.renderer_type !== 'procedural' ||
                          form.preview_image !== null ||
                          form.mask_image !== null)
                }
                isSubmitting={submitting}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : editingPattern ? 'Save Pattern' : 'Create Pattern'}
                            type="submit"
                            form="design-pattern-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="design-pattern-drawer-form" onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <TextInput
                            label="Pattern Name"
                            isRequired
                            value={form.name}
                            onChange={(value) => setForm((p) => ({ ...p, name: value }))}
                            status={errors.name ? { type: 'error', message: errors.name } : undefined}
                            width="100%"
                        />
                        <TextInput
                            label="Unique Pattern Code"
                            isRequired
                            value={form.code}
                            onChange={(value) => setForm((p) => ({ ...p, code: value.toLowerCase() }))}
                            placeholder="e.g. wave"
                            status={errors.code ? { type: 'error', message: errors.code } : undefined}
                            width="100%"
                        />
                    </div>

                    <Selector
                        label="Renderer Type"
                        isRequired
                        value={form.renderer_type}
                        onChange={(val) =>
                            setForm((p) => ({ ...p, renderer_type: val === 'uv_mask' ? 'uv_mask' : 'procedural' }))
                        }
                        options={[
                            { value: 'procedural', label: 'Curved Hull Procedural Template' },
                            { value: 'uv_mask', label: 'Uploaded UV Texture Mask' },
                        ]}
                        width="100%"
                    />

                    <div className="grid grid-cols-3 gap-2.5">
                        <label className="space-y-1">
                            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">Primary</span>
                            <input
                                type="color"
                                value={form.primary_default_color}
                                onChange={(e) => setForm((p) => ({ ...p, primary_default_color: e.target.value.toUpperCase() }))}
                                className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 p-1 dark:border-slate-700"
                            />
                        </label>
                        <label className="space-y-1">
                            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">Secondary</span>
                            <input
                                type="color"
                                value={form.secondary_default_color}
                                onChange={(e) => setForm((p) => ({ ...p, secondary_default_color: e.target.value.toUpperCase() }))}
                                className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 p-1 dark:border-slate-700"
                            />
                        </label>
                        <label className="space-y-1">
                            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">Accent</span>
                            <input
                                type="color"
                                value={form.accent_default_color}
                                onChange={(e) => setForm((p) => ({ ...p, accent_default_color: e.target.value.toUpperCase() }))}
                                className="h-9 w-full cursor-pointer rounded-lg border border-slate-200 p-1 dark:border-slate-700"
                            />
                        </label>
                    </div>

                    <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                        <p className="font-semibold text-slate-700 dark:text-slate-200">Customizable Colour Channels</p>
                        <div className="flex flex-wrap gap-4">
                            <CheckboxInput
                                label="Primary"
                                size="sm"
                                value={form.ch_primary}
                                onChange={(checked) => setForm((p) => ({ ...p, ch_primary: checked }))}
                            />
                            <CheckboxInput
                                label="Secondary"
                                size="sm"
                                value={form.ch_secondary}
                                onChange={(checked) => setForm((p) => ({ ...p, ch_secondary: checked }))}
                            />
                            <CheckboxInput
                                label="Accent"
                                size="sm"
                                value={form.ch_accent}
                                onChange={(checked) => setForm((p) => ({ ...p, ch_accent: checked }))}
                            />
                        </div>
                    </div>

                    <FileInput
                        label="Preview Thumbnail (PNG, JPG, WebP)"
                        accept="image/png,image/jpeg,image/webp"
                        value={form.preview_image}
                        onChange={(file) => setForm((p) => ({ ...p, preview_image: Array.isArray(file) ? (file[0] ?? null) : file }))}
                        status={errors.preview_image ? { type: 'error', message: errors.preview_image } : undefined}
                        width="100%"
                    />

                    {form.renderer_type === 'uv_mask' && (
                        <FileInput
                            label="Texture Mask PNG/WebP"
                            isRequired
                            accept="image/png,image/webp,image/jpeg"
                            value={form.mask_image}
                            onChange={(file) => setForm((p) => ({ ...p, mask_image: Array.isArray(file) ? (file[0] ?? null) : file }))}
                            status={errors.mask_image ? { type: 'error', message: errors.mask_image } : undefined}
                            width="100%"
                        />
                    )}

                    <TextArea
                        label="Description"
                        rows={2}
                        value={form.description}
                        onChange={(value) => setForm((p) => ({ ...p, description: value }))}
                        width="100%"
                    />

                    <div className="grid grid-cols-2 gap-3">
                        <NumberInput
                            label="Display Order"
                            size="sm"
                            min={0}
                            isIntegerOnly
                            value={form.sort_order}
                            onChange={(val) => setForm((p) => ({ ...p, sort_order: val }))}
                            width="100%"
                        />
                        <div className="flex items-end pb-2">
                            <CheckboxInput
                                label="Active Pattern"
                                size="sm"
                                value={form.is_active}
                                onChange={(checked) => setForm((p) => ({ ...p, is_active: checked }))}
                            />
                        </div>
                    </div>
                </form>
            </RightDrawer>

            {/* Compatibility Assignment Drawer */}
            <RightDrawer
                open={compatPattern !== null}
                onClose={() => setCompatPattern(null)}
                title={`Compatible Boats: ${compatPattern?.name ?? ''}`}
                subtitle="UV texture patterns validate that the target boat GLB asset includes UV mapping (TEXCOORD_0)."
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button label="Save Compatibility" type="submit" form="design-pattern-compat-form" variant="primary" />
                    </>
                )}
            >
                <form id="design-pattern-compat-form" onSubmit={handleSaveCompatibility} className="space-y-4">
                    {errors.compatibility && (
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errors.compatibility}</p>
                    )}
                    <div className="space-y-2">
                        {boatModels.map((boat) => {
                            const checked = compatBoatIds.includes(boat.id);
                            return (
                                <label
                                    key={boat.id}
                                    className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2.5 text-xs dark:border-slate-800"
                                >
                                    <span className="flex items-center gap-2">
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() =>
                                                setCompatBoatIds((prev) =>
                                                    prev.includes(boat.id) ? prev.filter((id) => id !== boat.id) : [...prev, boat.id],
                                                )
                                            }
                                        />
                                        <span className="font-semibold text-slate-900 dark:text-white">{boat.name}</span>
                                    </span>
                                    <span className="text-[11px] text-slate-500">{boat.hasUvMap ? 'UV Verified' : 'No UV / Asset'}</span>
                                </label>
                            );
                        })}
                    </div>
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deletingPattern !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingPattern(null);
                        setDeleteError(null);
                    }
                }}
                title={`Delete "${deletingPattern?.name ?? ''}"?`}
                description={
                    deleteError
                        ? deleteError
                        : 'Patterns referenced by submitted customization requests are protected and must be deactivated instead.'
                }
                confirmLabel="Delete Pattern"
                variant="danger"
                onConfirm={() => {
                    if (!deletingPattern) return;
                    router.delete(`/admin/design-patterns/${deletingPattern.id}`, {
                        preserveScroll: true,
                        onSuccess: () => setDeletingPattern(null),
                        onError: (errs) => setDeleteError(errs.pattern ?? 'Unable to delete referenced pattern.'),
                    });
                }}
            />
        </AdminLayout>
    );
}
