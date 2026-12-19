<?php

namespace App\Services\Admin;

use App\Enums\CustomizationRequestStatus;
use App\Enums\SavedDesignStatus;
use App\Models\Customer;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Validation\ValidationException;

class AdminCustomerService
{
    /**
     * @param  array<string, mixed>  $filters
     */
    public function paginate(array $filters, int $perPage = 15): LengthAwarePaginator
    {
        $search = isset($filters['search']) ? trim((string) $filters['search']) : '';
        $hasActivity = $filters['has_requests'] ?? null;
        $sortBy = (string) ($filters['sort_by'] ?? 'created_at');
        $sortDir = strtolower((string) ($filters['sort_dir'] ?? 'desc')) === 'asc' ? 'asc' : 'desc';

        $allowedSorts = ['id', 'full_name', 'phone_number', 'created_at', 'customization_requests_count', 'saved_designs_count', 'orders_count'];
        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'created_at';
        }

        return Customer::query()
            ->with(['user:id,name,email'])
            ->withCount([
                'drafts as saved_designs_count' => fn (Builder $q) => $q->where('status', '!=', SavedDesignStatus::Archived->value),
                'orders',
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
                        ->orWhere('address', 'like', $like)
                        ->orWhere('notes', 'like', $like);
                });
            })
            ->when($hasActivity === 'with_designs', fn (Builder $query) => $query->has('drafts'))
            ->when($hasActivity === 'with_orders', fn (Builder $query) => $query->has('orders'))
            ->when($hasActivity === 'with_requests' || $hasActivity === true || $hasActivity === '1', function (Builder $query) {
                $query->where(function (Builder $sub) {
                    $sub->has('drafts')->orHas('orders')->orHas('customizationRequests');
                });
            })
            ->when($hasActivity === 'no_requests' || $hasActivity === false || $hasActivity === '0', function (Builder $query) {
                $query->doesntHave('drafts')->doesntHave('orders')->doesntHave('customizationRequests');
            })
            ->orderBy($sortBy, $sortDir)
            ->orderByDesc('id')
            ->paginate($perPage)
            ->withQueryString();
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function create(array $data): Customer
    {
        return Customer::query()->create([
            'full_name' => trim((string) $data['full_name']),
            'phone_number' => trim((string) $data['phone_number']),
            'email' => isset($data['email']) && trim((string) $data['email']) !== ''
                ? strtolower(trim((string) $data['email']))
                : null,
            'address' => isset($data['address']) && trim((string) $data['address']) !== ''
                ? trim((string) $data['address'])
                : null,
            'notes' => isset($data['notes']) && trim((string) $data['notes']) !== ''
                ? trim((string) $data['notes'])
                : null,
        ]);
    }

    /**
     * Update current customer profile fields without altering immutable snapshots.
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
            'notes' => array_key_exists('notes', $data)
                ? (trim((string) $data['notes']) !== '' ? trim((string) $data['notes']) : null)
                : $customer->notes,
        ]);

        return $customer->fresh();
    }

    public function delete(Customer $customer): void
    {
        $hasLinks = $customer->drafts()->exists()
            || $customer->orders()->exists()
            || $customer->customizationRequests()->exists();

        if ($hasLinks) {
            throw ValidationException::withMessages([
                'customer' => ['This customer has linked saved designs or orders and cannot be permanently deleted.'],
            ]);
        }

        $customer->delete();
    }
}
