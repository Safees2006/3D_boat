import { Badge, type BadgeVariant } from '@astryxdesign/core/Badge';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { OrderStatusValue, QuotationStatusValue, RequestStatusValue, SavedDesignStatusValue } from '@/types/admin';

type DotVariant = 'accent' | 'warning' | 'success' | 'error' | 'neutral';

const STATUS_STYLE_MAP: Record<
    RequestStatusValue,
    { badgeVariant: BadgeVariant; dotVariant: DotVariant; label: string }
> = {
    submitted: { badgeVariant: 'info', dotVariant: 'accent', label: 'Submitted' },
    under_review: { badgeVariant: 'warning', dotVariant: 'warning', label: 'Under Review' },
    changes_requested: { badgeVariant: 'orange', dotVariant: 'warning', label: 'Changes Requested' },
    approved: { badgeVariant: 'success', dotVariant: 'success', label: 'Approved' },
    rejected: { badgeVariant: 'error', dotVariant: 'error', label: 'Rejected' },
    cancelled: { badgeVariant: 'neutral', dotVariant: 'neutral', label: 'Cancelled' },
};

const QUOTATION_STATUS_MAP: Record<
    QuotationStatusValue,
    { badgeVariant: BadgeVariant; dotVariant: DotVariant; label: string }
> = {
    draft: { badgeVariant: 'neutral', dotVariant: 'neutral', label: 'Draft' },
    sent: { badgeVariant: 'info', dotVariant: 'accent', label: 'Sent' },
    changes_requested: { badgeVariant: 'orange', dotVariant: 'warning', label: 'Changes Requested' },
    accepted: { badgeVariant: 'success', dotVariant: 'success', label: 'Accepted' },
    declined: { badgeVariant: 'error', dotVariant: 'error', label: 'Declined' },
    expired: { badgeVariant: 'warning', dotVariant: 'warning', label: 'Expired' },
    cancelled: { badgeVariant: 'neutral', dotVariant: 'neutral', label: 'Cancelled' },
    converted_to_order: { badgeVariant: 'success', dotVariant: 'success', label: 'Converted to Order' },
};

const ORDER_STATUS_MAP: Record<
    OrderStatusValue,
    { badgeVariant: BadgeVariant; dotVariant: DotVariant; label: string }
> = {
    confirmed: { badgeVariant: 'info', dotVariant: 'accent', label: 'Confirmed' },
    awaiting_production: { badgeVariant: 'warning', dotVariant: 'warning', label: 'Awaiting Production' },
    in_production: { badgeVariant: 'orange', dotVariant: 'warning', label: 'In Production' },
    quality_inspection: { badgeVariant: 'info', dotVariant: 'accent', label: 'Quality Inspection' },
    ready_for_delivery: { badgeVariant: 'success', dotVariant: 'success', label: 'Ready for Delivery' },
    delivered: { badgeVariant: 'success', dotVariant: 'success', label: 'Delivered' },
    cancelled: { badgeVariant: 'error', dotVariant: 'error', label: 'Cancelled' },
};

export function StatusIndicator({ status, label }: { status: RequestStatusValue; label?: string }) {
    const meta = STATUS_STYLE_MAP[status] ?? STATUS_STYLE_MAP.submitted;
    const text = label ?? meta.label;

    return <Badge variant={meta.badgeVariant} icon={<StatusDot variant={meta.dotVariant} label={text} />} label={text} />;
}

export function QuotationStatusBadge({ status, label }: { status: QuotationStatusValue; label?: string }) {
    const meta = QUOTATION_STATUS_MAP[status] ?? QUOTATION_STATUS_MAP.draft;
    const text = label ?? meta.label;

    return <Badge variant={meta.badgeVariant} icon={<StatusDot variant={meta.dotVariant} label={text} />} label={text} />;
}

export function OrderStatusBadge({ status, label }: { status: OrderStatusValue; label?: string }) {
    const meta = ORDER_STATUS_MAP[status] ?? ORDER_STATUS_MAP.confirmed;
    const text = label ?? meta.label;

    return <Badge variant={meta.badgeVariant} icon={<StatusDot variant={meta.dotVariant} label={text} />} label={text} />;
}

const SAVED_DESIGN_STATUS_MAP: Record<
    SavedDesignStatusValue,
    { badgeVariant: BadgeVariant; dotVariant: DotVariant; label: string }
> = {
    draft: { badgeVariant: 'warning', dotVariant: 'warning', label: 'Draft' },
    approved: { badgeVariant: 'success', dotVariant: 'success', label: 'Approved' },
    ordered: { badgeVariant: 'info', dotVariant: 'accent', label: 'Ordered' },
    archived: { badgeVariant: 'neutral', dotVariant: 'neutral', label: 'Archived' },
};

export function SavedDesignStatusBadge({ status, label }: { status: SavedDesignStatusValue; label?: string }) {
    const meta = SAVED_DESIGN_STATUS_MAP[status] ?? SAVED_DESIGN_STATUS_MAP.draft;
    const text = label ?? meta.label;

    return <Badge variant={meta.badgeVariant} icon={<StatusDot variant={meta.dotVariant} label={text} />} label={text} />;
}
