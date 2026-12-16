import { Badge, type BadgeVariant } from '@astryxdesign/core/Badge';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { RequestStatusValue } from '@/types/admin';

const STATUS_STYLE_MAP: Record<
    RequestStatusValue,
    { badgeVariant: BadgeVariant; dotVariant: 'accent' | 'warning' | 'success' | 'error' | 'neutral'; label: string }
> = {
    submitted: {
        badgeVariant: 'info',
        dotVariant: 'accent',
        label: 'Submitted',
    },
    under_review: {
        badgeVariant: 'warning',
        dotVariant: 'warning',
        label: 'Under Review',
    },
    changes_requested: {
        badgeVariant: 'orange',
        dotVariant: 'warning',
        label: 'Changes Requested',
    },
    approved: {
        badgeVariant: 'success',
        dotVariant: 'success',
        label: 'Approved',
    },
    rejected: {
        badgeVariant: 'error',
        dotVariant: 'error',
        label: 'Rejected',
    },
    cancelled: {
        badgeVariant: 'neutral',
        dotVariant: 'neutral',
        label: 'Cancelled',
    },
};

export function StatusIndicator({ status, label }: { status: RequestStatusValue; label?: string }) {
    const meta = STATUS_STYLE_MAP[status] ?? STATUS_STYLE_MAP.submitted;
    const text = label ?? meta.label;

    return <Badge variant={meta.badgeVariant} icon={<StatusDot variant={meta.dotVariant} label={text} />} label={text} />;
}
