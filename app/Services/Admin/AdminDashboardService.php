<?php

namespace App\Services\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestActivityLog;
use App\Support\PublicAssetUrl;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class AdminDashboardService
{
    /**
     * Build aggregated KPIs, charts, top boat models, and recent activity using
     * database aggregates with zero N+1 queries.
     *
     * @return array<string, mixed>
     */
    public function summary(?string $dateFrom = null, ?string $dateTo = null): array
    {
        $from = $dateFrom ? Carbon::parse($dateFrom)->startOfDay() : null;
        $to = $dateTo ? Carbon::parse($dateTo)->endOfDay() : null;

        $statusCountsRaw = CustomizationRequest::query()
            ->when($from, fn (Builder $q) => $q->where('submitted_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('submitted_at', '<=', $to))
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $statusMap = [];
        foreach (CustomizationRequestStatus::cases() as $status) {
            $statusMap[$status->value] = (int) ($statusCountsRaw[$status->value] ?? 0);
        }

        $totalRequests = array_sum($statusMap);

        $totalCustomers = Customer::query()
            ->when($from, fn (Builder $q) => $q->where('created_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('created_at', '<=', $to))
            ->count();

        $totalBoatModels = BoatModel::query()->count();

        $pendingRequests = $statusMap[CustomizationRequestStatus::Submitted->value]
            + $statusMap[CustomizationRequestStatus::UnderReview->value]
            + $statusMap[CustomizationRequestStatus::ChangesRequested->value];

        $stats = [
            'total_requests' => $totalRequests,
            'submitted_requests' => $statusMap[CustomizationRequestStatus::Submitted->value],
            'under_review_requests' => $statusMap[CustomizationRequestStatus::UnderReview->value],
            'changes_requested' => $statusMap[CustomizationRequestStatus::ChangesRequested->value],
            'pending_requests' => $pendingRequests,
            'approved_requests' => $statusMap[CustomizationRequestStatus::Approved->value],
            'rejected_requests' => $statusMap[CustomizationRequestStatus::Rejected->value],
            'cancelled_requests' => $statusMap[CustomizationRequestStatus::Cancelled->value],
            'total_customers' => $totalCustomers,
            'total_boat_models' => $totalBoatModels,
        ];

        $statusDistribution = [];
        foreach (CustomizationRequestStatus::cases() as $status) {
            $count = $statusMap[$status->value];
            $statusDistribution[] = [
                'status' => $status->value,
                'label' => $status->label(),
                'count' => $count,
                'percentage' => $totalRequests > 0 ? round(($count / $totalRequests) * 100, 1) : 0.0,
            ];
        }

        $monthlyRequests = $this->monthlyRequestsSeries($from, $to);

        $recentRequests = CustomizationRequest::query()
            ->with(['customer', 'boatModel', 'assignedReviewer', 'previewImages'])
            ->when($from, fn (Builder $q) => $q->where('submitted_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('submitted_at', '<=', $to))
            ->orderByDesc('submitted_at')
            ->orderByDesc('id')
            ->limit(6)
            ->get()
            ->map(function (CustomizationRequest $record) {
                $preview = $record->previewImages->firstWhere('preview_angle', 'perspective')
                    ?? $record->previewImages->first();

                return [
                    'id' => $record->id,
                    'reference_number' => $record->reference_number,
                    'status' => $record->status->value,
                    'status_label' => $record->status->label(),
                    'customer_name' => $record->customer_snapshot['full_name'] ?? $record->customer?->full_name ?? 'Customer',
                    'customer_phone' => $record->customer_snapshot['phone_number'] ?? $record->customer?->phone_number,
                    'boat_model_name' => $record->boat_snapshot['name'] ?? $record->boatModel?->name ?? 'Fishing Boat',
                    'boat_name' => $record->configuration['boatName']['text'] ?? '',
                    'assigned_reviewer' => $record->assignedReviewer ? [
                        'id' => $record->assignedReviewer->id,
                        'name' => $record->assignedReviewer->name,
                    ] : null,
                    'preview_url' => $preview
                        ? route('admin.customization-requests.asset-preview', [
                            'reference' => $record->reference_number,
                            'uuid' => $preview->uuid,
                        ], false)
                        : PublicAssetUrl::web($record->boatModel?->thumbnail_path),
                    'submitted_at' => $record->submitted_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

        $recentActivity = CustomizationRequestActivityLog::query()
            ->with(['actor', 'customizationRequest'])
            ->when($from, fn (Builder $q) => $q->where('created_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('created_at', '<=', $to))
            ->orderByDesc('created_at')
            ->orderByDesc('id')
            ->limit(8)
            ->get()
            ->map(fn (CustomizationRequestActivityLog $log) => [
                'id' => $log->id,
                'event_type' => $log->event_type,
                'description' => $log->description,
                'reference_number' => $log->customizationRequest?->reference_number,
                'actor_name' => $log->actor?->name ?? 'Customer / System',
                'created_at' => $log->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        $topBoatModels = BoatModel::query()
            ->select([
                'boat_models.id',
                'boat_models.name',
                'boat_models.model_number',
                'boat_models.thumbnail_path',
            ])
            ->selectRaw('COUNT(customization_requests.id) as requests_count')
            ->join('customization_requests', 'customization_requests.boat_model_id', '=', 'boat_models.id')
            ->when($from, fn (Builder $q) => $q->where('customization_requests.submitted_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('customization_requests.submitted_at', '<=', $to))
            ->groupBy('boat_models.id', 'boat_models.name', 'boat_models.model_number', 'boat_models.thumbnail_path')
            ->orderByDesc('requests_count')
            ->orderBy('boat_models.id')
            ->limit(5)
            ->get()
            ->map(fn (BoatModel $model) => [
                'id' => $model->id,
                'name' => $model->name,
                'model_number' => $model->model_number,
                'thumbnail_url' => PublicAssetUrl::web($model->thumbnail_path),
                'requests_count' => (int) $model->getAttribute('requests_count'),
            ])
            ->values()
            ->all();

        return [
            'stats' => $stats,
            'status_distribution' => $statusDistribution,
            'monthly_requests' => $monthlyRequests,
            'recent_requests' => $recentRequests,
            'recent_activity' => $recentActivity,
            'top_boat_models' => $topBoatModels,
            'filters' => [
                'date_from' => $dateFrom ?? '',
                'date_to' => $dateTo ?? '',
            ],
        ];
    }

    /**
     * @return list<array{month: string, label: string, count: int}>
     */
    private function monthlyRequestsSeries(?Carbon $from, ?Carbon $to): array
    {
        $end = $to ? $to->copy()->startOfMonth() : now()->startOfMonth();
        $start = $from ? $from->copy()->startOfMonth() : $end->copy()->subMonths(5);

        if ($start->gt($end)) {
            $start = $end->copy();
        }

        // Cap displayed span to 12 months so charts remain legible
        if ($start->diffInMonths($end) > 11) {
            $start = $end->copy()->subMonths(11);
        }

        $driver = DB::connection()->getDriverName();
        $monthExpr = $driver === 'sqlite'
            ? "strftime('%Y-%m', submitted_at)"
            : "DATE_FORMAT(submitted_at, '%Y-%m')";

        $counts = CustomizationRequest::query()
            ->where('submitted_at', '>=', $start->copy()->startOfMonth())
            ->where('submitted_at', '<=', $end->copy()->endOfMonth())
            ->selectRaw("{$monthExpr} as month_key, COUNT(*) as aggregate")
            ->groupBy('month_key')
            ->pluck('aggregate', 'month_key');

        $series = [];
        $cursor = $start->copy();
        while ($cursor->lte($end)) {
            $key = $cursor->format('Y-m');
            $series[] = [
                'month' => $key,
                'label' => $cursor->format('M Y'),
                'count' => (int) ($counts[$key] ?? 0),
            ];
            $cursor->addMonth();
        }

        return $series;
    }
}
