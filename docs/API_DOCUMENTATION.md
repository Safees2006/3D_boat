# API Documentation — BoatCraft REST API v1

## Base URL

- **Versioned API Base**: `/api/v1`
- **Content-Type**: `application/json` (all `/api/*` routes return JSON regardless of `Accept` header)

## Authentication & Guest Access

BoatCraft uses **Laravel Sanctum** (`auth:sanctum` middleware) for authenticated mobile/API clients and SHA-256 hashed guest access tokens (`X-Guest-Token`) for unauthenticated customization drafts, uploads, and submitted requests:

- **Mobile App (Flutter)**: Send `Authorization: Bearer <token>` when signed in. Guest flows receive `data.guest_token` and the `X-Guest-Token` response header on creation/upload and pass `X-Guest-Token: <token>` on follow-up read/update/delete calls.
- **First-Party Web / SPA**: Stateful web requests under `/web/customization-*` use CSRF + session-backed `GuestAccessTokenStore` token storage alongside owner policies.

## Standard Response Envelopes

### Success (Single Object / Action)

```json
{
  "success": true,
  "message": "OK",
  "data": {}
}
```

### Success (Paginated Collection)

Collection endpoints accept `page` and `per_page` (`1`–`100`, default `15`) and return:

```json
{
  "success": true,
  "message": "OK",
  "data": [],
  "meta": {
    "current_page": 1,
    "from": 1,
    "last_page": 5,
    "per_page": 15,
    "to": 15,
    "total": 72
  },
  "links": {
    "first": "http://localhost:8000/api/v1/boats?page=1",
    "last": "http://localhost:8000/api/v1/boats?page=5",
    "prev": null,
    "next": "http://localhost:8000/api/v1/boats?page=2"
  }
}
```

### Error Response

```json
{
  "success": false,
  "message": "Error summary message.",
  "errors": null
}
```

For `422 Unprocessable Entity` validation failures, `errors` contains a field-keyed map of error arrays:

```json
{
  "success": false,
  "message": "The given data was invalid.",
  "errors": {
    "email": ["The email field is required."]
  }
}
```

### Standard HTTP Status Codes

- `200 OK` — Successful read/update
- `201 Created` — Resource created
- `401 Unauthorized` — Missing or invalid Sanctum token/session
- `403 Forbidden` — Authenticated user lacks policy/role permission
- `404 Not Found` — Route or resource does not exist
- `422 Unprocessable Entity` — Request validation failed
- `429 Too Many Requests` — Rate limit exceeded
- `500 Internal Server Error` — Unexpected server error (sanitized when `APP_DEBUG=false`)

---

## Currently Implemented Endpoints

### `GET /api/v1/health`

- **Auth**: Public
- **Description**: API readiness check and version metadata.
- **Response (`200`)**:

```json
{
  "success": true,
  "message": "BoatCraft API v1 is operational.",
  "data": {
    "status": "healthy",
    "app": "BoatCraft",
    "api_version": "v1",
    "timestamp": "2026-12-15T04:30:00+00:00"
  }
}
```

### `GET /api/v1/user`

- **Auth**: `auth:sanctum`
- **Description**: Returns the currently authenticated user profile.
- **Response (`200`)**: Standardized `success` envelope with the `User` object in `data`.
- **Response (`401`)**: Standardized `error` envelope (`Unauthenticated.`).

### `GET /api/user` *(Starter Compatibility)*

- **Auth**: `auth:sanctum`
- **Description**: Legacy starter route retained for compatibility; new integrations must use `/api/v1/user`.

### `GET /api/boat-categories` *(and `/api/v1/boat-categories`)*

- **Auth**: Public (`throttle:catalogue-api`, 60 req/min)
- **Query Params**: `search` (nullable string, max 100), `page` (int), `per_page` (1–100, default 15)
- **Description**: Returns paginated active boat categories ordered by `sort_order, id` with published/active `boat_models_count`.

