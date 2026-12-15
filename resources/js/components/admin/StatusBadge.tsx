import { StatusIndicator } from '@/components/admin/StatusIndicator';
import { RequestStatusValue } from '@/types/admin';

export function RequestStatusBadge({ status, label }: { status: RequestStatusValue; label?: string }) {
    return <StatusIndicator status={status} label={label} />;
}
