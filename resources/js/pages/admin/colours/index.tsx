import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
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
                        <Button
                            label="Add Colour"
                            variant="primary"
                            icon={<Plus className="h-4 w-4" />}
                            onClick={openCreateDrawer}
                        />
                    }
                />

                <div className="grid gap-6 lg:grid-cols-12">
                    {/* Global Colour Palette Table */}
                    <div className="min-w-0 space-y-4 lg:col-span-7">
                        <Card padding={4} elevation="low">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    runQuery();
                                }}
                                className="flex flex-col gap-3 sm:flex-row sm:items-end"
                            >
                                <div className="flex-1">
                                    <TextInput
                                        label="Search Colours (Name, Code, HEX)"
                                        startIcon={<Search className="h-4 w-4" />}
                                        hasClear
                                        value={search}
                                        onChange={setSearch}
                                        placeholder="e.g. Ocean Blue, #126B9A..."
                                        width="100%"
                                    />
                                </div>
                                <div className="w-full sm:w-40">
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
                                <div className="flex items-center gap-2">
                                    <Button label="Apply" type="submit" size="sm" variant="primary" />
                                    {(search || status) && (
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
                                                router.get('/admin/colours');
                                            }}
                                        />
                                    )}
                                </div>
                            </form>
                        </Card>

                        <Card padding={0} elevation="low">
                            {colors.data.length === 0 ? (
                                <EmptyState
                                    icon={Palette}
                                    title="No Colours Defined"
                                    description="Create reusable marine hull and trim colours for your fishing boat configurators."
                                    action={
                                        <Button
                                            label="Add Colour"
                                            size="sm"
                                            variant="primary"
                                            icon={<Plus className="h-3.5 w-3.5" />}
                                            onClick={openCreateDrawer}
                                        />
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
                                                        <Badge
                                                            variant={clr.isActive ? 'success' : 'neutral'}
                                                            icon={
                                                                <StatusDot
                                                                    variant={clr.isActive ? 'success' : 'neutral'}
                                                                    label={clr.isActive ? 'Active' : 'Inactive'}
                                                                />
                                                            }
                                                            label={clr.isActive ? 'Active' : 'Inactive'}
                                                        />
                                                    </td>
                                                    <td className="px-4 py-3">
                                                        <div className="flex justify-end gap-1">
                                                            <Button
                                                                label="Edit Colour"
                                                                tooltip="Edit Colour"
                                                                size="sm"
                                                                variant="secondary"
                                                                isIconOnly
                                                                icon={<Pencil className="h-3.5 w-3.5" />}
                                                                onClick={() => openEditDrawer(clr)}
                                                            />
                                                            <Button
                                                                label={clr.isActive ? 'Deactivate Colour' : 'Activate Colour'}
                                                                tooltip={clr.isActive ? 'Deactivate Colour' : 'Activate Colour'}
                                                                size="sm"
                                                                variant="secondary"
                                                                isIconOnly
                                                                icon={<Power className="h-3.5 w-3.5" />}
                                                                onClick={() =>
                                                                    router.patch(
                                                                        `/admin/colours/${clr.id}/status`,
                                                                        { is_active: !clr.isActive },
                                                                        { preserveScroll: true },
                                                                    )
                                                                }
                                                            />
                                                            <Button
                                                                label="Delete Colour"
                                                                tooltip="Delete Colour"
                                                                size="sm"
                                                                variant="destructive"
                                                                isIconOnly
                                                                icon={<Trash2 className="h-3.5 w-3.5" />}
                                                                onClick={() => {
                                                                    setDeleteError(null);
                                                                    setDeletingColor(clr);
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
                                currentPage={colors.current_page}
                                lastPage={colors.last_page}
                                total={colors.total}
                                from={colors.from}
                                to={colors.to}
                                links={colors.links}
                            />
                        </Card>
                    </div>

                    {/* Part Colour Assignment Panel */}
                    <div className="min-w-0 lg:col-span-5">
                        <Card width="100%" padding={5} elevation="low">
                            <form onSubmit={handleSavePartAssignment} className="space-y-4">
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
                                    <Selector
                                        label="Target Boat Part"
                                        hasSearch
                                        value={String(selectedPartId)}
                                        onChange={(val) => {
                                            if (val) handleSelectPart(Number(val));
                                        }}
                                        options={boatParts.map((part) => ({
                                            value: String(part.id),
                                            label: `${part.boatModelName} (v${part.assetVersion}) — ${part.displayName} [${part.partKey}]`,
                                        }))}
                                        width="100%"
                                    />

                                    <div className="space-y-2">
                                        <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                                            Compatible Active Colours ({assignedIds.length} selected)
                                        </span>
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

                                    <CheckboxInput
                                        label="Allow custom HEX colour selection for this part"
                                        size="sm"
                                        value={allowCustomHex}
                                        onChange={setAllowCustomHex}
                                    />

                                    <Button
                                        label={savingAssignment ? 'Saving Assignment...' : 'Save Part Colour Rules'}
                                        type="submit"
                                        variant="primary"
                                        width="100%"
                                        isLoading={savingAssignment}
                                        icon={<Save className="h-3.5 w-3.5" />}
                                    />
                                </>
                            )}
                        </form>
                        </Card>
                    </div>
                </div>
            </div>

            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingColor ? `Edit Colour: ${editingColor.name}` : 'Add Global Marine Colour'}
                subtitle="Editing a global colour updates future options without modifying historical submitted boat requests."
                isDirty={
                    drawerOpen &&
                    (editingColor
                        ? form.name !== editingColor.name ||
                          form.code !== editingColor.code ||
                          form.hex_code !== editingColor.hexCode ||
                          form.description !== (editingColor.description ?? '') ||
                          form.sort_order !== editingColor.sortOrder ||
                          form.is_active !== editingColor.isActive
                        : form.name !== '' ||
                          form.code !== '' ||
                          form.hex_code !== '#126B9A' ||
                          form.description !== '' ||
                          !form.is_active)
                }
                isSubmitting={submitting}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : editingColor ? 'Save Colour' : 'Create Colour'}
                            type="submit"
                            form="boat-color-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="boat-color-drawer-form" onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid grid-cols-2 gap-3">
                        <TextInput
                            label="Colour Name"
                            isRequired
                            value={form.name}
                            onChange={(value) => setForm((p) => ({ ...p, name: value }))}
                            placeholder="e.g. Ocean Blue"
                            status={errors.name ? { type: 'error', message: errors.name } : undefined}
                            width="100%"
                        />
                        <TextInput
                            label="Unique Code"
                            isRequired
                            value={form.code}
                            onChange={(value) => setForm((p) => ({ ...p, code: value.toUpperCase() }))}
                            placeholder="e.g. OCEAN-BLUE"
                            status={errors.code ? { type: 'error', message: errors.code } : undefined}
                            width="100%"
                        />
                    </div>

                    <div className="space-y-1.5">
                        <span className="block text-sm font-medium text-slate-700 dark:text-slate-200">HEX Value *</span>
                        <div className="flex items-center gap-3">
                            <input
                                type="color"
                                value={form.hex_code}
                                onChange={(e) => setForm((p) => ({ ...p, hex_code: e.target.value.toUpperCase() }))}
                                className="h-10 w-14 cursor-pointer rounded border border-slate-200"
                            />
                            <div className="flex-1">
                                <TextInput
                                    label="HEX code"
                                    isLabelHidden
                                    isRequired
                                    value={form.hex_code}
                                    onChange={(value) => setForm((p) => ({ ...p, hex_code: value.toUpperCase() }))}
                                    status={errors.hex_code ? { type: 'error', message: errors.hex_code } : undefined}
                                    width="100%"
                                />
                            </div>
                        </div>
                    </div>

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
                            min={0}
                            isIntegerOnly
                            value={form.sort_order}
                            onChange={(val) => setForm((p) => ({ ...p, sort_order: val }))}
                            width="100%"
                        />
                        <div className="flex items-end pb-2">
                            <CheckboxInput
                                label="Active in palette"
                                size="sm"
                                value={form.is_active}
                                onChange={(checked) => setForm((p) => ({ ...p, is_active: checked }))}
                            />
                        </div>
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
