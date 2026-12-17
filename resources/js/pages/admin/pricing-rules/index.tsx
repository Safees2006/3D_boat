import { AdminPagination } from '@/components/admin/AdminPagination';
import { ConfirmActionDialog } from '@/components/admin/ConfirmActionDialog';
import { EmptyState } from '@/components/admin/EmptyState';
import { PageHeader } from '@/components/admin/PageHeader';
import { RightDrawer } from '@/components/admin/RightDrawer';
import AdminLayout from '@/layouts/admin-layout';
import { PaginatedPayload } from '@/types/admin';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { CheckboxInput } from '@astryxdesign/core/CheckboxInput';
import { NumberInput } from '@astryxdesign/core/NumberInput';
import { Selector } from '@astryxdesign/core/Selector';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { TextArea } from '@astryxdesign/core/TextArea';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeft, Coins, Pencil, Plus, RotateCcw, Search, Trash2 } from 'lucide-react';
import { FormEvent, useState } from 'react';

interface BoatModelOption {
    id: number;
    name: string;
    modelNumber: string;
}

interface CategoryOption {
    value: string;
    label: string;
}

interface PricingRuleRow {
    id: number;
    boatModelId: number | null;
    boatModelName: string | null;
    boatModelNumber: string | null;
    category: string;
    categoryLabel: string;
    code: string | null;
    name: string;
    description: string | null;
    chargeType: string;
    currency: string;
    unitPrice: string | null;
    isFree: boolean;
    isPriceConfigured: boolean;
    isOptional: boolean;
    conditionMeta: { pattern_code?: string | null; free_zones_limit?: number | null } | null;
    sortOrder: number;
    isActive: boolean;
    updatedAt: string | null;
}

interface PricingRulesPageProps {
    pricingRules: PaginatedPayload<PricingRuleRow>;
    boatModels: BoatModelOption[];
    categories: CategoryOption[];
    currencies: string[];
    defaultCurrency: string;
    filters: {
        search: string;
        boat_model_id: string;
        category: string;
        currency: string;
        status: string;
    };
}

