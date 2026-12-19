<?php

namespace App\Services\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Enums\OrderStatus;
use App\Enums\QuotationStatus;
use App\Enums\SavedDesignStatus;
use App\Models\BoatCustomizationDraft;
use App\Models\BoatModel;
use App\Models\Customer;
use App\Models\CustomizationRequest;
use App\Models\CustomizationRequestActivityLog;
use App\Models\Order;
use App\Models\Quotation;
use App\Support\Money;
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

        $totalSavedDesigns = BoatCustomizationDraft::query()
            ->where('status', '!=', SavedDesignStatus::Archived->value)
            ->where(function (Builder $q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->when($from, fn (Builder $q) => $q->where('updated_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('updated_at', '<=', $to))
            ->count();

        $totalBoatModels = BoatModel::query()->count();

        $pendingRequests = $statusMap[CustomizationRequestStatus::Submitted->value]
            + $statusMap[CustomizationRequestStatus::UnderReview->value]
            + $statusMap[CustomizationRequestStatus::ChangesRequested->value];

        $quotationStatsRaw = Quotation::query()
            ->when($from, fn (Builder $q) => $q->whereDate('quotation_date', '>=', $from->toDateString()))
            ->when($to, fn (Builder $q) => $q->whereDate('quotation_date', '<=', $to->toDateString()))
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $quotationMap = [];
        foreach (QuotationStatus::cases() as $qStatus) {
            $quotationMap[$qStatus->value] = (int) ($quotationStatsRaw[$qStatus->value] ?? 0);
        }

        $orderStatsRaw = Order::query()
            ->when($from, fn (Builder $q) => $q->whereDate('order_date', '>=', $from->toDateString()))
            ->when($to, fn (Builder $q) => $q->whereDate('order_date', '<=', $to->toDateString()))
            ->selectRaw('status, COUNT(*) as aggregate')
            ->groupBy('status')
            ->pluck('aggregate', 'status');

        $orderMap = [];
        foreach (OrderStatus::cases() as $oStatus) {
            $orderMap[$oStatus->value] = (int) ($orderStatsRaw[$oStatus->value] ?? 0);
        }

        $defaultCurrency = (string) config('boatcraft.default_currency', 'LKR');
        $confirmedValueRows = Order::query()
            ->where('status', '!=', OrderStatus::Cancelled->value)
            ->when($from, fn (Builder $q) => $q->whereDate('order_date', '>=', $from->toDateString()))
            ->when($to, fn (Builder $q) => $q->whereDate('order_date', '<=', $to->toDateString()))
            ->get(['currency', 'grand_total']);

        $confirmedOrderValueCents = 0;
        foreach ($confirmedValueRows->where('currency', $defaultCurrency) as $orderRow) {
            $confirmedOrderValueCents += Money::toCents((string) $orderRow->grand_total);
        }

        $pendingOrders = $orderMap[OrderStatus::Confirmed->value] + $orderMap[OrderStatus::AwaitingProduction->value];
        $ordersInProduction = $orderMap[OrderStatus::InProduction->value] + $orderMap[OrderStatus::QualityInspection->value];
        $completedOrders = $orderMap[OrderStatus::Delivered->value];

        $stats = [
            'total_customers' => $totalCustomers,
            'total_saved_designs' => $totalSavedDesigns,
            'total_orders' => array_sum($orderMap),
            'pending_orders' => $pendingOrders,
            'orders_in_production' => $ordersInProduction,
            'orders_ready_for_delivery' => $orderMap[OrderStatus::ReadyForDelivery->value],
            'delivered_orders' => $orderMap[OrderStatus::Delivered->value],
            'completed_orders' => $completedOrders,
            'confirmed_order_value' => Money::fromCents($confirmedOrderValueCents),
            'default_currency' => $defaultCurrency,
            'total_boat_models' => $totalBoatModels,
            // Legacy KPI fields preserved for compatibility
            'total_requests' => $totalRequests,
            'submitted_requests' => $statusMap[CustomizationRequestStatus::Submitted->value],
            'under_review_requests' => $statusMap[CustomizationRequestStatus::UnderReview->value],
            'changes_requested' => $statusMap[CustomizationRequestStatus::ChangesRequested->value],
            'pending_requests' => $pendingRequests,
            'approved_requests' => $statusMap[CustomizationRequestStatus::Approved->value],
            'rejected_requests' => $statusMap[CustomizationRequestStatus::Rejected->value],
            'cancelled_requests' => $statusMap[CustomizationRequestStatus::Cancelled->value],
            'total_quotations' => array_sum($quotationMap),
            'draft_quotations' => $quotationMap[QuotationStatus::Draft->value],
            'sent_quotations' => $quotationMap[QuotationStatus::Sent->value],
            'accepted_quotations' => $quotationMap[QuotationStatus::Accepted->value],
            'expired_quotations' => $quotationMap[QuotationStatus::Expired->value],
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
        $monthlyDesigns = $this->monthlyModelSeries(
            BoatCustomizationDraft::query()->where('status', '!=', SavedDesignStatus::Archived->value),
            'updated_at',
            $from,
            $to,
        );

        $recentDesigns = BoatCustomizationDraft::query()
            ->with(['customer:id,full_name,phone_number', 'boatModel:id,name,model_number,thumbnail_path', 'previewImages', 'creator:id,name'])
            ->where('status', '!=', SavedDesignStatus::Archived->value)
            ->where(function (Builder $q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->when($from, fn (Builder $q) => $q->where('updated_at', '>=', $from))
            ->when($to, fn (Builder $q) => $q->where('updated_at', '<=', $to))
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->limit(6)
            ->get()
            ->map(function (BoatCustomizationDraft $design) {
                $preview = $design->previewImages->firstWhere('preview_angle', 'perspective')
                    ?? $design->previewImages->first();

                return [
                    'id' => $design->id,
                    'reference_number' => $design->reference_number ?? sprintf('DES-%06d', $design->id),
                    'title' => $design->title ?: ($design->boatModel?->name ?? 'Boat Design'),
                    'status' => $design->status->value,
                    'status_label' => $design->status->label(),
                    'customer_name' => $design->customer?->full_name ?? 'Walk-in / Unassigned',
                    'customer_phone' => $design->customer?->phone_number,
                    'boat_model_name' => $design->boatModel?->name ?? 'Fishing Boat',
                    'boat_name' => $design->configuration['boatName']['text'] ?? '',
                    'preview_url' => $preview
                        ? route('admin.saved-designs.asset-preview', ['id' => $design->id, 'uuid' => $preview->uuid], false)
                        : ($design->preview_image_path ? PublicAssetUrl::web($design->preview_image_path) : PublicAssetUrl::web($design->boatModel?->thumbnail_path)),
                    'updated_at' => $design->updated_at?->toIso8601String(),
                ];
            })
            ->values()
            ->all();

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
                'actor_name' => $log->actor?->name ?? 'Admin',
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
            ->withCount([
                'customizationDrafts as designs_count' => fn (Builder $q) => $q->where('status', '!=', SavedDesignStatus::Archived->value),
                'orders as orders_count',
                'customizationRequests as requests_count',
            ])
            ->orderByDesc('designs_count')
            ->orderByDesc('orders_count')
            ->orderByDesc('requests_count')
            ->orderBy('boat_models.id')
            ->limit(5)
            ->get()
            ->filter(fn (BoatModel $m) => ((int) $m->designs_count + (int) $m->orders_count + (int) $m->requests_count) > 0)
            ->map(fn (BoatModel $model) => [
                'id' => $model->id,
                'name' => $model->name,
                'model_number' => $model->model_number,
                'thumbnail_url' => PublicAssetUrl::web($model->thumbnail_path),
                'requests_count' => (int) $model->designs_count + (int) $model->orders_count,
                'designs_count' => (int) $model->designs_count,
                'orders_count' => (int) $model->orders_count,
            ])
            ->values()
            ->all();

        $monthlyQuotations = $this->monthlyModelSeries(Quotation::query(), 'quotation_date', $from, $to);
        $monthlyOrders = $this->monthlyModelSeries(Order::query(), 'order_date', $from, $to);

        $totalOrdersCount = array_sum($orderMap);
        $orderStatusDistribution = [];
        foreach (OrderStatus::cases() as $oStatus) {
            $count = $orderMap[$oStatus->value];
            $orderStatusDistribution[] = [
                'status' => $oStatus->value,
                'label' => $oStatus->label(),
                'count' => $count,
                'percentage' => $totalOrdersCount > 0 ? round(($count / $totalOrdersCount) * 100, 1) : 0.0,
            ];
        }

        $recentQuotations = Quotation::query()
            ->with(['customer:id,full_name', 'boatModel:id,name'])
            ->when($from, fn (Builder $q) => $q->whereDate('quotation_date', '>=', $from->toDateString()))
            ->when($to, fn (Builder $q) => $q->whereDate('quotation_date', '<=', $to->toDateString()))
            ->orderByDesc('quotation_date')
            ->orderByDesc('id')
            ->limit(5)
            ->get()
            ->map(fn (Quotation $q) => [
                'id' => $q->id,
                'quotation_number' => $q->quotation_number,
                'customer_name' => $q->customer_snapshot['full_name'] ?? $q->customer?->full_name ?? 'Customer',
                'boat_model_name' => $q->boat_snapshot['name'] ?? $q->boatModel?->name ?? 'Fishing Boat',
                'grand_total' => (string) $q->grand_total,
                'currency' => $q->currency,
                'status' => $q->status->value,
                'status_label' => $q->status->label(),
                'quotation_date' => $q->quotation_date?->toDateString(),
            ])
            ->values()
            ->all();

        $recentOrders = Order::query()
            ->with(['customer:id,full_name', 'boatModel:id,name'])
            ->when($from, fn (Builder $q) => $q->whereDate('order_date', '>=', $from->toDateString()))
            ->when($to, fn (Builder $q) => $q->whereDate('order_date', '<=', $to->toDateString()))
            ->orderByDesc('order_date')
            ->orderByDesc('id')
            ->limit(6)
            ->get()
            ->map(fn (Order $o) => [
                'id' => $o->id,
                'order_number' => $o->order_number,
                'design_reference' => $o->design_reference,
                'customer_name' => $o->customer_snapshot['full_name'] ?? $o->customer?->full_name ?? 'Customer',
                'boat_model_name' => $o->boat_snapshot['name'] ?? $o->boatModel?->name ?? 'Fishing Boat',
                'grand_total' => (string) $o->grand_total,
                'advance_payment' => (string) ($o->advance_payment ?? '0.00'),
                'remaining_balance' => (string) ($o->remaining_balance ?? $o->grand_total),
                'currency' => $o->currency,
                'status' => $o->status->value,
                'status_label' => $o->status->label(),
                'order_date' => $o->order_date?->toDateString(),
            ])
            ->values()
            ->all();

        return [
            'stats' => $stats,
            'status_distribution' => $statusDistribution,
            'order_status_distribution' => $orderStatusDistribution,
            'monthly_requests' => $monthlyRequests,
            'monthly_designs' => $monthlyDesigns,
            'monthly_quotations' => $monthlyQuotations,
            'monthly_orders' => $monthlyOrders,
            'recent_designs' => $recentDesigns,
            'recent_requests' => $recentRequests,
            'recent_quotations' => $recentQuotations,
            'recent_orders' => $recentOrders,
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
    private function monthlyModelSeries(Builder $query, string $dateColumn, ?Carbon $from, ?Carbon $to): array
    {
        $end = $to ? $to->copy()->startOfMonth() : now()->startOfMonth();
        $start = $from ? $from->copy()->startOfMonth() : $end->copy()->subMonths(5);

        if ($start->gt($end)) {
            $start = $end->copy();
        }
        if ($start->diffInMonths($end) > 11) {
            $start = $end->copy()->subMonths(11);
        }

        $driver = DB::connection()->getDriverName();
        $monthExpr = $driver === 'sqlite'
            ? "strftime('%Y-%m', {$dateColumn})"
            : "DATE_FORMAT({$dateColumn}, '%Y-%m')";

        $counts = $query
            ->whereDate($dateColumn, '>=', $start->copy()->startOfMonth()->toDateString())
            ->whereDate($dateColumn, '<=', $end->copy()->endOfMonth()->toDateString())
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
