<?php

namespace App\Services\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Models\Customer;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;

class AdminCustomerService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $hasRequests = $filters['has_requests'] ?? null;
        $sortBy = (string) ($filters['sort_by'] ?? 'created_at');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = ['id', 'full_name', 'phone_number', 'created_at', 'customization_requests_count'];
        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'created_at';
        }

        return Customer::query()
            ->with(['user:id,name,email'])
            ->withCount([
                'customizationRequests',
                'customizationRequests as approved_requests_count' => fn (Builder $q) => $q->where('status', CustomizationRequestStatus::Approved->value),
                'customizationRequests as pending_requests_count' => fn (Builder $q) => $q->whereIn('status', [
                    CustomizationRequestStatus::Submitted->value,
                    CustomizationRequestStatus::UnderReview->value,
                    CustomizationRequestStatus::ChangesRequested->value,
                ]),
            ])
            ->when($search !== '', function (Builder $query) use ($search) {
                $like = '%'.addcslashes($search, '%_\\').'%';
                $query->where(function (Builder $sub) use ($like) {
                    $sub->where('full_name', 'like', $like)
                        ->orWhere('phone_number', 'like', $like)
                        ->orWhere('email', 'like', $like)
                        ->orWhere('address', 'like', $like);
                });
            })
            ->when($hasRequests === 'with_requests' || $hasRequests === true || $hasRequests === '1', function (Builder $query) {
                $query->has('customizationRequests');
            })
            ->when($hasRequests === 'no_requests' || $hasRequests === false || $hasRequests === '0', function (Builder $query) {
                $query->doesntHave('customizationRequests');
            })
            ->orderBy($sortBy, $sortDir)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * Update current customer profile fields without altering immutable request snapshots.
     *
     * @param  array<string, mixed>  $data
     */
    public function update(Customer $customer, array $data): Customer
    {
        $customer->update([
            'full_name' => trim((string) $data['full_name']),
            'phone_number' => trim((string) $data['phone_number']),
            'email' => isset($data['email']) && trim((string) $data['email']) !== ''
                ? strtolower(trim((string) $data['email']))
                : null,
            'address' => isset($data['address']) && trim((string) $data['address']) !== ''
                ? trim((string) $data['address'])
                : null,
        ]);

        return $customer->fresh();
    }
}