### `GET /api/boat-models` *(and `/api/v1/boat-models`)*

- **Auth**: Public (`throttle:catalogue-api`, 60 req/min)
- **Query Params**:
  - `search` (nullable string, max 100; matches `name` or `model_number`)
  - `category` (nullable category `slug`)
  - `size` (`small` `< 5.5m`, `medium` `5.5m–8.0m`, `large` `> 8.0m`)
  - `featured` (boolean `0`/`1`/`true`/`false`)
  - `page`, `per_page` (1–100, default 15)
- **Description**: Returns paginated active & published boat models with mobile-accessible `thumbnail_url` (`http(s)://...`), verified `dimensions`, `category`, and `has_3d_model`. Returns `422` validation envelope on invalid query parameters.

### `GET /api/boat-models/{slug}` *(and `/api/v1/boat-models/{slug}`)*

- **Auth**: Public (`throttle:catalogue-api`, 60 req/min)
- **Description**: Returns detailed model metadata, gallery `images` (`image_url`), and `active_asset` (`asset_version`, `glb_url`, `customization_schema`). Returns `404` JSON envelope for unpublished, inactive, or missing slugs.

### `GET /api/boat-models/{slug}/customization-options` *(and `/api/v1/boat-models/{slug}/customization-options`)*

- **Auth**: Public (`throttle:catalogue-api`, 60 req/min)
- **Description**: Returns `asset_available`, `asset` (including `orientation` and `scale`), dynamic `parts` (`key`, `label`, `category`, `meshes`, `defaultColor`, `allowCustomHex`, `isCustomizable`, `allowedColors`), `default_colors`, `supported_patterns`, compatible active `design_patterns`, compatible active `stickers`, `default_configuration`, `default_camera_view`, and `features` for initializing the web or Flutter 3D configurator. Returns `404` JSON envelope for unpublished, inactive, or missing slugs.

### `GET /api/boat-models/{slug}/default-configuration` *(and `/api/v1/boat-models/{slug}/default-configuration`)*

- **Auth**: Public (`throttle:catalogue-api`, 60 req/min)
- **Description**: Returns the active asset version's saved `default_camera_view` and `default_configuration` payload for initializing a first-time boat customization session cleanly.

### `GET /api/boat-models/{slug}/design-patterns` *(and `/api/v1/boat-models/{slug}/design-patterns`)*

- **Auth**: Public (`throttle:catalogue-api`, 60 req/min)
- **Description**: Returns active, UV-compatible decorative `design_patterns` assigned to the boat model and its active GLB asset.

### `GET /api/boat-models/{slug}/stickers` *(and `/api/v1/boat-models/{slug}/stickers`)*

- **Auth**: Public (`throttle:catalogue-api`, 60 req/min)
- **Description**: Returns active `stickers` compatible with the boat model and its active GLB asset (`code`, `name`, `category`, `image_url`, `default_scale`, `default_rotation`, `supports_color_customization`).

---

### `POST /api/customization-assets` *(and `/api/v1/customization-assets`)*

- **Auth**: Public or Sanctum (`throttle:customization-uploads`, 30 req/min)
- **Content-Type**: `multipart/form-data`
- **Fields**:
  - `file`: required image (`png`, `jpg`, `jpeg`, `webp`), max `8192 KB`, verified dimensions `16px..4096px` via `finfo` + `getimagesizefromstring()`
  - `asset_type`: required (`custom_logo` | `preview_image`)
  - `preview_angle`: nullable (`perspective` | `front` | `back` | `left` | `right` | `top`)
- **Description**: Stores uploaded custom logos or rendered 3D preview images on the private `local` disk with randomized filenames, associating ownership with the Sanctum user or issuing an `X-Guest-Token` + `data.guest_token`. Returns `asset` (`uuid`, `asset_type`, `mime_type`, `file_size`, `width`, `height`, `preview_angle`, `url`) and a temporary signed `preview_url`. Unattached temporary assets expire after `24` hours (`config('boatcraft.temp_asset_expiration_hours')`).

