# Quotation & Order Workflow — BoatCraft (Phase 08)

This document defines the architecture, monetary precision rules, status workflows, historical 3D preservation, security controls, and UI/API parity for **Phase 08 — Boat Pricing, Quotations and Order Management**.

---

## 1. Pricing Architecture

- **Database Storage (`boat_pricing_rules`)**: Monetary prices use `decimal(12, 2)` columns (`unit_price`, `subtotal`, `discount_value`, `discount_amount`, `tax_rate`, `tax_amount`, `grand_total`).
- **Default Currency**: `LKR` (Sri Lankan Rupee), configurable via `config/boatcraft.php` (`BOATCRAFT_DEFAULT_CURRENCY`, `supported_currencies` including `LKR` and `USD`).
- **Explicit Free vs. Unconfigured Distinction**:
  - `is_free = true` (`unit_price = 0.00` or explicitly marked free): option is explicitly free and displayed as **Included / Free**.
  - `is_free = false` and `unit_price = null`: pricing has not been configured yet; displayed as **Unconfigured (Manual Quote)** without fabricating default prices.
- **Categories (`PricingRuleCategory`)**: `base_boat`, `body_color`, `interior_color`, `design_pattern`, `sticker`, `boat_name`, `custom_logo`, `other`. Supports `fixed`, `per_unit`, and `manual` charge types as well as `is_optional` add-on suggestions.
- **No Retroactive Mutation**: Updating or deleting pricing rules never changes historical `quotations`, `quotation_items`, `quotation_revisions`, `orders`, or `order_items`.

---

## 2. Backend Monetary Calculation Rules (`App\Support\Money` & `BoatPricingCalculatorService`)

All financial totals are computed and validated strictly on the backend using integer minor units (cents) rather than floating-point numbers:

1. Parse decimals strictly to integer minor units (`Money::toCents`) supporting fractional quantities (`scale = 2`).
2. Compute each line amount (`Money::lineAmountCents`) cleanly and sum line totals into `subtotal_cents`.
3. Compute `discount_amount`:
   - `none`: `0` cents
   - `fixed`: `discount_value` in cents (validated not to exceed `subtotal`)
   - `percentage`: `discount_value` (`0` to `100`) applied via integer rounding (`Money::percentageOfCents`)
4. Compute taxable base (`subtotal_cents - discount_cents`).
5. Compute `tax_amount` only when `tax_rate` is explicitly configured (otherwise `0.00` and `tax_rate = null`; no invented tax rates).
6. Compute `grand_total = taxable_base + tax_amount` (`Money::fromCents`).

---

## 3. Reference Number Generators

Handled atomically inside database transactions by `App\Services\RequestReferenceGenerator` (`request_reference_counters` with `lockForUpdate()`):

- **Quotation Number**: `{quotation_prefix}-{YEAR}-{000001}` (default `QT-2026-000001`).
- **Order Number**: `{order_prefix}-{YEAR}-{000001}` (default `ORD-2026-000001`).

Both prefixes are configurable in `config/boatcraft.php` (`quotation_prefix`, `order_prefix`).

---

## 4. Quotation Creation, Revisions & Status Transitions

- **Eligible Requests**: Quotations can be created from `Approved` customization requests (`AdminQuotationController@create` at `/admin/quotations/create/{reference}`).
- **Status Machine (`QuotationStatus`)**:
  - `draft` -> Editable draft; can be updated or issued (`sent`), or `cancelled`.
  - `sent` -> Issued to customer; eligible for customer `accepted`, `declined`, `changes_requested`, automatic `expired` (when `valid_until` passes), Admin `revise`, or Admin `cancelled`.
  - `changes_requested` -> Eligible for Admin revision (`revise`) which increments `current_revision_number`, inserts an immutable `quotation_revisions` snapshot + marks prior revisions `is_superseded = true`, and re-issues (`sent`), or Admin `cancelled`.
  - `accepted` -> Ready for one-click conversion to a manufacturing order (`convert_to_order`), or cancellation prior to conversion.
  - `declined` / `expired` -> May be revised (`revise`) into a new active revision by Admin or cancelled (`expired`/`declined`).
  - `converted_to_order` / `cancelled` -> Terminal states.
- **PDF Generation (`QuotationPdfService`)**: Renders `resources/views/pdf/quotation.blade.php` including itemized pricing, totals, vessel snapshot, customer snapshot, and customer notes — **strictly excluding `private_notes` and `order_notes`**.

---

## 5. Customer Quotation Portal, Acceptance & Order Conversion

- **Portal Access**: Authenticated customer ownership (`user_id`) OR unguessable SHA-256 guest access token (`access_token_hash`, passed via `?token=` query link or `X-Guest-Token` header and remembered in session via `GuestAccessTokenStore`). Internal notes (`private_notes`) are never serialized to customer portals, PDFs, or APIs.
- **Revision-Locked Acceptance (`quotation_acceptances`)**:
  - Customer must confirm: (1) customized 3D boat configuration, (2) itemized pricing & grand total, and (3) terms and conditions.
  - Submitting compares `revision_number` against `quotation.current_revision_number` and checks expiry outside throwing rollback traps so overdue quotations persist as `Expired` cleanly.
  - Acceptance records `quotation_acceptances`, logs `quotation_status_histories`, and dispatches `QuotationAcceptedNotification` to active admins.
- **Conversion to Order (`AdminOrderService` / `AdminQuotationService::convertToOrder`)**:
  - Atomic database transaction guarded by `lockForUpdate()` and `orders.quotation_id` unique constraint (prevents duplicate order conversion on concurrent clicks).
  - Requires `quotation.status === accepted`.
  - Clones customer, boat, configuration, pricing, line items (`order_items`), and exact `boat_model_asset_id` + `model_version` into `orders`.
  - Marks quotation `converted_to_order`, logs `order_status_histories`, and dispatches `OrderCreatedNotification`.

---

## 6. Manufacturing Order Workflow & Customer Tracking

- **Order Status Machine (`OrderStatus`)**:
  - `confirmed` -> `awaiting_production` | `in_production` | `cancelled`
  - `awaiting_production` -> `in_production` | `cancelled`
  - `in_production` -> `quality_inspection` | `ready_for_delivery` | `cancelled`
  - `quality_inspection` -> `ready_for_delivery` | `in_production` | `cancelled`
  - `ready_for_delivery` -> `delivered` | `cancelled`
  - `delivered` / `cancelled` -> Terminal
- **Timeline & Tracking**: Supports `customer_visible` milestone status entries and private `order_notes` (Admin-only). Customer tracking (`/orders/{reference}`) hides all `order_notes` and non-`customer_visible` status history remarks, and restores the exact historical 3D GLB configuration (`HistoricalModelPayload`) matching the accepted build.

---

## 7. Security & Architecture Rules

- Single-role Admin architecture (`users.role = 'admin'`, active check via `EnsureActiveAdmin` + `BoatPricingRulePolicy`, `QuotationPolicy`, `OrderPolicy`); no Super Admin or Staff roles.
- Frontend never computes authoritative totals; `BoatPricingCalculatorService` recalculates and persists all subtotal, discount, tax, and grand total fields.
- Asset deletion guards prevent removing `boat_models` or `boat_model_assets` referenced by any `quotations`, `quotation_revisions`, or `orders`.
- Dashboard metrics display `Total Confirmed Order Value` for non-cancelled orders and explicitly avoid mislabeling it as received cash revenue.