export default function AdminPricingRulesIndex({
    pricingRules,
    boatModels,
    categories,
    currencies,
    defaultCurrency,
    filters,
}: PricingRulesPageProps) {
    const [search, setSearch] = useState(filters.search);
    const [boatModelFilter, setBoatModelFilter] = useState(filters.boat_model_id);
    const [categoryFilter, setCategoryFilter] = useState(filters.category);
    const [currencyFilter, setCurrencyFilter] = useState(filters.currency);
    const [statusFilter, setStatusFilter] = useState(filters.status);

    const [drawerOpen, setDrawerOpen] = useState(false);
    const [editingRule, setEditingRule] = useState<PricingRuleRow | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<PricingRuleRow | null>(null);
    const [saving, setSaving] = useState(false);
    const [errors, setErrors] = useState<Record<string, string>>({});

    const [form, setForm] = useState({
        boat_model_id: '',
        category: 'base_boat',
        code: '',
        name: '',
        description: '',
        charge_type: 'fixed',
        currency: defaultCurrency || 'LKR',
        unit_price: '',
        is_free: false,
        is_optional: false,
        pattern_code: '',
        free_zones_limit: '',
        sort_order: 0,
        is_active: true,
    });

    const applyFilters = (e?: FormEvent) => {
        e?.preventDefault();
        router.get(
            '/admin/pricing-rules',
            {
                search: search || undefined,
                boat_model_id: boatModelFilter || undefined,
                category: categoryFilter || undefined,
                currency: currencyFilter || undefined,
                status: statusFilter || undefined,
            },
            { preserveState: true, preserveScroll: true },
        );
    };

    const resetFilters = () => {
        setSearch('');
        setBoatModelFilter('');
        setCategoryFilter('');
        setCurrencyFilter('');
        setStatusFilter('');
        router.get('/admin/pricing-rules');
    };

    const openCreateDrawer = () => {
        setEditingRule(null);
        setErrors({});
        setForm({
            boat_model_id: '',
            category: 'base_boat',
            code: '',
            name: '',
            description: '',
            charge_type: 'fixed',
            currency: defaultCurrency || 'LKR',
            unit_price: '',
            is_free: false,
            is_optional: false,
            pattern_code: '',
            free_zones_limit: '',
            sort_order: 0,
            is_active: true,
        });
        setDrawerOpen(true);
    };

    const openEditDrawer = (rule: PricingRuleRow) => {
        setEditingRule(rule);
        setErrors({});
        setForm({
            boat_model_id: rule.boatModelId ? String(rule.boatModelId) : '',
            category: rule.category,
            code: rule.code ?? '',
            name: rule.name,
            description: rule.description ?? '',
            charge_type: rule.chargeType,
            currency: rule.currency,
            unit_price: rule.unitPrice ?? '',
            is_free: rule.isFree,
            is_optional: rule.isOptional,
            pattern_code: rule.conditionMeta?.pattern_code ?? '',
            free_zones_limit:
                rule.conditionMeta?.free_zones_limit !== undefined && rule.conditionMeta?.free_zones_limit !== null
                    ? String(rule.conditionMeta.free_zones_limit)
                    : '',
            sort_order: rule.sortOrder,
            is_active: rule.isActive,
        });
        setDrawerOpen(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        setErrors({});

        const conditionMeta: Record<string, string | number | null> = {};
        if (form.pattern_code.trim() !== '') conditionMeta.pattern_code = form.pattern_code.trim();
        if (form.free_zones_limit.trim() !== '') conditionMeta.free_zones_limit = Number(form.free_zones_limit);

        const payload = {
            boat_model_id: form.boat_model_id !== '' ? Number(form.boat_model_id) : null,
            category: form.category,
            code: form.code.trim() || null,
            name: form.name,
            description: form.description || null,
            charge_type: form.charge_type,
            currency: form.currency,
            unit_price: form.is_free ? '0' : form.unit_price.trim() !== '' ? form.unit_price.trim() : null,
            is_free: form.is_free,
            is_optional: form.is_optional,
            condition_meta: Object.keys(conditionMeta).length > 0 ? conditionMeta : null,
            sort_order: form.sort_order,
            is_active: form.is_active,
        };

        const options = {
            preserveScroll: true,
            onError: (errs: Record<string, string>) => setErrors(errs),
            onSuccess: () => setDrawerOpen(false),
            onFinish: () => setSaving(false),
        };

        if (editingRule) {
            router.patch(`/admin/pricing-rules/${editingRule.id}`, payload, options);
        } else {
            router.post('/admin/pricing-rules', payload, options);
        }
    };

    const handleDelete = () => {
        if (!deleteTarget) return;
        router.delete(`/admin/pricing-rules/${deleteTarget.id}`, {
            preserveScroll: true,
            onFinish: () => setDeleteTarget(null),
        });
    };

    const formatRulePrice = (rule: PricingRuleRow) => {
        if (rule.isFree) {
            return <Badge label="Included / Free" variant="success" />;
        }
        if (rule.unitPrice === null) {
            return <Badge label="Unconfigured (Manual Quote)" variant="warning" />;
        }
        return (
            <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                {rule.currency} {Number(rule.unitPrice).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
        );
    };

    return (
        <AdminLayout
            title="Boat Pricing Rules"
            breadcrumbs={[
                { title: 'Boat Management', href: '/admin/boat-models' },
                { title: 'Pricing Rules', href: '/admin/pricing-rules' },
            ]}
        >
            <Head title="Boat Pricing Rules — Admin" />

            <div className="space-y-6">
                <PageHeader
                    title="Boat Pricing & Customization Charges"
                    description="Configure base boat prices, body/interior colour fees, pattern/sticker/name/logo rates, and optional charges. Unconfigured options stay clearly marked without inventing sample prices."
                    actions={
                        <div className="flex flex-wrap items-center gap-2">
                            <Link href="/admin/quotations">
                                <Button label="Quotations" size="sm" variant="secondary" icon={<ArrowLeft className="h-3.5 w-3.5" />} />
                            </Link>
                            <Button
                                label="Add Pricing Rule"
                                size="sm"
                                variant="primary"
                                icon={<Plus className="h-3.5 w-3.5" />}
                                onClick={openCreateDrawer}
                            />
                        </div>
                    }
                />

                {/* Filters */}
                <Card padding={4} elevation="low">
                    <form onSubmit={applyFilters} className="grid gap-3 md:grid-cols-12">
                        <div className="md:col-span-3">
                            <TextInput
                                label="Search"
                                isLabelHidden
                                startIcon={<Search className="h-3.5 w-3.5" />}
                                placeholder="Search name or code..."
                                size="sm"
                                value={search}
                                onChange={setSearch}
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-3">
                            <Selector
                                label="Boat Model"
                                isLabelHidden
                                size="sm"
                                value={boatModelFilter || '__all__'}
                                onChange={(val) => setBoatModelFilter(!val || val === '__all__' ? '' : val)}
                                options={[
                                    { value: '__all__', label: 'All Boats & Global Rules' },
                                    { value: 'global', label: 'Global Rules Only' },
                                    ...boatModels.map((b) => ({ value: String(b.id), label: `${b.name} (${b.modelNumber})` })),
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <Selector
                                label="Category"
                                isLabelHidden
                                size="sm"
                                value={categoryFilter || '__all__'}
                                onChange={(val) => setCategoryFilter(!val || val === '__all__' ? '' : val)}
                                options={[{ value: '__all__', label: 'All Categories' }, ...categories]}
                                width="100%"
                            />
                        </div>
                        <div className="md:col-span-2">
                            <Selector
                                label="Currency"
                                isLabelHidden
                                size="sm"
                                value={currencyFilter || '__all__'}
                                onChange={(val) => setCurrencyFilter(!val || val === '__all__' ? '' : val)}
                                options={[
                                    { value: '__all__', label: 'All Currencies' },
                                    ...currencies.map((c) => ({ value: c, label: c })),
                                ]}
                                width="100%"
                            />
                        </div>
                        <div className="flex items-center gap-2 md:col-span-2">
                            <Button label="Filter" type="submit" size="sm" variant="primary" width="100%" />
                            <Button
                                label="Reset"
                                type="button"
                                size="sm"
                                variant="secondary"
                                icon={<RotateCcw className="h-3.5 w-3.5" />}
                                onClick={resetFilters}
                            />
                        </div>
                    </form>
                </Card>

                {/* Listing Table */}
                <Card padding={0} elevation="low" className="overflow-hidden">
                    {pricingRules.data.length === 0 ? (
                        <EmptyState
                            icon={Coins}
                            title="No pricing rules configured"
                            description="Add base boat rates and customization option charges here. Until priced, quotations highlight options as unconfigured for manual entry."
                            action={
                                <Button
                                    label="Create First Pricing Rule"
                                    size="sm"
                                    variant="primary"
                                    icon={<Plus className="h-3.5 w-3.5" />}
                                    onClick={openCreateDrawer}
                                />
                            }
                        />
                    ) : (
                        <>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-sm">
                                    <thead className="border-b border-slate-200 bg-slate-50/75 text-xs tracking-wider text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/60 dark:text-slate-400">
                                        <tr>
                                            <th className="px-4 py-3 font-semibold">Rule / Category</th>
                                            <th className="px-4 py-3 font-semibold">Target Boat</th>
                                            <th className="px-4 py-3 font-semibold">Charge Type</th>
                                            <th className="px-4 py-3 font-semibold">Unit Rate</th>
                                            <th className="px-4 py-3 font-semibold">Status</th>
                                            <th className="px-4 py-3 text-right font-semibold">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {pricingRules.data.map((rule) => (
                                            <tr key={rule.id} className="transition hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                                <td className="px-4 py-3">
                                                    <div className="font-semibold text-slate-900 dark:text-white">{rule.name}</div>
                                                    <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                                                        <span>{rule.categoryLabel}</span>
                                                        {rule.code && <code className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] dark:bg-slate-800">{rule.code}</code>}
                                                        {rule.isOptional && <Badge label="Optional Add-on" variant="neutral" />}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                                    {rule.boatModelName ? `${rule.boatModelName} (${rule.boatModelNumber})` : 'Global (All Boats)'}
                                                </td>
                                                <td className="px-4 py-3 text-xs capitalize text-slate-600 dark:text-slate-300">
                                                    {rule.chargeType.replace('_', ' ')}
                                                </td>
                                                <td className="px-4 py-3">{formatRulePrice(rule)}</td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-1.5 text-xs">
                                                        <StatusDot
                                                            variant={rule.isActive ? 'success' : 'neutral'}
                                                            label={rule.isActive ? 'Active' : 'Inactive'}
                                                        />
                                                        <span>{rule.isActive ? 'Active' : 'Inactive'}</span>
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="inline-flex items-center gap-1.5">
                                                        <Button
                                                            label="Edit"
                                                            size="sm"
                                                            variant="secondary"
                                                            icon={<Pencil className="h-3.5 w-3.5" />}
                                                            onClick={() => openEditDrawer(rule)}
                                                        />
                                                        <Button
                                                            label="Delete"
                                                            size="sm"
                                                            variant="destructive"
                                                            icon={<Trash2 className="h-3.5 w-3.5" />}
                                                            onClick={() => setDeleteTarget(rule)}
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <AdminPagination
                                currentPage={pricingRules.current_page}
                                lastPage={pricingRules.last_page}
                                total={pricingRules.total}
                                from={pricingRules.from}
                                to={pricingRules.to}
                                links={pricingRules.links}
                            />
                        </>
                    )}
                </Card>
            </div>

            <RightDrawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title={editingRule ? 'Edit Pricing Rule' : 'Add Pricing Rule'}
                subtitle="Define pricing rates cleanly. Mark explicitly free items as Free, or leave amount blank to require manual quotation entry."
                isDirty={
                    drawerOpen &&
                    (editingRule
                        ? (form.boat_model_id !== '' ? Number(form.boat_model_id) : null) !== editingRule.boatModelId ||
                          form.category !== editingRule.category ||
                          form.name !== editingRule.name ||
                          form.description !== (editingRule.description ?? '') ||
                          form.charge_type !== editingRule.chargeType ||
                          form.currency !== editingRule.currency ||
                          form.unit_price !== (editingRule.unitPrice ?? '') ||
                          form.is_free !== editingRule.isFree ||
                          form.is_optional !== editingRule.isOptional ||
                          form.pattern_code !== (editingRule.conditionMeta?.pattern_code ?? '') ||
                          form.sort_order !== editingRule.sortOrder ||
                          form.is_active !== editingRule.isActive
                        : form.boat_model_id !== '' ||
                          form.category !== 'base_boat' ||
                          form.name !== '' ||
                          form.description !== '' ||
                          form.charge_type !== 'fixed' ||
                          form.unit_price !== '' ||
                          form.is_free ||
                          form.pattern_code !== '' ||
                          form.free_zones_limit !== '')
                }
                isSubmitting={saving}
                footer={({ requestClose, isSubmitting }) => (
                    <>
                        <Button label="Cancel" type="button" variant="secondary" isDisabled={isSubmitting} onClick={requestClose} />
                        <Button
                            label={isSubmitting ? 'Saving...' : editingRule ? 'Update Rule' : 'Save Rule'}
                            type="submit"
                            form="pricing-rule-drawer-form"
                            variant="primary"
                            isLoading={isSubmitting}
                        />
                    </>
                )}
            >
                <form id="pricing-rule-drawer-form" onSubmit={handleSubmit} className="space-y-4">
                    <Selector
                        label="Applies To Boat Model"
                        value={form.boat_model_id || '__global__'}
                        onChange={(val) => setForm((p) => ({ ...p, boat_model_id: !val || val === '__global__' ? '' : val }))}
                        options={[
                            { value: '__global__', label: 'Global Rule (All Boat Models)' },
                            ...boatModels.map((b) => ({ value: String(b.id), label: `${b.name} (${b.modelNumber})` })),
                        ]}
                        status={errors.boat_model_id ? { type: 'error', message: errors.boat_model_id } : undefined}
                        width="100%"
                    />

                    <Selector
                        label="Pricing Category"
                        isRequired
                        value={form.category}
                        onChange={(val) => setForm((p) => ({ ...p, category: val || 'base_boat' }))}
                        options={categories}
                        status={errors.category ? { type: 'error', message: errors.category } : undefined}
                        width="100%"
                    />

                    <TextInput
                        label="Rule / Charge Name"
                        isRequired
                        value={form.name}
                        onChange={(val) => setForm((p) => ({ ...p, name: val }))}
                        placeholder="e.g. Base FRP Hull Build or Additional Sticker Fee"
                        status={errors.name ? { type: 'error', message: errors.name } : undefined}
                        width="100%"
                    />

                    <div className="grid grid-cols-2 gap-3">
                        <Selector
                            label="Charge Type"
                            isRequired
                            value={form.charge_type}
                            onChange={(val) => setForm((p) => ({ ...p, charge_type: val || 'fixed' }))}
                            options={[
                                { value: 'fixed', label: 'Fixed Charge' },
                                { value: 'per_quantity', label: 'Per Quantity / Unit' },
                            ]}
                            width="100%"
                        />
                        <Selector
                            label="Currency"
                            isRequired
                            value={form.currency}
                            onChange={(val) => setForm((p) => ({ ...p, currency: val || defaultCurrency }))}
                            options={currencies.map((c) => ({ value: c, label: c }))}
                            width="100%"
                        />
                    </div>

                    <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                        <CheckboxInput
                            label="Explicitly Free Option (0.00)"
                            size="sm"
                            value={form.is_free}
                            onChange={(checked) => setForm((p) => ({ ...p, is_free: checked }))}
                        />
                        {!form.is_free && (
                            <TextInput
                                label={`Unit Price (${form.currency})`}
                                description="Leave blank if unconfigured (requires manual price during quotation creation)."
                                value={form.unit_price}
                                onChange={(val) => setForm((p) => ({ ...p, unit_price: val }))}
                                placeholder="e.g. 1250000.00"
                                status={errors.unit_price ? { type: 'error', message: errors.unit_price } : undefined}
                                width="100%"
                            />
                        )}
                    </div>

                    {form.category === 'design_pattern' && (
                        <TextInput
                            label="Specific Pattern Code (Optional)"
                            description="e.g. shark, wave, classic_stripe — leave blank for all patterns."
                            value={form.pattern_code}
                            onChange={(val) => setForm((p) => ({ ...p, pattern_code: val }))}
                            width="100%"
                        />
                    )}

                    {form.category === 'body_colour' && (
                        <TextInput
                            label="Included Free Colour Zones Limit (Optional)"
                            description="When using Per Quantity billing, zones above this limit are charged."
                            value={form.free_zones_limit}
                            onChange={(val) => setForm((p) => ({ ...p, free_zones_limit: val }))}
                            placeholder="e.g. 2"
                            width="100%"
                        />
                    )}

                    <TextArea
                        label="Description"
                        rows={2}
                        value={form.description}
                        onChange={(val) => setForm((p) => ({ ...p, description: val }))}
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
                        <div className="space-y-2 pt-2">
                            <CheckboxInput
                                label="Optional Add-on"
                                size="sm"
                                value={form.is_optional}
                                onChange={(checked) => setForm((p) => ({ ...p, is_optional: checked }))}
                            />
                            <CheckboxInput
                                label="Active Rule"
                                size="sm"
                                value={form.is_active}
                                onChange={(checked) => setForm((p) => ({ ...p, is_active: checked }))}
                            />
                        </div>
                    </div>
                </form>
            </RightDrawer>

            <ConfirmActionDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open) setDeleteTarget(null);
                }}
                onConfirm={handleDelete}
                title="Delete Pricing Rule"
                description={`Delete "${deleteTarget?.name ?? ''}"? Existing quotations and confirmed orders retain their historical line-item amounts untouched.`}
                confirmLabel="Delete Rule"
                variant="danger"
            />
        </AdminLayout>
    );
}