### `POST /api/customization-drafts` *(and `/api/v1/customization-drafts`)*

- **Auth**: Public or Sanctum (`throttle:customization-writes`, 30 req/min)
- **Body**: `{ "boat_model_slug": "...", "title": "...", "configuration": { /* schemaVersion: 2 */ } }`
- **Description**: Validates `configuration` strictly against the boat model's active `boat_model_assets.customization_schema` (`BoatCustomizationService`), stores a `30`-day draft tied to `user_id` or an unguessable SHA-256 `access_token_hash`, links any owned `customLogo.assetId`, and returns `201` with `draft`, `restore_url`, and `guest_token` (for guests).

### `GET /api/customization-drafts/{draft}` *(and `/api/v1/customization-drafts/{draft}`)*

- **Auth**: Policy-enforced (`BoatCustomizationDraftPolicy`: matching Sanctum user or valid `X-Guest-Token` / session token)
- **Description**: Returns `draft` and `restore` payload (`compatible`, `boatModel` pointing to the exact saved historical `model_version` GLB asset, `draft.configuration`, `logoPreviewUrl`). Returns `403` for unauthorized callers and `410 Gone` for expired drafts.

### `PUT /api/customization-drafts/{draft}` *(and `/api/v1/customization-drafts/{draft}`)*

- **Auth**: Policy-enforced (`BoatCustomizationDraftPolicy`, `throttle:customization-writes`) + `X-Guest-Token` when guest
- **Body**: `{ "title": "...", "configuration": { /* schemaVersion: 2 */ } }`
- **Description**: Updates an existing draft in place, refreshes `expires_at`, and re-validates configuration against the referenced model asset version.

### `DELETE /api/customization-drafts/{draft}` *(and `/api/v1/customization-drafts/{draft}`)*

- **Auth**: Policy-enforced (`BoatCustomizationDraftPolicy`) + `X-Guest-Token` when guest
- **Description**: Permanently deletes the authorized draft record and returns `200` confirmation envelope.

### `POST /api/customization-requests` *(and `/api/v1/customization-requests`)*

- **Auth**: Public or Sanctum (`throttle:customization-writes`, 30 req/min)
- **Body (`application/json` or `multipart/form-data`)**:
  - `boat_model_slug`: required published slug
  - `source_draft_id`: nullable authorized draft ID
  - `idempotency_key`: nullable string (`max:100`) to prevent duplicate submissions on retries/refreshes (returns `200` with existing request)
  - `customer`: `{ "full_name": "required min:2", "phone_number": "required regex:/^\\+?[0-9\\s\\-()]{7,20}$/", "email": "nullable email:rfc", "address": "nullable max:500" }`
  - `additional_requirements`: nullable string (`max:2000`)
  - `confirmed`: required accepted boolean
  - `configuration`: required `schemaVersion: 2` payload (validates colours, pattern IDs, sticker IDs, font settings, and private `customLogo.assetId` ownership; rejects `blob:`/`data:` URIs)
  - `preview_asset_ids`: nullable array (`max:6`) of uploaded preview asset UUIDs
  - `previews`: nullable map (`previews[perspective]`, etc.) of image files uploaded in the same multipart request
- **Description**: Runs inside a DB transaction to lock the sequential `request_reference_counters` row (`BC-YYYY-000001`), snapshots customer & boat metadata, sets initial status `submitted` (ignoring any client-supplied status), records initial `customization_request_status_histories` row, attaches logos/previews, and returns `request`, `confirmation_url`, `pdf_url`, and guest token (`201` on creation, `200` on idempotent replay).

### `GET /api/customization-requests` *(and `/api/v1/customization-requests`)*

- **Auth**: `auth:sanctum` required (`401` for guests)
- **Query Params**: `status` (nullable valid `CustomizationRequestStatus`: `submitted`, `under_review`, `changes_requested`, `approved`, `rejected`, `cancelled`), `page`, `per_page` (`1..100`, default `15`)
- **Description**: Returns paginated customization requests owned by the authenticated user ordered by `submitted_at DESC, id DESC`.

