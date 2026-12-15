import { EmptyState } from '@/components/admin/EmptyState';
import { TableRowsSkeleton } from '@/components/admin/LoadingSkeleton';
import { StatusIndicator } from '@/components/admin/StatusIndicator';
import { AdminDashboardData } from '@/types/admin';
import { Link } from '@inertiajs/react';
import { ClipboardList, Eye } from 'lucide-react';

interface RecentRequestsTableProps {
    requests: AdminDashboardData['recent_requests'];
    loading?: boolean;
}

export function RecentRequestsTable({ requests, loading = false }: RecentRequestsTableProps) {
    if (loading) {
        return <TableRowsSkeleton rows={5} />;
    }

    if (requests.length === 0) {
        return (
            <EmptyState
                icon={ClipboardList}
                title="No Recent Customization Requests"
                description="Submitted customer boat configurations will appear here for yard review."
            />
        );
    }

    return (
        <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
                    <tr>
                        <th className="px-4 py-2.5">Reference</th>
                        <th className="px-4 py-2.5">Customer</th>
                        <th className="px-4 py-2.5">Boat Model</th>
                        <th className="px-4 py-2.5">Boat Name</th>
                        <th className="px-4 py-2.5">Submitted</th>
                        <th className="px-4 py-2.5">Status</th>
                        <th className="px-4 py-2.5 text-right">Action</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {requests.map((req) => (
                        <tr key={req.id} className="transition hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                            <td className="px-4 py-3 font-mono text-xs font-bold whitespace-nowrap text-[#092D40] dark:text-sky-300">
                                {req.reference_number}
                            </td>
                            <td className="px-4 py-3 text-xs font-medium whitespace-nowrap text-slate-900 dark:text-white">
                                {req.customer_name}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-700 whitespace-nowrap dark:text-slate-300">
                                {req.boat_model_name}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                {req.boat_name ? (
                                    <span className="font-medium">“{req.boat_name}”</span>
                                ) : (
                                    <span className="text-slate-400 dark:text-slate-500">—</span>
                                )}
                            </td>
                            <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap dark:text-slate-400">
                                {req.submitted_at ? new Date(req.submitted_at).toLocaleDateString() : '—'}
                            </td>
                            <td className="px-4 py-3">
                                <StatusIndicator status={req.status} label={req.status_label} />
                            </td>
                            <td className="px-4 py-3 text-right">
                                <Link
                                    href={`/admin/customization-requests/${req.reference_number}`}
                                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 transition hover:border-[#126B9A] hover:text-[#126B9A] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-500 dark:hover:text-sky-300"
                                >
                                    <Eye className="h-3.5 w-3.5" />
                                    View Details
                                </Link>
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
