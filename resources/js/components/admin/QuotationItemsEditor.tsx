import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Selector } from '@astryxdesign/core/Selector';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Plus, Trash2 } from 'lucide-react';

export interface EditableQuotationLineItem {
    pricing_rule_id: number | null;
    item_type: string;
    description: string;
    quantity: string;
    unit_rate: string;
    is_free?: boolean;
    is_unconfigured?: boolean;
    is_manual?: boolean;
}

export interface OptionalPricingSuggestion {
    pricing_rule_id: number;
    item_type: string;
    description: string;
    quantity: string;
    unit_rate: string;
    is_free: boolean;
    is_unconfigured: boolean;
}

interface QuotationItemsEditorProps {
    currency: string;
    items: EditableQuotationLineItem[];
    onChangeItems: (items: EditableQuotationLineItem[]) => void;
    discountType: string;
    discountValue: string;
    taxRate: string;
    onChangeDiscountType: (type: string) => void;
    onChangeDiscountValue: (value: string) => void;
    onChangeTaxRate: (value: string) => void;
    optionalRules?: OptionalPricingSuggestion[];
    errors?: Record<string, string>;
}

const ITEM_TYPE_OPTIONS = [
    { value: 'base_boat', label: 'Base Boat' },
    { value: 'body_colour', label: 'Body Colour' },
    { value: 'interior_colour', label: 'Interior Colour' },
    { value: 'design_pattern', label: 'Design Pattern' },
    { value: 'sticker', label: 'Stickers' },
    { value: 'boat_name', label: 'Boat Name' },
    { value: 'custom_logo', label: 'Custom Logo' },
    { value: 'other', label: 'Other / Custom' },
];