### `GET /api/customization-requests/{reference}` *(and `/api/v1/customization-requests/{reference}`)*

- **Auth**: Policy-enforced (`CustomizationRequestPolicy`: matching `user_id` or valid `X-Guest-Token` / session token)
- **Description**: Returns full immutable snapshot details (`customer_snapshot`, `boat_snapshot`, `configuration`, `assets` with temporary signed URLs, and `status_histories`). Returns `403` for unauthorized callers and `404` for unknown references.

---

## Boat Configuration Payload Schema (`schemaVersion: 2`)

Persisted in `boat_customization_drafts.configuration` and `customization_requests.configuration`. Binary image data and `blob:` object URLs are strictly rejected by `BoatCustomizationService`; uploaded custom logos reference the private `CustomizationRequestAsset` UUID in `customLogo.assetId`:

```json
{
  "schemaVersion": 2,
  "boatModelSlug": "fishing-boat-prototype",
  "modelVersion": "1.0.0-prototype",
  "colors": {
    "Hull_Main": "#2563EB",
    "Hull_Bottom": "#172554",
    "Interior": "#4EACE5",
    "Bow": "#FFFFFF",
    "Stern": "#2563EB",
    "Gunwale": "#FFFFFF",
    "Rubber_Beading": "#181C21",
    "Design_01": "#06B6D4",
    "Design_02": "#FFFFFF",
    "Design_03": "#DC2626"
  },
  "designPattern": {
    "patternId": "classic_stripe",
    "primaryColor": "#06B6D4",
    "secondaryColor": "#FFFFFF",
    "accentColor": "#DC2626"
  },
  "boatName": {
    "text": "OCEAN STAR",
    "fontFamily": "sans",
    "fontSize": 42,
    "fontWeight": "700",
    "color": "#FFFFFF",
    "outlineColor": "#0F172A",
    "positionX": 52,
    "positionY": 42,
    "rotation": 0,
    "side": "both"
  },
  "stickers": [
    {
      "id": "stk-1734240000000-ab12c",
      "stickerId": "fish-sailfish",
      "color": "#FFFFFF",
      "positionX": 30,
      "positionY": 48,
      "size": 46,
      "rotation": 0,
      "side": "both"
    }
  ],
  "customLogo": {
    "assetId": "01941234-5678-7abc-8def-0123456789ab",
    "fileName": "yard-emblem.png",
    "mimeType": "image/png",
    "fileSizeBytes": 48210,
    "width": 512,
    "height": 512,
    "positionX": 34,
    "positionY": 52,
    "size": 45,
    "rotation": 0,
    "side": "both"
  },
  "updatedAt": "2026-12-15T05:30:00.000Z"
}
```

---

## Administrative REST APIs *(Phase 06, Simplified Single-Role Admin)*

All administrative endpoints are mounted under both `/api/admin/*` and `/api/v1/admin/*`, require `auth:sanctum` + active Admin account (`users.role = 'admin'` and `is_active = true`, enforced by `EnsureActiveAdmin` and Policy checks), and apply `throttle:admin-api` (`120 req/min`). Every active Admin account has equal access to all administrative modules. Customer accounts and deactivated admin accounts receive `403`. Internal notes, token hashes, password hashes, and private disk paths are never exposed on public/customer endpoints.

### Dashboard
- `GET /api/admin/dashboard` — Query params: `date_from`, `date_to`. Returns live aggregated KPIs (`stats`), `status_distribution`, `monthly_requests`, `recent_requests`, `recent_activity`, and `top_boat_models`.

