<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\CustomerOrderService;
use App\Support\GuestAccessTokenStore;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class CustomerOrderController extends Controller
{
    public function __construct(
        private CustomerOrderService $customerOrderService,
    ) {}

    public function show(Request $request, string $reference): Response
    {
        $order = Order::query()
            ->with(['customer'])
            ->where('order_number', $reference)
            ->firstOrFail();

        $token = GuestAccessTokenStore::resolveOrderToken($request, $reference);
        if (! Gate::forUser($request->user())->allows('viewCustomer', [$order, $token])) {
            abort(403, 'Valid customer authorization or order tracking token is required.');
        }

        if ($token !== null) {
            GuestAccessTokenStore::rememberOrderToken($request, $reference, $token);
        }

        return Inertia::render('customer/order-show', [
            'order' => $this->customerOrderService->customerPayload($order),
        ]);
    }
}