function formatAmount(val: number): string {
    return val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function QuotationItemsEditor({
    currency,
    items,
    onChangeItems,
    discountType,
    discountValue,
    taxRate,
    onChangeDiscountType,
    onChangeDiscountValue,
    onChangeTaxRate,
    optionalRules = [],
    errors = {},
}: QuotationItemsEditorProps) {
    const updateLine = (index: number, patch: Partial<EditableQuotationLineItem>) => {
        onChangeItems(items.map((item, i) => (i === index ? { ...item, ...patch } : item)));
    };

    const addLine = () => {
        onChangeItems([
            ...items,
            {
                pricing_rule_id: null,
                item_type: 'other',
                description: '',
                quantity: '1',
                unit_rate: '0.00',
                is_manual: true,
            },
        ]);
    };

    const addOptionalRule = (opt: OptionalPricingSuggestion) => {
        onChangeItems([
            ...items,
            {
                pricing_rule_id: opt.pricing_rule_id,
                item_type: opt.item_type,
                description: opt.description,
                quantity: opt.quantity,
                unit_rate: opt.unit_rate,
                is_free: opt.is_free,
                is_unconfigured: opt.is_unconfigured,
                is_manual: false,
            },
        ]);
    };

    const removeLine = (index: number) => {
        onChangeItems(items.filter((_, i) => i !== index));
    };

    // Display-only preview totals (authoritative integer-cent arithmetic runs server-side)
    const subtotalCents = items.reduce((acc, item) => {
        const q = Number.parseFloat(item.quantity || '0') || 0;
        const r = Number.parseFloat(item.unit_rate || '0') || 0;
        return acc + Math.round(q * r * 100);
    }, 0);

    const rawDisc = Number.parseFloat(discountValue || '0') || 0;
    let discountCents = 0;
    if (discountType === 'fixed') {
        discountCents = Math.min(subtotalCents, Math.max(0, Math.round(rawDisc * 100)));
    } else if (discountType === 'percentage') {
        const clampedPct = Math.min(100, Math.max(0, rawDisc));
        discountCents = Math.round((subtotalCents * clampedPct) / 100);
    }

    const taxableCents = Math.max(0, subtotalCents - discountCents);
    const pctTax = Number.parseFloat(taxRate || '0') || 0;
    const taxCents = pctTax > 0 ? Math.round((taxableCents * pctTax) / 100) : 0;
    const grandTotalCents = taxableCents + taxCents;

    return (
        <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Line Items ({items.length})</h3>
                <div className="flex flex-wrap items-center gap-2">
                    {items.length > 0 && (
                        <Button label="Clear All Lines" type="button" size="sm" variant="secondary" onClick={() => onChangeItems([])} />
                    )}
                    <Button
                        label="Add Line Item"
                        type="button"
                        size="sm"
                        variant="primary"
                        icon={<Plus className="h-3.5 w-3.5" />}
                        onClick={addLine}
                    />
                </div>
            </div>

            {optionalRules.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/40">
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Optional Charges:</span>
                    {optionalRules.map((opt) => (
                        <Button
                            key={opt.pricing_rule_id}
                            label={`+ ${opt.description}${opt.is_free ? ' (Free)' : opt.is_unconfigured ? ' (Manual)' : ` (${currency} ${opt.unit_rate})`}`}
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => addOptionalRule(opt)}
                        />
                    ))}
                </div>
            )}

            {errors.items && <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{errors.items}</p>}

            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 bg-slate-50 text-slate-500 uppercase dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-400">
                        <tr>
                            <th className="px-3 py-2.5 font-semibold">Category</th>
                            <th className="min-w-[220px] px-3 py-2.5 font-semibold">Description</th>
                            <th className="w-28 px-3 py-2.5 font-semibold">Qty</th>
                            <th className="w-40 px-3 py-2.5 font-semibold">Unit Rate ({currency})</th>
                            <th className="w-36 px-3 py-2.5 text-right font-semibold">Amount</th>
                            <th className="w-14 px-3 py-2.5 text-right font-semibold">Action</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {items.length === 0 ? (
                            <tr>
                                <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                                    No line items yet. Add at least one line item before saving or issuing.
                                </td>
                            </tr>
                        ) : (
                            items.map((item, idx) => {
                                const q = Number.parseFloat(item.quantity || '0') || 0;
                                const r = Number.parseFloat(item.unit_rate || '0') || 0;
                                const rowAmount = q * r;

                                return (
                                    <tr key={idx} className="align-top">
                                        <td className="px-2.5 py-2.5">
                                            <Selector
                                                label="Item type"
                                                isLabelHidden
                                                size="sm"
                                                value={item.item_type}
                                                onChange={(val) => updateLine(idx, { item_type: val || 'other' })}
                                                options={ITEM_TYPE_OPTIONS}
                                                width="100%"
                                            />
                                        </td>
                                        <td className="px-2.5 py-2.5">
                                            <TextInput
                                                label="Description"
                                                isLabelHidden
                                                size="sm"
                                                value={item.description}
                                                onChange={(val) => updateLine(idx, { description: val })}
                                                placeholder="Item description..."
                                                status={
                                                    errors[`items.${idx}.description`]
                                                        ? { type: 'error', message: errors[`items.${idx}.description`] }
                                                        : undefined
                                                }
                                                width="100%"
                                            />
                                            <div className="mt-1 flex flex-wrap gap-1">
                                                {item.is_free && <Badge label="Explicitly Free" variant="success" />}
                                                {item.is_unconfigured && <Badge label="Unconfigured Rate — Verify" variant="warning" />}
                                            </div>
                                        </td>
                                        <td className="px-2.5 py-2.5">
                                            <TextInput
                                                label="Quantity"
                                                isLabelHidden
                                                size="sm"
                                                value={item.quantity}
                                                onChange={(val) => updateLine(idx, { quantity: val })}
                                                status={
                                                    errors[`items.${idx}.quantity`]
                                                        ? { type: 'error', message: errors[`items.${idx}.quantity`] }
                                                        : undefined
                                                }
                                                width="100%"
                                            />
                                        </td>
                                        <td className="px-2.5 py-2.5">
                                            <TextInput
                                                label="Unit rate"
                                                isLabelHidden
                                                size="sm"
                                                value={item.unit_rate}
                                                onChange={(val) => updateLine(idx, { unit_rate: val, is_unconfigured: false })}
                                                status={
                                                    errors[`items.${idx}.unit_rate`]
                                                        ? { type: 'error', message: errors[`items.${idx}.unit_rate`] }
                                                        : undefined
                                                }
                                                width="100%"
                                            />
                                        </td>
                                        <td className="px-3 py-3.5 text-right font-mono font-semibold text-slate-900 dark:text-white">
                                            {formatAmount(rowAmount)}
                                        </td>
                                        <td className="px-2.5 py-2 text-right">
                                            <Button
                                                label="Remove"
                                                isIconOnly
                                                tooltip="Remove line"
                                                type="button"
                                                size="sm"
                                                variant="destructive"
                                                icon={<Trash2 className="h-3.5 w-3.5" />}
                                                onClick={() => removeLine(idx)}
                                            />
                                        </td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>

            {/* Discount, Optional Tax & Live Backend-Validated Preview Totals */}
            <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-900/40">
                <div className="grid gap-3 sm:grid-cols-3 md:col-span-7">
                    <Selector
                        label="Discount Type"
                        size="sm"
                        value={discountType}
                        onChange={(val) => onChangeDiscountType(val || 'none')}
                        options={[
                            { value: 'none', label: 'No Discount' },
                            { value: 'fixed', label: `Fixed (${currency})` },
                            { value: 'percentage', label: 'Percentage (%)' },
                        ]}
                        width="100%"
                    />
                    <TextInput
                        label={discountType === 'percentage' ? 'Discount (%)' : `Discount (${currency})`}
                        size="sm"
                        isDisabled={discountType === 'none'}
                        value={discountType === 'none' ? '0.00' : discountValue}
                        onChange={onChangeDiscountValue}
                        status={errors.discount_value ? { type: 'error', message: errors.discount_value } : undefined}
                        width="100%"
                    />
                    <TextInput
                        label="Tax Rate % (Optional)"
                        size="sm"
                        placeholder="None"
                        value={taxRate}
                        onChange={onChangeTaxRate}
                        status={errors.tax_rate ? { type: 'error', message: errors.tax_rate } : undefined}
                        width="100%"
                    />
                </div>

                <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs md:col-span-5 md:border-t-0 md:border-l md:pt-0 md:pl-5 dark:border-slate-800">
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                        <span>Subtotal</span>
                        <span className="font-mono font-medium">
                            {currency} {formatAmount(subtotalCents / 100)}
                        </span>
                    </div>
                    {discountCents > 0 && (
                        <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                            <span>Discount</span>
                            <span className="font-mono font-medium">
                                - {currency} {formatAmount(discountCents / 100)}
                            </span>
                        </div>
                    )}
                    {taxCents > 0 && (
                        <div className="flex justify-between text-slate-600 dark:text-slate-300">
                            <span>Tax ({pctTax}%)</span>
                            <span className="font-mono font-medium">
                                {currency} {formatAmount(taxCents / 100)}
                            </span>
                        </div>
                    )}
                    <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#092D40] dark:border-slate-700 dark:text-white">
                        <span>Estimated Grand Total</span>
                        <span className="font-mono">
                            {currency} {formatAmount(grandTotalCents / 100)}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-400">Final totals are recalculated authoritatively on save.</p>
                </div>
            </div>
        </div>
    );
}