### Customization Requests Management
- `GET /api/admin/customization-requests` — Paginated list supporting `search` (reference, customer name/phone, boat name, boat model), `status`, `boat_model_id`, `assigned_to` (`unassigned` or user ID), `assigned_to_me`, `date_from`, `date_to`, `sort_by`, `sort_dir`, `per_page`.
- `GET /api/admin/customization-requests/{reference}` — Full inspection payload restoring original historical GLB `model_version` (never substitutes newer active asset if unavailable), preview/logo download URLs, allowed transitions, notes, status histories, and activity logs.
- `PATCH /api/admin/customization-requests/{reference}/status` — Validates transitions (`Submitted -> Under Review | Cancelled`, `Under Review -> Approved | Rejected | Changes Requested | Cancelled`, `Changes Requested -> Under Review | Cancelled`; `Approved`/`Rejected`/`Cancelled` are terminal). Optional `expected_current_status` enforces optimistic concurrency; `reason` is required for `rejected`, `changes_requested`, and `cancelled`.
- `PATCH /api/admin/customization-requests/{reference}/assignment` — Assign (`assigned_to` active Admin ID) or unassign (`null`), logging audit history.
- `GET /api/admin/customization-requests/{reference}/history` — Returns `status_histories` and `activity_logs`.
- `GET /api/admin/customization-requests/{reference}/notes` & `POST /api/admin/customization-requests/{reference}/notes` — Private administrative notes (`content`, 2..2000 chars).

### Customers Management
- `GET /api/admin/customers` — Paginated customers with `customization_requests_count`, `approved_requests_count`, `pending_requests_count`; supports `search`, `has_requests`, sorting.
- `GET /api/admin/customers/{id}` — Customer details + request summary counts.
- `PATCH /api/admin/customers/{id}` — Updates current customer contact fields without altering immutable `customer_snapshot` stored inside submitted requests.
- `GET /api/admin/customers/{id}/customization-requests` — Paginated requests belonging to the customer.

### System Users *(All Users Created Here Are Active/Inactive Admin Accounts)*
- `GET /api/admin/users` — Paginated Admin accounts (`search`, `status`).
- `POST /api/admin/users` — Create an Admin account (`name`, `email`, `password`, `password_confirmation`, optional `phone_number`, optional `is_active`).
- `GET /api/admin/users/{id}` — Retrieve Admin user details without password hash.
- `PATCH /api/admin/users/{id}` — Update Admin user details/optional password/active status (guards final active Admin; revokes tokens on password/deactivation changes).
- `PATCH /api/admin/users/{id}/status` — Activate/deactivate Admin account (`is_active` boolean; blocks disabling self or final active Admin and revokes Sanctum tokens).

### Admin Notifications
- `GET /api/admin/notifications` — Paginated database notifications for authenticated active admin (`page`, `per_page`).
- `PATCH /api/admin/notifications/{id}/read` — Marks single notification read and returns `unread_count`.
- `POST /api/admin/notifications/read-all` — Marks all unread notifications read.

