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
import { Slider } from '@astryxdesign/core/Slider';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextInput } from '@astryxdesign/core/TextInput';
import { DEFAULT_BOAT_NAME_CONFIG } from '@/config/design-patterns';
import { DEFAULT_FISHING_BOAT_COLORS } from '@/config/fishing-boat-config';
import { getStickerById } from '@/config/sticker-catalog';
import AdminLayout from '@/layouts/admin-layout';
import { AdminStickerBoatOption, AdminStickerRow, PaginatedPayload } from '@/types/admin';
import { type BoatSide } from '@/types/configurator';
import { Head, router } from '@inertiajs/react';
import { Eye, Link2, Loader2, Pencil, Plus, Power, RotateCcw, Search, Sparkles, Sticker, Trash2 } from 'lucide-react';
import { FormEvent, lazy, Suspense, useState } from 'react';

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
                                label="Import Built-In Stickers"
                                size="sm"
                                variant="secondary"
                                icon={<Sparkles className="h-3.5 w-3.5 text-[#0891B2]" />}
                                onClick={() => router.post('/admin/stickers/seed-defaults', {}, { preserveScroll: true })}
                            />
                            <Button
                                label="Upload Sticker"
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
                                label="Search Stickers"
                                startIcon={<Search className="h-4 w-4" />}
                                hasClear
                                value={search}
                                onChange={setSearch}
                                placeholder="Name, code, category..."
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-3">
                            <Selector
                                label="Category"
                                value={category || '__all__'}
                                onChange={(val) => {
                                    const next = !val || val === '__all__' ? '' : val;
                                    setCategory(next);
                                    runQuery({ category: next });
                                }}
                                options={[
                                    { value: '__all__', label: 'All Categories' },
                                    ...categories.map((cat) => ({ value: cat, label: cat })),
                                ]}
                                width="100%"
                            />
                        </div>

                        <div className="sm:col-span-2">
                            <Selector
                                label="Boat Model"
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
                            {(search || category || status || boatFilter) && (
                                <Button
                                    label="Clear Filters"
                                    tooltip="Clear Filters"
                                    size="sm"
                                    variant="secondary"
                                    isIconOnly
                                    icon={<RotateCcw className="h-3.5 w-3.5" />}
                                    onClick={() => {
                                        setSearch('');
                                        setCategory('');
                                        setStatus('');
                                        setBoatFilter('');
                                        router.get('/admin/stickers');
                                    }}
                                />
                            )}
                        </div>
                    </form>
                </Card>

                {/* 3D Placement Test Panel */}
                {testingSticker && (
                    <Card padding={5} elevation="low">
                        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                                    3D Hull Placement Test: {testingSticker.name}
                                </h3>
                                <p className="text-xs text-slate-500 dark:text-slate-400">
                                    Verify curved hull projection, scale, and orientation directly on a 3D fishing boat.
                                </p>
                            </div>
                            <Button label="Close 3D Test" size="sm" variant="secondary" onClick={() => setTestingSticker(null)} />
                        </div>

                        <div className="grid gap-5 lg:grid-cols-12">
                            <div className="h-[360px] w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 lg:col-span-8 dark:border-slate-800">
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
                                            parts={testBoat.parts}
                                            assetScale={testBoat.assetScale}
                                            assetOrientation={testBoat.assetOrientation}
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

                            <div className="min-w-0 space-y-3 text-xs lg:col-span-4">
                                <Selector
                                    label="Boat Model"
                                    size="sm"
                                    value={String(testBoatId)}
                                    onChange={(val) => {
                                        if (val) setTestBoatId(Number(val));
                                    }}
                                    options={boatModels
                                        .filter((b) => b.glbUrl)
                                        .map((b) => ({
                                            value: String(b.id),
                                            label: b.name,
                                        }))}
                                    width="100%"
                                />
                                <Slider
                                    label="Horizontal X"
                                    min={10}
                                    max={90}
                                    value={testPosX}
                                    onChange={(val: number | [number, number]) => {
                                        if (typeof val === 'number') setTestPosX(val);
                                    }}
                                    valueDisplay="text"
                                    formatValue={(v: number) => `${v}%`}
                                    width="100%"
                                />
                                <Slider
                                    label="Vertical Y"
                                    min={15}
                                    max={85}
                                    value={testPosY}
                                    onChange={(val: number | [number, number]) => {
                                        if (typeof val === 'number') setTestPosY(val);
                                    }}
                                    valueDisplay="text"
                                    formatValue={(v: number) => `${v}%`}
                                    width="100%"
                                />
                                <Slider
                                    label="Size"
                                    min={10}
                                    max={75}
                                    value={testScale}
                                    onChange={(val: number | [number, number]) => {
                                        if (typeof val === 'number') setTestScale(val);
                                    }}
                                    valueDisplay="text"
                                    formatValue={(v: number) => `${v}%`}
                                    width="100%"
                                />
                                <Slider
                                    label="Rotation"
                                    min={-180}
                                    max={180}
                                    value={testRot}
                                    onChange={(val: number | [number, number]) => {
                                        if (typeof val === 'number') setTestRot(val);
                                    }}
                                    valueDisplay="text"
                                    formatValue={(v: number) => `${v}°`}
                                    width="100%"
                                />
                                <div className="grid grid-cols-2 gap-2">
                                    <Selector
                                        label="Side"
                                        size="sm"
                                        value={testSide}
                                        onChange={(val) => {
                                            if (val) setTestSide(val as BoatSide);
                                        }}
                                        options={[
                                            { value: 'both', label: 'Both Sides' },
                                            { value: 'left', label: 'Port (Left)' },
                                            { value: 'right', label: 'Starboard (Right)' },
                                        ]}
                                        width="100%"
                                    />
                                    {testingSticker.supportsColorCustomization && (
                                        <div className="space-y-1">
                                            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">Test Tint</span>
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
                    </Card>
                )}

                {/* Stickers Table */}
                <Card padding={0} elevation="low">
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
                                                    <Badge
                                                        variant={st.isActive ? 'success' : 'neutral'}
                                                        icon={
                                                            <StatusDot
                                                                variant={st.isActive ? 'success' : 'neutral'}
                                                                label={st.isActive ? 'Active' : 'Inactive'}
                                                            />
                                                        }
                                                        label={st.isActive ? 'Active' : 'Inactive'}
                                                    />
                                                </td>
                                                <td className="px-4 py-3">
                                                    <div className="flex justify-end gap-1">
                                                        <Button
                                                            label="Test Placement on 3D Boat"
                                                            tooltip="Test Placement on 3D Boat"
                                                            size="sm"
                                                            variant="secondary"
                                                            isIconOnly
                                                            icon={<Eye className="h-3.5 w-3.5" />}
                                                            onClick={() => openPlacementTest(st)}
                                                        />
                                                        <Button
                                                            label="Assign Compatible Boats"
                                                            tooltip="Assign Compatible Boats"
                                                            size="sm"
                                                            variant="secondary"
                                                            isIconOnly
                                                            icon={<Link2 className="h-3.5 w-3.5" />}
                                                            onClick={() => {
                                                                setCompatSticker(st);
                                                                setCompatBoatIds(st.compatibleBoatIds);
                                                            }}
                                                        />
                                                        <Button
                                                            label="Edit Sticker"
                                                            tooltip="Edit Sticker"
                                                            size="sm"
                                                            variant="secondary"
                                                            isIconOnly
                                                            icon={<Pencil className="h-3.5 w-3.5" />}
                                                            onClick={() => openEditDrawer(st)}
                                                        />
                                                        <Button
                                                            label={st.isActive ? 'Deactivate Sticker' : 'Activate Sticker'}
                                                            tooltip={st.isActive ? 'Deactivate Sticker' : 'Activate Sticker'}
                                                            size="sm"
                                                            variant="secondary"
                                                            isIconOnly
                                                            icon={<Power className="h-3.5 w-3.5" />}
                                                            onClick={() =>
                                                                router.patch(
                                                                    `/admin/stickers/${st.id}/status`,
                                                                    { is_active: !st.isActive },
                                                                    { preserveScroll: true },
                                                                )
                                                            }
                                                        />
                                                        <Button
                                                            label="Delete Sticker"
                                                            tooltip="Delete Sticker"
                                                            size="sm"
                                                            variant="destructive"
                                                            isIconOnly
                                                            icon={<Trash2 className="h-3.5 w-3.5" />}
                                                            onClick={() => {
                                                                setDeleteError(null);
                                                                setDeletingSticker(st);
                                                            }}
                                                        />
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
                </Card>
            </div>

            {/* Upload / Edit Sticker Drawer */}
            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingSticker ? `Edit Sticker: ${editingSticker.name}` : 'Upload Sticker'}
                subtitle="Supports transparent PNG and WebP graphics for curved hull placement."
                isDirty={
                    drawerOpen &&
                    (editingSticker
                        ? form.name !== editingSticker.name ||
                          form.code !== editingSticker.code ||
                          form.category !== editingSticker.category ||
                          form.default_scale !== String(editingSticker.defaultScale) ||
                          form.default_rotation !== String(editingSticker.defaultRotation) ||
                          form.supports_color_customization !== editingSticker.supportsColorCustomization ||
                          form.sort_order !== editingSticker.sortOrder ||
                          form.is_active !== editingSticker.isActive ||
                          form.image !== null
                        : form.name !== '' || form.code !== '' || form.image !== null)
                }
                isSubmitting={submitting}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : editingSticker ? 'Save Sticker' : 'Upload Sticker'}
                            type="submit"
                            form="sticker-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="sticker-drawer-form" onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <TextInput
                            label="Sticker Name"
                            isRequired
                            value={form.name}
                            onChange={(value) => setForm((p) => ({ ...p, name: value }))}
                            status={errors.name ? { type: 'error', message: errors.name } : undefined}
                            width="100%"
                        />
                        <TextInput
                            label="Unique Code"
                            isRequired
                            value={form.code}
                            onChange={(value) => setForm((p) => ({ ...p, code: value.toLowerCase() }))}
                            placeholder="e.g. tuna-emblem"
                            status={errors.code ? { type: 'error', message: errors.code } : undefined}
                            width="100%"
                        />
                    </div>

                    <Selector
                        label="Category"
                        isRequired
                        value={form.category}
                        onChange={(val) => val && setForm((p) => ({ ...p, category: val }))}
                        options={categories.map((cat) => ({ value: cat, label: cat }))}
                        status={errors.category ? { type: 'error', message: errors.category } : undefined}
                        width="100%"
                    />

                    <FileInput
                        label="Transparent Sticker Image (PNG / WebP / JPEG)"
                        accept="image/png,image/webp,image/jpeg"
                        value={form.image}
                        onChange={(file) => setForm((p) => ({ ...p, image: Array.isArray(file) ? (file[0] ?? null) : file }))}
                        status={errors.image ? { type: 'error', message: errors.image } : undefined}
                        width="100%"
                    />

                    <div className="grid grid-cols-3 gap-2.5">
                        <NumberInput
                            label="Default Scale"
                            size="sm"
                            step={0.1}
                            min={0.2}
                            max={5}
                            value={Number(form.default_scale) || 1}
                            onChange={(val) => setForm((p) => ({ ...p, default_scale: String(val) }))}
                            width="100%"
                        />
                        <NumberInput
                            label="Rotation (°)"
                            size="sm"
                            min={-180}
                            max={180}
                            isIntegerOnly
                            value={Number(form.default_rotation) || 0}
                            onChange={(val) => setForm((p) => ({ ...p, default_rotation: String(val) }))}
                            width="100%"
                        />
                        <NumberInput
                            label="Order"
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
                            label="Supports colour customization"
                            size="sm"
                            value={form.supports_color_customization}
                            onChange={(checked) => setForm((p) => ({ ...p, supports_color_customization: checked }))}
                        />
                        <CheckboxInput
                            label="Active in sticker catalogue"
                            size="sm"
                            value={form.is_active}
                            onChange={(checked) => setForm((p) => ({ ...p, is_active: checked }))}
                        />
                    </div>
                </form>
            </RightDrawer>

            {/* Compatibility Drawer */}
            <RightDrawer
                open={compatSticker !== null}
                onClose={() => setCompatSticker(null)}
                title={`Compatible Boats: ${compatSticker?.name ?? ''}`}
                subtitle="Select which boat models support this marine decal."
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button label="Save Compatibility" type="submit" form="sticker-compat-form" variant="primary" />
                    </>
                )}
            >
                <form id="sticker-compat-form" onSubmit={handleSaveCompatibility} className="space-y-4">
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
