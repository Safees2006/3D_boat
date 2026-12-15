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
import { getStickerById } from '@/config/sticker-catalog';
import AdminLayout from '@/layouts/admin-layout';
import { AdminStickerBoatOption, AdminStickerRow, PaginatedPayload } from '@/types/admin';
import { type BoatSide } from '@/types/configurator';
import { Head, router } from '@inertiajs/react';
import { Eye, ImagePlus, Link2, Loader2, Pencil, Plus, Power, RotateCcw, Search, Sparkles, Sticker, Trash2 } from 'lucide-react';
import { ChangeEvent, FormEvent, lazy, Suspense, useState } from 'react';

const LazyBoatCanvasViewer = lazy(() => import('@/components/configurator/BoatCanvasViewer').then((mod) => ({ default: mod.BoatCanvasViewer })));

interface AdminStickersIndexProps {
    stickers: PaginatedPayload<AdminStickerRow>;
    categories: string[];
    boatModels: AdminStickerBoatOption[];
    filters: {
        search: string;
        category: string;
        status: string;
        boat_model_id: string;
    };
}

export default function AdminStickersIndex({ stickers, categories, boatModels, filters }: AdminStickersIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [category, setCategory] = useState(filters.category);
    const [status, setStatus] = useState(filters.status);
    const [boatFilter, setBoatFilter] = useState(filters.boat_model_id);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingSticker, setEditingSticker] = useState<AdminStickerRow | null>(null);
    const [compatSticker, setCompatSticker] = useState<AdminStickerRow | null>(null);
    const [compatBoatIds, setCompatBoatIds] = useState<number[]>([]);
    const [deletingSticker, setDeletingSticker] = useState<AdminStickerRow | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // 3D placement test sandbox state
    const [testingSticker, setTestingSticker] = useState<AdminStickerRow | null>(null);
    const [testBoatId, setTestBoatId] = useState<number>(boatModels.find((b) => b.glbUrl)?.id ?? 0);
    const [testPosX, setTestPosX] = useState(55);
    const [testPosY, setTestPosY] = useState(50);
    const [testScale, setTestScale] = useState(32);
    const [testRot, setTestRot] = useState(0);
    const [testColor, setTestColor] = useState('#FFFFFF');
    const [testSide, setTestSide] = useState<BoatSide>('both');

    const [form, setForm] = useState<{
        name: string;
        code: string;
        category: string;
        default_scale: string;
        default_rotation: string;
        supports_color_customization: boolean;
        sort_order: number;
        is_active: boolean;
        image: File | null;
    }>({
        name: '',
        code: '',
        category: categories[0] ?? 'Marine symbols',
        default_scale: '1.0',
        default_rotation: '0',
        supports_color_customization: false,
        sort_order: 0,
        is_active: true,
        image: null,
    });

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = {
            search,
            category,
            status,
            boat_model_id: boatFilter,
            ...overrides,
        };

        router.get(
            '/admin/stickers',
            {
                search: merged.search || undefined,
                category: merged.category || undefined,
                status: merged.status || undefined,
                boat_model_id: merged.boat_model_id || undefined,
            },
            { preserveState: true },
        );
    };

    const openCreateDrawer = () => {
        setErrors({});
        setEditingSticker(null);
        setForm({
            name: '',
            code: '',
            category: categories[0] ?? 'Marine symbols',
            default_scale: '1.0',
            default_rotation: '0',
            supports_color_customization: false,
            sort_order: stickers.total + 1,
            is_active: true,
            image: null,
        });
        setDrawerOpen(true);
    };

    const openEditDrawer = (st: AdminStickerRow) => {
        setErrors({});
        setEditingSticker(st);
        setForm({
            name: st.name,
            code: st.code,
            category: st.category,
            default_scale: String(st.defaultScale),
            default_rotation: String(st.defaultRotation),
            supports_color_customization: st.supportsColorCustomization,
            sort_order: st.sortOrder,
            is_active: st.isActive,
            image: null,
        });
        setDrawerOpen(true);
    };

    const openPlacementTest = (st: AdminStickerRow) => {
        setTestingSticker(st);
        setTestScale(Math.round(st.defaultScale * 28));
        setTestRot(st.defaultRotation);
        setTestColor(getStickerById(st.code)?.defaultColor ?? '#FFFFFF');
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();

        const payload = new FormData();
        payload.append('name', form.name);
        payload.append('code', form.code);
        payload.append('category', form.category);
        payload.append('default_scale', form.default_scale || '1');
        payload.append('default_rotation', form.default_rotation || '0');
        payload.append('supports_color_customization', form.supports_color_customization ? '1' : '0');
        payload.append('sort_order', String(form.sort_order));
        payload.append('is_active', form.is_active ? '1' : '0');
        if (form.image) payload.append('image', form.image);

        const targetUrl = editingSticker ? `/admin/stickers/${editingSticker.id}` : '/admin/stickers';
        if (editingSticker) payload.append('_method', 'patch');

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
        if (!compatSticker) return;

        router.post(
            `/admin/stickers/${compatSticker.id}/compatibility`,
            {
                entries: compatBoatIds.map((id) => ({ boat_model_id: id, boat_model_asset_id: null })),
            },
            {
                preserveScroll: true,
                onSuccess: () => setCompatSticker(null),
            },
        );
    };

    const testBoat = boatModels.find((b) => b.id === testBoatId) ?? null;

    return (
        <AdminLayout
            title="Stickers"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: 'Stickers', href: '/admin/stickers' },
            ]}
        >
            <Head title="Stickers Catalogue — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title="Sticker Catalogue"
                    description="Upload transparent marine stickers, import built-in fishing graphics, test placement on the 3D boat hull, and manage model compatibility."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => router.post('/admin/stickers/seed-defaults', {}, { preserveScroll: true })}
                            >
                                <Sparkles className="mr-1.5 h-3.5 w-3.5 text-[#0891B2]" />
                                Import Built-In Stickers
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                onClick={openCreateDrawer}
                                className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                            >
                                <Plus className="mr-1.5 h-3.5 w-3.5" />
                                Upload Sticker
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
                        <Label htmlFor="st-search" className="text-xs">
                            Search Stickers
                        </Label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                            <Input
                                id="st-search"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                placeholder="Name, code, category..."
                                className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                            />
                        </div>
                    </div>

                    <div className="space-y-1 sm:col-span-3">
                        <Label htmlFor="st-cat" className="text-xs">
                            Category
                        </Label>
                        <select
                            id="st-cat"
                            value={category}
                            onChange={(e) => {
                                setCategory(e.target.value);
                                runQuery({ category: e.target.value });
                            }}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            <option value="">All Categories</option>
                            {categories.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div className="space-y-1 sm:col-span-2">
                        <Label htmlFor="st-boat" className="text-xs">
                            Boat Model
                        </Label>
                        <select
                            id="st-boat"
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
                        <Label htmlFor="st-status" className="text-xs">
                            Status
                        </Label>
                        <select
                            id="st-status"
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
                        {(search || category || status || boatFilter) && (
                            <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() => {
                                    setSearch('');
                                    setCategory('');
                                    setStatus('');
                                    setBoatFilter('');
                                    router.get('/admin/stickers');
                                }}
                            >
                                <RotateCcw className="h-3.5 w-3.5" />
                            </Button>
                        )}
                    </div>
                </form>

                {/* 3D Placement Test Panel */}
                {testingSticker && (
                    <div className="rounded-xl border border-[#0891B2]/40 bg-white p-5 shadow-xs dark:border-sky-800 dark:bg-slate-900">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    3D Hull Placement Test: {testingSticker.name}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Verify curved hull projection, scale, and orientation directly on a 3D fishing boat.
                                </p>
                            </div>
                            <Button type="button" size="sm" variant="outline" onClick={() => setTestingSticker(null)}>
                                Close 3D Test
                            </Button>
                        </div>

                        <div className="grid gap-5 lg:grid-cols-12">
                            <div className="h-[360px] overflow-hidden rounded-xl border border-slate-200 lg:col-span-8 dark:border-slate-800">
                                {testBoat?.glbUrl ? (
                                    <Suspense
                                        fallback={
                                            <div className="flex h-full items-center justify-center bg-slate-900 text-white">
                                                <Loader2 className="h-6 w-6 animate-spin text-sky-400" />
                                            </div>
                                        }
                                    >
                                        <LazyBoatCanvasViewer
                                            modelUrl={testBoat.glbUrl}
                                            modelName={testBoat.name}
                                            colors={DEFAULT_FISHING_BOAT_COLORS}
                                            patternId="classic_stripe"
                                            boatName={DEFAULT_BOAT_NAME_CONFIG}
                                            stickers={[
                                                {
                                                    id: 'admin-test-sticker',
                                                    stickerId: testingSticker.code,
                                                    imageUrl: testingSticker.imageUrl,
                                                    color: testColor,
                                                    positionX: testPosX,
                                                    positionY: testPosY,
                                                    size: testScale,
                                                    rotation: testRot,
                                                    side: testSide,
                                                },
                                            ]}
                                            customLogo={null}
                                            customLogoImage={null}
                                            activePart="Hull_Main"
                                            readOnly
                                        />
                                    </Suspense>
                                ) : (
                                    <div className="flex h-full items-center justify-center text-xs text-slate-500">
                                        Select a boat model with a 3D GLB asset.
                                    </div>
                                )}
                            </div>

                            <div className="space-y-3 text-xs lg:col-span-4">
                                <div className="space-y-1">
                                    <Label className="text-xs">Boat Model</Label>
                                    <select
                                        value={testBoatId}
                                        onChange={(e) => setTestBoatId(Number(e.target.value))}
                                        className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                                    >
                                        {boatModels
                                            .filter((b) => b.glbUrl)
                                            .map((b) => (
                                                <option key={b.id} value={b.id}>
                                                    {b.name}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Horizontal X: {testPosX}%</Label>
                                    <input
                                        type="range"
                                        min={10}
                                        max={90}
                                        value={testPosX}
                                        onChange={(e) => setTestPosX(Number(e.target.value))}
                                        className="w-full"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Vertical Y: {testPosY}%</Label>
                                    <input
                                        type="range"
                                        min={15}
                                        max={85}
                                        value={testPosY}
                                        onChange={(e) => setTestPosY(Number(e.target.value))}
                                        className="w-full"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Size: {testScale}%</Label>
                                    <input
                                        type="range"
                                        min={10}
                                        max={75}
                                        value={testScale}
                                        onChange={(e) => setTestScale(Number(e.target.value))}
                                        className="w-full"
                                    />
                                </div>
                                <div className="space-y-1">
                                    <Label className="text-xs">Rotation: {testRot}°</Label>
                                    <input
                                        type="range"
                                        min={-180}
                                        max={180}
                                        value={testRot}
                                        onChange={(e) => setTestRot(Number(e.target.value))}
                                        className="w-full"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div className="space-y-1">
                                        <Label className="text-xs">Side</Label>
                                        <select
                                            value={testSide}
                                            onChange={(e) => setTestSide(e.target.value as BoatSide)}
                                            className="h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs dark:border-slate-700 dark:bg-slate-950"
                                        >
                                            <option value="both">Both Sides</option>
                                            <option value="left">Port (Left)</option>
                                            <option value="right">Starboard (Right)</option>
                                        </select>
                                    </div>
                                    {testingSticker.supportsColorCustomization && (
                                        <div className="space-y-1">
                                            <Label className="text-xs">Test Tint</Label>
                                            <label
                                                className="flex h-8 cursor-pointer items-center gap-2 rounded-md border border-slate-200 bg-white px-2 dark:border-slate-700 dark:bg-slate-950"
                                                title="Choose sticker test tint"
                                            >
                                                <span
                                                    className="h-5 w-5 shrink-0 rounded border border-slate-300 dark:border-slate-600"
                                                    style={{ backgroundColor: testColor }}
                                                />
                                                <span className="font-mono text-[11px] font-medium text-slate-700 uppercase dark:text-slate-200">
                                                    {testColor}
                                                </span>
                                                <input
                                                    type="color"
                                                    value={testColor}
                                                    onChange={(e) => setTestColor(e.target.value.toUpperCase())}
                                                    className="sr-only"
                                                />
                                            </label>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Stickers Table */}
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                    {stickers.data.length === 0 ? (
                        <EmptyState
                            icon={Sticker}
                            title="No Stickers Found"
                            description="Upload custom transparent stickers or import the 12 built-in Sri Lankan fishing boat decals."
                        />
                    ) : (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-sm">
                                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                    <tr>
                                        <th className="px-4 py-3">Sticker</th>
                                        <th className="px-4 py-3">Category</th>
                                        <th className="px-4 py-3">Scale / Rotation</th>
                                        <th className="px-4 py-3">Compatible Boats</th>
                                        <th className="px-4 py-3">Status</th>
                                        <th className="px-4 py-3 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {stickers.data.map((st) => {
                                        const builtIn = getStickerById(st.code);
                                        return (
                                            <tr key={st.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-3">
                                                        <div
                                                            className={`flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-200 p-1.5 dark:border-slate-700 ${
                                                                !st.imageUrl && builtIn ? 'bg-[#092D40]' : 'bg-slate-100 dark:bg-slate-800'
                                                            }`}
                                                        >
                                                            {st.imageUrl ? (
                                                                <img src={st.imageUrl} alt={st.name} className="h-full w-full object-contain" />
                                                            ) : builtIn ? (
                                                                <svg
                                                                    viewBox={builtIn.viewBox}
                                                                    className="h-full w-full"
                                                                    style={{ color: builtIn.defaultColor }}
                                                                    dangerouslySetInnerHTML={{ __html: builtIn.svgMarkup }}
                                                                />
                                                            ) : (
                                                                <Sticker className="h-5 w-5 text-slate-400" />
                                                            )}
                                                        </div>
                                                        <div>
                                                            <p className="font-semibold text-slate-900 dark:text-white">{st.name}</p>
                                                            <p className="font-mono text-[11px] text-[#126B9A] dark:text-sky-400">{st.code}</p>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{st.category}</td>
                                                <td className="px-4 py-3 text-xs text-slate-600 tabular-nums dark:text-slate-300">
                                                    {st.defaultScale}x · {st.defaultRotation}°
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">{st.boatModelsCount} boat(s)</td>
                                                <td className="px-4 py-3">
                                                    <span
                                                        className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                            st.isActive
                                                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                        }`}
                                                    >
                                                        {st.isActive ? 'Active' : 'Inactive'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex justify-end gap-1">
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => openPlacementTest(st)}
                                                            title="Test Placement on 3D Boat"
                                                            className="h-7 px-2"
                                                        >
                                                            <Eye className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                setCompatSticker(st);
                                                                setCompatBoatIds(st.compatibleBoatIds);
                                                            }}
                                                            title="Assign Compatible Boats"
                                                            className="h-7 px-2"
                                                        >
                                                            <Link2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => openEditDrawer(st)}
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
                                                                    `/admin/stickers/${st.id}/status`,
                                                                    { is_active: !st.isActive },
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
                                                                setDeletingSticker(st);
                                                            }}
                                                            className="h-7 px-2 text-rose-600 dark:text-rose-400"
                                                        >
                                                            <Trash2 className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                    <AdminPagination
                        currentPage={stickers.current_page}
                        lastPage={stickers.last_page}
                        total={stickers.total}
                        from={stickers.from}
                        to={stickers.to}
                        links={stickers.links}
                    />
                </div>
            </div>

            {/* Upload / Edit Sticker Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingSticker ? `Edit Sticker: ${editingSticker.name}` : 'Upload Sticker'}
                subtitle="Supports transparent PNG and WebP graphics for curved hull placement."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="st-f-name">Sticker Name *</Label>
                            <Input id="st-f-name" value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
                            <InputError message={errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="st-f-code">Unique Code *</Label>
                            <Input
                                id="st-f-code"
                                value={form.code}
                                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toLowerCase() }))}
                                placeholder="e.g. tuna-emblem"
                                required
                            />
                            <InputError message={errors.code} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="st-f-cat">Category *</Label>
                        <select
                            id="st-f-cat"
                            value={form.category}
                            onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        >
                            {categories.map((cat) => (
                                <option key={cat} value={cat}>
                                    {cat}
                                </option>
                            ))}
                        </select>
                        <InputError message={errors.category} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="st-f-img">
                            <span className="inline-flex items-center gap-1">
                                <ImagePlus className="h-3.5 w-3.5 text-[#0891B2]" /> Transparent Sticker Image (PNG / WebP / JPEG)
                            </span>
                        </Label>
                        <Input
                            id="st-f-img"
                            type="file"
                            accept="image/png,image/webp,image/jpeg"
                            onChange={(e: ChangeEvent<HTMLInputElement>) => setForm((p) => ({ ...p, image: e.target.files?.[0] ?? null }))}
                        />
                        <InputError message={errors.image} />
                    </div>

                    <div className="grid grid-cols-3 gap-2.5">
                        <div className="space-y-1">
                            <Label className="text-xs">Default Scale</Label>
                            <Input
                                type="number"
                                step="0.1"
                                min="0.2"
                                max="5"
                                value={form.default_scale}
                                onChange={(e) => setForm((p) => ({ ...p, default_scale: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">Rotation (°)</Label>
                            <Input
                                type="number"
                                min="-180"
                                max="180"
                                value={form.default_rotation}
                                onChange={(e) => setForm((p) => ({ ...p, default_rotation: e.target.value }))}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label className="text-xs">Order</Label>
                            <Input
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
                                checked={form.supports_color_customization}
                                onChange={(e) => setForm((p) => ({ ...p, supports_color_customization: e.target.checked }))}
                            />
                            Supports colour customization
                        </label>
                        <label className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                checked={form.is_active}
                                onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                            />
                            Active in sticker catalogue
                        </label>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={submitting} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {editingSticker ? 'Save Sticker' : 'Upload Sticker'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            {/* Compatibility Drawer */}
            <RightDrawer
                open={compatSticker !== null}
                onClose={() => setCompatSticker(null)}
                title={`Compatible Boats: ${compatSticker?.name ?? ''}`}
                subtitle="Select which boat models support this marine decal."
            >
                <form onSubmit={handleSaveCompatibility} className="space-y-4">
                    <div className="space-y-2">
                        {boatModels.map((boat) => {
                            const checked = compatBoatIds.includes(boat.id);
                            return (
                                <label
                                    key={boat.id}
                                    className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2.5 text-xs dark:border-slate-800"
                                >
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
                                    <span className="font-mono text-[11px] text-slate-400">({boat.modelNumber})</span>
                                </label>
                            );
                        })}
                    </div>
                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="outline" onClick={() => setCompatSticker(null)}>
                            Cancel
                        </Button>
                        <Button type="submit" className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            Save Compatibility
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deletingSticker !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingSticker(null);
                        setDeleteError(null);
                    }
                }}
                title={`Delete "${deletingSticker?.name ?? ''}"?`}
                description={
                    deleteError
                        ? deleteError
                        : 'Stickers referenced by submitted customization requests are protected and must be deactivated instead.'
                }
                confirmLabel="Delete Sticker"
                variant="danger"
                onConfirm={() => {
                    if (!deletingSticker) return;
                    router.delete(`/admin/stickers/${deletingSticker.id}`, {
                        preserveScroll: true,
                        onSuccess: () => setDeletingSticker(null),
                        onError: (errs) => setDeleteError(errs.sticker ?? 'Unable to delete referenced sticker.'),
                    });
                }}
            />
        </AdminLayout>
    );
}