### Dynamic Boat & Design Management *(Phase 07)*
- **Boat Categories**: `GET|POST /api/admin/boat-categories`, `GET|PUT|PATCH|DELETE /api/admin/boat-categories/{id}`, `PATCH /api/admin/boat-categories/{id}/status` (supports image upload, unique slug generation, and reference delete guard).
- **Boat Models & Publishing**: `GET|POST /api/admin/boat-models`, `GET|PUT|PATCH|DELETE /api/admin/boat-models/{id}`, `PATCH /api/admin/boat-models/{id}/status`, `GET /api/admin/boat-models/{id}/publish-check` (7-point readiness checklist), `PATCH /api/admin/boat-models/{id}/publish`, `POST /api/admin/boat-models/{id}/images`, `PATCH /api/admin/boat-models/{id}/images/reorder`, `DELETE /api/admin/boat-models/{id}/images/{imageId}`.
- **3D Model Assets**: `GET|POST /api/admin/boat-model-assets` (multipart `.glb` upload validated server-side via `GlbInspector`), `GET|PUT|PATCH|DELETE /api/admin/boat-model-assets/{id}`, `PATCH /api/admin/boat-model-assets/{id}/activate` (safe version switching without overwriting historical assets).
- **Customizable Parts**: `GET|POST /api/admin/boat-parts`, `POST /api/admin/boat-parts/seed-defaults`, `GET|PUT|PATCH|DELETE /api/admin/boat-parts/{id}`, `PATCH /api/admin/boat-parts/{id}/status`, `PATCH /api/admin/boat-parts/{id}/colors` (assign approved `Color` IDs to part & sync schema).
- **Colour Palette**: `GET|POST /api/admin/colors`, `GET|PUT|PATCH|DELETE /api/admin/colors/{id}`, `PATCH /api/admin/colors/{id}/status`.
- **Design Patterns**: `GET|POST /api/admin/design-patterns`, `POST /api/admin/design-patterns/import-defaults`, `GET|PUT|PATCH|DELETE /api/admin/design-patterns/{id}`, `PATCH /api/admin/design-patterns/{id}/status`, `PATCH /api/admin/design-patterns/{id}/compatibility` (validates `uv_mask` patterns require `has_uv_map` GLBs).
- **Stickers**: `GET|POST /api/admin/stickers`, `POST /api/admin/stickers/import-defaults`, `GET|PUT|PATCH|DELETE /api/admin/stickers/{id}`, `PATCH /api/admin/stickers/{id}/status`, `PATCH /api/admin/stickers/{id}/compatibility`.
- **Default Configurations**: `GET|PUT /api/admin/boat-model-assets/{assetId}/default-configuration` (persists asset-scoped default configuration & `default_camera_view` without modifying existing drafts or submitted requests).

### Boat Pricing, Quotations & Manufacturing Orders *(Phase 08)*

Mounted under both `/api/*` and `/api/v1/*`:

#### Admin Pricing Rules (`auth:sanctum` + `EnsureActiveAdmin`)
- `GET /api/admin/boat-pricing-rules` — Paginated pricing rules (`search`, `boat_model_id`, `category`, `is_active`, `per_page`).
- `POST /api/admin/boat-pricing-rules` — Create pricing rule (enforces null `unit_price` when unconfigured vs `is_free = true`).
- `PUT|PATCH /api/admin/boat-pricing-rules/{id}` & `DELETE /api/admin/boat-pricing-rules/{id}` — Update or remove rule without modifying historical quotations or orders.

#### Admin Quotations (`auth:sanctum` + `EnsureActiveAdmin`)
- `GET /api/admin/quotations` — Paginated quotations (`search`, `status`, `customer_id`, `boat_model_id`, `date_from`, `date_to`, `sort_by`, `sort_dir`, `per_page`).
- `POST /api/admin/quotations` — Create quotation from an `Approved` customization request (`QT-YYYY-000001`), computing totals via backend `Money` integer cents; optionally `issue_immediately`.
- `GET /api/admin/quotations/{id}` & `PUT|PATCH /api/admin/quotations/{id}` — Retrieve quotation (with revisions, items, acceptances, delivery logs, historical 3D model metadata, and `private_notes`) or update draft quotation.
- `POST /api/admin/quotations/{id}/send` — Issue draft quotation to customer and generate/log delivery link (`X-Guest-Token` / `?token=`).
- `POST /api/admin/quotations/{id}/revise` — Create an immutable numbered revision, mark prior revisions `is_superseded`, and re-issue (`sent`).
- `POST /api/admin/quotations/{id}/cancel` — Cancel quotation (`reason`).
- `GET /api/admin/quotations/{id}/history` & `GET /api/admin/quotations/{id}/pdf` — Audit history and downloadable PDF (never includes `private_notes`).
- `POST /api/admin/quotations/{id}/convert-to-order` — Atomically convert an `accepted` quotation into a confirmed manufacturing order (`ORD-YYYY-000001`).

