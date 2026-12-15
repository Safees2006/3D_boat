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
import { AdminColorPartTarget, AdminColorRow, AdminColorSwatchOption, PaginatedPayload } from '@/types/admin';
import { Head, router } from '@inertiajs/react';
import { Check, Palette, Pencil, Plus, Power, RotateCcw, Save, Search, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface AdminColoursIndexProps {
    colors: PaginatedPayload<AdminColorRow>;
    activePalette: AdminColorSwatchOption[];
    boatParts: AdminColorPartTarget[];
    filters: {
        search: string;
        status: string;
    };
}

export default function AdminColoursIndex({ colors, activePalette, boatParts, filters }: AdminColoursIndexProps) {
    const [search, setSearch] = useState(filters.search);
    const [status, setStatus] = useState(filters.status);
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingColor, setEditingColor] = useState<AdminColorRow | null>(null);
    const [deletingColor, setDeletingColor] = useState<AdminColorRow | null>(null);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [form, setForm] = useState({
        name: '',
        code: '',
        hex_code: '#126B9A',
        description: '',
        sort_order: 0,
        is_active: true,
    });

    // Part assignment panel state
    const [selectedPartId, setSelectedPartId] = useState<number>(boatParts[0]?.id ?? 0);
    const selectedPart = boatParts.find((p) => p.id === selectedPartId) ?? null;
    const [assignedIds, setAssignedIds] = useState<number[]>(selectedPart?.assignedColorIds ?? []);
    const [allowCustomHex, setAllowCustomHex] = useState<boolean>(selectedPart?.allowCustomHex ?? true);
    const [savingAssignment, setSavingAssignment] = useState(false);

    const handleSelectPart = (partId: number) => {
        setSelectedPartId(partId);
        const found = boatParts.find((p) => p.id === partId);
        setAssignedIds(found?.assignedColorIds ?? []);
        setAllowCustomHex(found?.allowCustomHex ?? true);
    };

    const toggleAssignedColor = (colorId: number) => {
        setAssignedIds((prev) => (prev.includes(colorId) ? prev.filter((id) => id !== colorId) : [...prev, colorId]));
    };

    const handleSavePartAssignment = (e: FormEvent) => {
        e.preventDefault();
        if (!selectedPart) return;
        router.post(
            '/admin/colours/assign-part',
            {
                boat_part_id: selectedPart.id,
                color_ids: assignedIds,
                allow_custom_hex: allowCustomHex,
            },
            {
                preserveScroll: true,
                onStart: () => setSavingAssignment(true),
                onFinish: () => setSavingAssignment(false),
            },
        );
    };

    const runQuery = (overrides?: Partial<typeof filters>) => {
        const merged = { search, status, ...overrides };
        router.get(
            '/admin/colours',
            {
                search: merged.search || undefined,
                status: merged.status || undefined,
            },
            { preserveState: true },
        );
    };

    const openCreateDrawer = () => {
        setErrors({});
        setEditingColor(null);
        setForm({
            name: '',
            code: '',
            hex_code: '#126B9A',
            description: '',
            sort_order: colors.total + 1,
            is_active: true,
        });
        setDrawerOpen(true);
    };

    const openEditDrawer = (color: AdminColorRow) => {
        setErrors({});
        setEditingColor(color);
        setForm({
            name: color.name,
            code: color.code,
            hex_code: color.hexCode,
            description: color.description ?? '',
            sort_order: color.sortOrder,
            is_active: color.isActive,
        });
        setDrawerOpen(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        const url = editingColor ? `/admin/colours/${editingColor.id}` : '/admin/colours';
        const method = editingColor ? 'patch' : 'post';

        router[method](url, form, {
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

    return (
        <AdminLayout
            title="Colours"
            breadcrumbs={[
                { title: 'Main Menu', href: '/admin/dashboard' },
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: 'Colours', href: '/admin/colours' },
            ]}
        >
            <Head title="Colour Catalogue — BoatCraft Admin" />

            <div className="space-y-5">
                <PageHeader
                    title="Marine Colour Catalogue"
                    description="Manage reusable gelcoat & hull colours, assign compatible palettes to customizable boat parts, and configure HEX picker permissions."
                    actions={
                        <Button type="button" onClick={openCreateDrawer} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            <Plus className="mr-1.5 h-4 w-4" />
                            Add Colour
                        </Button>
                    }
                />

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Global Colour Palette Table */}
                    <div className="space-y-4 lg:col-span-7">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                runQuery();
                            }}
                            className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900"
                        >
                            <div className="flex-1 space-y-1">
                                <Label htmlFor="clr-search" className="text-xs text-slate-600 dark:text-slate-300">
                                    Search Colours (Name, Code, HEX)
                                </Label>
                                <div className="relative">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <Input
                                        id="clr-search"
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        placeholder="e.g. Ocean Blue, #126B9A..."
                                        className="pl-9 dark:border-slate-700 dark:bg-slate-950"
                                    />
                                </div>
                            </div>
                            <div className="w-full space-y-1 sm:w-40">
                                <Label htmlFor="clr-status" className="text-xs text-slate-600 dark:text-slate-300">
                                    Status
                                </Label>
                                <select
                                    id="clr-status"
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
                            <div className="flex items-center gap-2">
                                <Button type="submit" size="sm" className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                                    Apply
                                </Button>
                                {(search || status) && (
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                            setSearch('');
                                            setStatus('');
                                            router.get('/admin/colours');
                                        }}
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                    </Button>
                                )}
                            </div>
                        </form>

                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
                            {colors.data.length === 0 ? (
                                <EmptyState
                                    icon={Palette}
                                    title="No Colours Defined"
                                    description="Create reusable marine hull and trim colours for your fishing boat configurators."
                                    action={
                                        <Button
                                            type="button"
                                            size="sm"
                                            onClick={openCreateDrawer}
                                            className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                        >
                                            <Plus className="mr-1.5 h-3.5 w-3.5" />
                                            Add Colour
                                        </Button>
                                    }
                                />
                            ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left text-sm">
                                        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/60 dark:text-slate-300">
                                            <tr>
                                                <th className="px-4 py-3">Colour</th>
                                                <th className="px-4 py-3">Code / HEX</th>
                                                <th className="px-4 py-3">Parts</th>
                                                <th className="px-4 py-3">Status</th>
                                                <th className="px-4 py-3 text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                            {colors.data.map((clr) => (
                                                <tr key={clr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                                    <td className="px-4 py-3">
                                                        <div className="flex items-center gap-3">
                                                            <span
                                                                className="h-8 w-8 shrink-0 rounded-lg border border-slate-300 shadow-2xs dark:border-slate-700"
                                                                style={{ backgroundColor: clr.hexCode }}
                                                            />
                                                            <div className="min-w-0">
                                                                <p className="font-semibold text-slate-900 dark:text-white">{clr.name}</p>
                                                                {clr.description && (
                                                                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                                                        {clr.description}
                                                                    </p>
                                                                )}
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs">
                                                        <p className="font-semibold text-slate-800 dark:text-slate-200">{clr.code}</p>
                                                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{clr.hexCode}</p>
                                                    </td>
                                                    <td className="px-4 py-3 text-xs font-medium text-slate-700 tabular-nums dark:text-slate-300">
                                                        {clr.boatPartsCount}
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <span
                                                            className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                                                                clr.isActive
                                                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                                                    : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                                                            }`}
                                                        >
                                                            {clr.isActive ? 'Active' : 'Inactive'}
                                                        </span>
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex justify-end gap-1">
                                                            <Button
                                                                type="button"
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => openEditDrawer(clr)}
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
                                                                        `/admin/colours/${clr.id}/status`,
                                                                        { is_active: !clr.isActive },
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
                                                                    setDeletingColor(clr);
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
                                currentPage={colors.current_page}
                                lastPage={colors.last_page}
                                total={colors.total}
                                from={colors.from}
                                to={colors.to}
                                links={colors.links}
                            />
                        </div>
                    </div>

                    {/* Part Colour Assignment Panel */}
                    <div className="lg:col-span-5">
                        <form
                            onSubmit={handleSavePartAssignment}
                            className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
                        >
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Assign Colours to Boat Part</h3>
                                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                                    Control which global swatches and custom HEX freedom apply to each boat part.
                                </p>
                            </div>

                            {boatParts.length === 0 ? (
                                <p className="rounded-lg border border-dashed border-slate-200 p-4 text-xs text-slate-500 dark:border-slate-800">
                                    Map customizable parts on a 3D asset first under Customizable Parts.
                                </p>
                            ) : (
                                <>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="assign-part" className="text-xs">
                                            Target Boat Part
                                        </Label>
                                        <select
                                            id="assign-part"
                                            value={selectedPartId}
                                            onChange={(e) => handleSelectPart(Number(e.target.value))}
                                            className="h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                                        >
                                            {boatParts.map((part) => (
                                                <option key={part.id} value={part.id}>
                                                    {part.boatModelName} (v{part.assetVersion}) — {part.displayName} [{part.partKey}]
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-xs">Compatible Active Colours ({assignedIds.length} selected)</Label>
                                        <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto pr-1">
                                            {activePalette.map((swatch) => {
                                                const active = assignedIds.includes(swatch.id);
                                                return (
                                                    <button
                                                        key={swatch.id}
                                                        type="button"
                                                        onClick={() => toggleAssignedColor(swatch.id)}
                                                        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition ${
                                                            active
                                                                ? 'border-[#0891B2] bg-[#0891B2]/10 font-semibold text-[#092D40] dark:text-sky-200'
                                                                : 'border-slate-200 hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800/50'
                                                        }`}
                                                    >
                                                        <span className="flex min-w-0 items-center gap-2">
                                                            <span
                                                                className="h-4 w-4 shrink-0 rounded border border-slate-300"
                                                                style={{ backgroundColor: swatch.hexCode }}
                                                            />
                                                            <span className="truncate">{swatch.name}</span>
                                                        </span>
                                                        {active && <Check className="h-3.5 w-3.5 shrink-0 text-[#0891B2]" />}
                                                    </button>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                                        <input type="checkbox" checked={allowCustomHex} onChange={(e) => setAllowCustomHex(e.target.checked)} />
                                        Allow custom HEX colour selection for this part
                                    </label>

                                    <Button
                                        type="submit"
                                        disabled={savingAssignment}
                                        className="w-full bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]"
                                    >
                                        <Save className="mr-1.5 h-3.5 w-3.5" />
                                        {savingAssignment ? 'Saving Assignment...' : 'Save Part Colour Rules'}
                                    </Button>
                                </>
                            )}
                        </form>
                    </div>
                </div>
            </div>

            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingColor ? `Edit Colour: ${editingColor.name}` : 'Add Global Marine Colour'}
                subtitle="Editing a global colour updates future options without modifying historical submitted boat requests."
            >
                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="clr-name">Colour Name *</Label>
                            <Input
                                id="clr-name"
                                value={form.name}
                                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                                placeholder="e.g. Ocean Blue"
                                required
                            />
                            <InputError message={errors.name} />
                        </div>
                        <div className="space-y-1.5">
                            <Label htmlFor="clr-code">Unique Code *</Label>
                            <Input
                                id="clr-code"
                                value={form.code}
                                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                                placeholder="e.g. OCEAN-BLUE"
                                required
                            />
                            <InputError message={errors.code} />
                        </div>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="clr-hex">HEX Value *</Label>
                        <div className="flex items-center gap-3">
                            <input
                                type="color"
                                value={form.hex_code}
                                onChange={(e) => setForm((p) => ({ ...p, hex_code: e.target.value.toUpperCase() }))}
                                className="h-10 w-14 cursor-pointer rounded border border-slate-200"
                            />
                            <Input
                                id="clr-hex"
                                value={form.hex_code}
                                onChange={(e) => setForm((p) => ({ ...p, hex_code: e.target.value.toUpperCase() }))}
                                className="font-mono"
                                required
                            />
                        </div>
                        <InputError message={errors.hex_code} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="clr-desc">Description</Label>
                        <textarea
                            id="clr-desc"
                            rows={2}
                            value={form.description}
                            onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="clr-order">Display Order</Label>
                            <Input
                                id="clr-order"
                                type="number"
                                min={0}
                                value={form.sort_order}
                                onChange={(e) => setForm((p) => ({ ...p, sort_order: Number(e.target.value) || 0 }))}
                            />
                        </div>
                        <div className="flex items-end pb-2">
                            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                                <input
                                    type="checkbox"
                                    checked={form.is_active}
                                    onChange={(e) => setForm((p) => ({ ...p, is_active: e.target.checked }))}
                                />
                                Active in palette
                            </label>
                        </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-2">
                        <Button type="button" variant="outline" onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </Button>
                        <Button type="submit" disabled={submitting} className="bg-[#092D40] text-white hover:bg-[#126B9A] dark:bg-[#0891B2]">
                            {editingColor ? 'Save Colour' : 'Create Colour'}
                        </Button>
                    </div>
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deletingColor !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeletingColor(null);
                        setDeleteError(null);
                    }
                }}
                title={`Delete "${deletingColor?.name ?? ''}"?`}
                description={deleteError ? deleteError : 'Colours still assigned to boat parts cannot be deleted until unassigned or deactivated.'}
                confirmLabel="Delete Colour"
                variant="danger"
                onConfirm={() => {
                    if (!deletingColor) return;
                    router.delete(`/admin/colours/${deletingColor.id}`, {
                        preserveScroll: true,
                        onSuccess: () => setDeletingColor(null),
                        onError: (errs) => setDeleteError(errs.color ?? 'Unable to delete assigned colour.'),
                    });
                }}
            />
        </AdminLayout>
    );
}
