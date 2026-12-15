import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { DEFAULT_BOAT_NAME_CONFIG } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import AdminLayout from '@/layouts/admin-layout';
import { AdminDesignPatternBoatOption, AdminDesignPatternRow, PaginatedPayload } from '@/types/admin';
import { type DesignPatternId } from '@/types/configurator';
import { Head, router } from '@inertiajs/react';
import { Eye, ImagePlus, Link2, Loader2, Pencil, Plus, Power, RotateCcw, Search, Sparkles, Trash2 } from 'lucide-react';
import { ChangeEvent, FormEvent, lazy, Suspense, useState } from 'react';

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
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => router.post('/admin/design-patterns/seed-templates', {}, { preserveScroll: true })}
                            >
                                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-[#0891B2]" />
                                Import Built-In Templates
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={openCreateDrawer}
                                className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                            >
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Add Pattern
                            </Button>
                        </div>
                    }
                />

                {/* Search & Filters */}
                <form
                    onSubmit={(e) => {
                        e.preventDefault();
                        runQuery();
                    }}
                    className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:grid-cols-12 dark:border-slate-800 dark:bg-slate-900"
                >
                    <div className="space-y-1 sm:col-span-4">
                        <Label htmlFor="dp-search" className="text-xs">
                            Search Patterns
                        </Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="dp-search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Name, code, description..."
                                className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                            />
                        </div>
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                        <Label htmlFor="dp-boat" className="text-xs">
                            Boat Model Compatibility
                        </Label>
                        <select
                            id="dp-boat"
                            value={boatFilter}
                            onChange={(e) => {
                                setBoatFilter(e.target.value);
                                runQuery({ boat_model_id: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Boats</option>
                            {boatModels.map((b) => (
                                <option key={b.id} value={String(b.id)}>
                                    {b.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="dp-type" className="text-xs">
                            Renderer Type
                        </Label>
                        <select
                            id="dp-type"
                            value={rendererType}
                            onChange={(e) => {
                                setRendererType(e.target.value);
                                runQuery({ renderer_type: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Types</option>
                            <option value="procedural">Procedural Hull</option>
                            <option value="uv_mask">UV Mask Texture</option>
                        </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="dp-status" className="text-xs">
                            Status
                        </Label>
                        <select
                            id="dp-status"
                            value={status}
                            onChange={(e) => {
                                setStatus(e.target.value);
                                runQuery({ status: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                        </select>
                    </div>

                    <div className="flex items-end gap-1 sm:col-span-1">
                        <Button type="submit" size="sm" className="w-full bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            Go
                        </Button>
                        {(search || status || rendererType || boatFilter) && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setSearch('');
                                    setStatus('');
                                    setRendererType('');
                                    setBoatFilter('');
                                    router.get('/admin/design-patterns');
                                }}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                        )}
                    </div>
                </form>

                {/* Live 3D Pattern Preview Card (when selected) */}
                {previewingPattern && (
                    <div className="rounded-xl border border-[#0891B2]/40 bg-white p-5 shadow-xs dark:border-sky-800 dark:bg-slate-900">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">3D Pattern Preview: {previewingPattern.name}</h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Previewing primary ({previewingPattern.primaryDefaultColor}), secondary ({previewingPattern.secondaryDefaultColor}
                                    ), and accent ({previewingPattern.accentDefaultColor}) colours on {previewBoat?.name ?? 'boat'}.
                                </p>
                            </div>
                            <div className="flex items-center gap-2">
                                <select
                                    value={previewBoatId}
                                    onChange={(e) => setPreviewBoatId(Number(e.target.value))}
                                    className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                >
                                    {boatModels
                                        .filter((b) => b.glbUrl)
                                        .map((b) => (
                                            <option key={b.id} value={b.id}>
                                                {b.name}
                                            </option>
                                        ))}
                                </select>
                                <Button type="button" size="sm" variant="outline" onClick={() => setPreviewingPattern(null)}>
                                    Close 3D Preview
                                </Button>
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
                                        activePart="Hull_Main"
                                        readOnly
                                    />
                                </Suspense>
                            </div>
                        ) : (
                            <p className="text-xs text-amber-600">Select a boat model with an active 3D GLB asset to preview.</p>
                        )}
                    </div>
                )}

                {/* Patterns Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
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
                                                <span
                                                    className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                        pat.isActive
                                                            ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                            : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                    }`}
                                                >
                                                    {pat.isActive ? 'Active' : 'Inactive'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex justify-end gap-1">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => setPreviewingPattern(pat)}
                                                        title="Preview on 3D Boat"
                                                        className="h-7 px-2"
                                                    >
                                                        <Eye className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => {
                                                            setErrors({});
                                                            setCompatPattern(pat);
                                                            setCompatBoatIds(pat.compatibleBoatIds);
                                                        }}
                                                        title="Assign Compatible Boat Models"
                                                        className="h-7 px-2"
                                                    >
                                                        <Link2 className="h-3.5 w-3.5" />
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() => openEditDrawer(pat)}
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
                                                                `/admin/design-patterns/${pat.id}/status`,
                                                                { is_active: !pat.isActive },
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
                                                        onClick={() => {
                                                            setDeleteError(null);
                                                            setDeletingPattern(pat);
                                                        }}
                                                        className="h-7 px-2 text-rose-600 dark:text-rose-400"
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
                        currentPage={patterns.current_page}
                        lastPage={patterns.last_page}
                        total={patterns.total}
                        from={patterns.from}
                        to={patterns.to}
                        links={patterns.links}
                    />
                </div>
            </div>

            {/* Add/Edit Pattern Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingPattern ? `Edit Pattern: ${editingPattern.name}` : 'Create Design Pattern'}
                subtitle="Configure pattern template identifier, default colours, colour channels, and preview/mask images."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="pat-name">Pattern Name *</Label>
                            <Input id="pat-name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
                            <InputError message={errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="pat-code">Unique Pattern Code *</Label>
                            <Input
                                id="pat-code"
                                value={form.code}
                                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toLowerCase() }))}
                                placeholder="e.g. wave"
                                required
                            />
                            <InputError message={errors.code} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="pat-renderer">Renderer Type *</Label>
                        <select
                            id="pat-renderer"
                            value={form.renderer_type}
                            onChange={(e) => setForm((p) => ({ ...p, renderer_type: e.target.value === 'uv_mask' ? 'uv_mask' : 'procedural' }))}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="procedural">Curved Hull Procedural Template</option>
                            <option value="uv_mask">Uploaded UV Texture Mask</option>
                        </select>
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                        <div className="space-y-1">
                            <Label className="text-xs">Primary</Label>
                            <Input
                                type="color"
                                value={form.primary_default_color}
                                onChange={(e) => setForm((p) => ({ ...p, primary_default_color: e.target.value.toUpperCase() }))}
                                className="h-9 p-1"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">Secondary</Label>
                            <Input
                                type="color"
                                value={form.secondary_default_color}
                                onChange={(e) => setForm((p) => ({ ...p, secondary_default_color: e.target.value.toUpperCase() }))}
                                className="h-9 p-1"
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">Accent</Label>
                            <Input
                                type="color"
                                value={form.accent_default_color}
                                onChange={(e) => setForm((p) => ({ ...p, accent_default_color: e.target.value.toUpperCase() }))}
                                className="h-9 p-1"
                            />
                        </div>
                    </div>

                    <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
                        <p className="font-semibold text-slate-700 dark:text-slate-200">Customizable Colour Channels</p>
                        <div className="flex gap-4">
                            <label className="flex items-center gap-1.5">
                                <input
                                    type="checkbox"
                                    checked={form.ch_primary}
                                    onChange={(e) => setForm((p) => ({ ...p, ch_primary: e.target.checked }))}
                                />
                                Primary
                            </label>
                            <label className="flex items-center gap-1.5">
                                <input
                                    type="checkbox"
                                    checked={form.ch_secondary}
                                    onChange={(e) => setForm((p) => ({ ...p, ch_secondary: e.target.checked }))}
                                />
                                Secondary
                            </label>
                            <label className="flex items-center gap-1.5">
                                <input
                                    type="checkbox"
                                    checked={form.ch_accent}
                                    onChange={(e) => setForm((p) => ({ ...p, ch_accent: e.target.checked }))}
                                />
                                Accent
                            </label>
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="pat-preview-file">Preview Thumbnail (PNG, JPG, WebP)</Label>
                        <Input
                            id="pat-preview-file"
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, preview_image: e.target.files?.[0] ?? null }))}
                        />
                        <InputError message={errors.preview_image} />
                    </div>

                    {form.renderer_type === 'uv_mask' && (
                        <div className="space-y-1.5">
                            <Label htmlFor="pat-mask-file">
                                <span className="inline-flex items-center gap-1">
                                    <ImagePlus className="h-3.5 w-3.5 text-[#0891B2]" /> Texture Mask PNG/WebP *
                                </span>
                            </Label>
                            <Input
                                id="pat-mask-file"
                                type="file"
                                accept="image/png,image/webp,image/jpeg"
                                onChange={(e: ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, mask_image: e.target.files?.[0] ?? null }))}
                            />
                            <InputError message={errors.mask_image} />
                        </div>
                    )}

                    <div className="space-y-1.5">
                        <Label htmlFor="pat-desc">Description</Label>
                        <textarea
                            id="pat-desc"
                            rows={2}
                            value={form.description}
                            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                            <Label htmlFor="pat-order" className="text-xs">
                                Display Order
                            </Label>
                            <Input
                                id="pat-order"
                                type="number"
                                min={0}
                                value={form.sort_order}
                                onChange={(e) => setForm((p) => ({ ...p, sort_order: Number(e.target.value) || 0 }))}
                            />
                        </div>
                        <div className="flex items-end pb-2">
                            <label className="flex items-center gap-2 text-xs font-medium">
                                <input
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                                />
                                Active Pattern
                            </label>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={submitting} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {editingPattern ? 'Save Pattern' : 'Create Pattern'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            {/* Compatibility Assignment Drawer */}
            <RightDrawer
                open={compatPattern !== null}
                onClose={() => setCompatPattern(null)}
                title={`Compatible Boats: ${compatPattern?.name ?? ''}`}
                subtitle="UV texture patterns validate that the target boat GLB asset includes UV mapping (TEXCOORD_0)."
            >
                <form onSubmit={handleSaveCompatibility} className="space-y-4">
                    <InputError message={errors.compatibility} />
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

                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setCompatPattern(null)}>
                            Cancel
                        </Button>
                        <Button type="submit" className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            Save Compatibility
                        </Button>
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