#### Admin Manufacturing Orders (`auth:sanctum` + `EnsureActiveAdmin`)
- `GET /api/admin/orders` — Paginated orders (`search`, `status`, `boat_model_id`, `date_from`, `date_to`, `per_page`).
- `GET /api/admin/orders/{id}` — Full order detail preserving exact accepted 3D asset version, configuration, pricing items, milestone timeline, and private `order_notes`.
- `PATCH /api/admin/orders/{id}/status` — Transition `OrderStatus`, optionally update schedule dates (`estimated_production_start_date`, `estimated_completion_date`, `delivery_date`) and `customer_visible` milestone flag.
- `GET /api/admin/orders/{id}/history` & `POST /api/admin/orders/{id}/notes` — Order milestone history and private Admin yard notes.

#### Customer Quotations & Orders (`routes/api/sales.php` — Sanctum User or `X-Guest-Token`)
- `GET /api/quotations` *(requires `auth:sanctum`)* — Paginated list of non-draft quotations belonging to the authenticated customer.
- `GET /api/quotations/{reference}` — Customer-safe quotation view (explicitly excludes `private_notes`). Accessible to owning Sanctum user or matching `X-Guest-Token` / `?token=`.
- `GET /api/quotations/{reference}/pdf` — Downloadable quotation PDF.
- `POST /api/quotations/{reference}/accept` — Confirm `revision_number`, `confirm_configuration`, `confirm_pricing`, `confirm_terms` (`throttle:customization-writes`).
- `POST /api/quotations/{reference}/decline` & `POST /api/quotations/{reference}/request-changes` — Customer decline or revision request (`remarks` required on change requests).
- `GET /api/orders` *(requires `auth:sanctum`)* — Paginated confirmed orders for authenticated customer.
- `GET /api/orders/{reference}` & `GET /api/orders/{reference}/history` — Customer-safe order details, historical 3D specs, and `customer_visible` milestones (strictly excludes `order_notes`).

---

## Mobile Integration & OpenAPI / Postman Package *(Phase 09 Complete)*

Full mobile request/response payloads, JS WebView bridge specifications, and client architecture are documented in:
- [docs/MOBILE_API_DOCUMENTATION.md](MOBILE_API_DOCUMENTATION.md)
- [docs/MOBILE_INTEGRATION.md](MOBILE_INTEGRATION.md)
- [docs/openapi/boatcraft-mobile-v1.openapi.yaml](openapi/boatcraft-mobile-v1.openapi.yaml)
- [docs/postman/BoatCraft-Mobile-API.postman_collection.json](postman/BoatCraft-Mobile-API.postman_collection.json)

### Added Phase 09 `/api/v1/*` Endpoints

| Endpoint Group | Endpoints | Notes |
| --- | --- | --- |
| Mobile Auth (`/api/v1/auth/*`, `throttle:mobile-auth` 10/min) | `POST /register`, `POST /login`, `POST /forgot-password`, `POST /reset-password`, `GET /me`, `PATCH /me`, `PUT /password`, `POST /logout`, `POST /logout-all` | Customer role only (blocks `admin` `403` and inactive accounts `403`), Sanctum Bearer token with `mobile_token_expiration_days` (`30`) |
| Mobile WebView Launcher | `POST /api/v1/mobile/webview-session` | Authenticated customer requests a single-use 60s launch URL (`/mobile/webview-launch?code=...`) for `/mobile/boats/{slug}/customize` |
| Draft & PDF Parity | `GET /api/v1/customization-drafts`, `PATCH /api/v1/customization-drafts/{draft}`, `GET /api/v1/customization-requests/{reference}/pdf` | Paginated owner drafts + `application/pdf` stream (Sanctum owner or `X-Guest-Token` / `?token=`) |
| Status Filtering Parity | `GET /api/v1/quotations?status=...`, `GET /api/v1/orders?status=...` | Validated status filtering; customer quotations exclude `Draft` |
| Customer Notifications | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/{id}/read`, `POST /api/v1/notifications/read-all` | Customer-scoped DB notifications excluding internal admin notes |
