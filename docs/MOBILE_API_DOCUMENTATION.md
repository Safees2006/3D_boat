# BoatCraft Mobile REST API Documentation (`v1`)

- **Base URL (Local Dev)**: `http://127.0.0.1:8000/api/v1` (Android emulator: `http://10.0.2.2:8000/api/v1`)
- **Base URL (Production)**: Configured via `--dart-define=API_BASE_URL=https://api.yourdomain.com/api/v1`
- **Response Format**: `application/json` across all `/api/v1/*` routes (`success`, `message`, `data`, optional `meta`/`links` for pagination, optional `errors` for validation).

---

## 1. Authentication & Security Headers

| Header | When Required |
| --- | --- |
| `Accept: application/json` | Every request |
| `Authorization: Bearer <sanctum_token>` | Authenticated customer routes & customer-owned draft/request/quotation/order/notification calls |
| `X-Guest-Token: <plain_guest_token>` | Guest access to single drafts, assets, submitted customization requests, quotations, or orders |

### HTTP Status Codes
- `200 OK` — Read/update/idempotent replay succeeded
- `201 Created` — New record/token/session created
- `401 Unauthorized` — Missing, expired, or revoked Sanctum Bearer token
- `403 Forbidden` — Admin/inactive account rejected, or caller lacks policy/guest-token ownership
- `404 Not Found` — Missing resource or unpublished/inactive boat
- `410 Gone` — Expired draft or expired WebView launch code
- `422 Unprocessable Entity` — FormRequest or domain state validation failure (`errors` object present)
- `429 Too Many Requests` — Rate limit exceeded (`mobile-auth`: 10/min, `catalogue-api`: 60/min, `customization-writes`: 30/min, `customization-uploads`: 30/min)

---

## 2. Mobile Customer Authentication (`/api/v1/auth/*`)

| Method & Path | Auth | Request Payload / Params | Success Response |
| --- | --- | --- | --- |
| `POST /auth/register` | Public (`mobile-auth`) | `{ name, email, phone_number?, password, password_confirmation, device_name? }` | `201`: `{ token, token_type: "Bearer", expires_at, user }` (`role: "customer"` only) |
| `POST /auth/login` | Public (`mobile-auth`) | `{ email, password, device_name? }` | `200`: `{ token, token_type: "Bearer", expires_at, user }` (`403` for admin/inactive) |
| `GET /auth/me` | `auth:sanctum` | — | `200`: `CustomerUserResource` (`customer_profile`, `counts: { drafts, requests, unread_notifications }`) |
| `PATCH /auth/me` | `auth:sanctum` | `{ name, email, phone_number?, address? }` | `200`: Updated `CustomerUserResource` |
| `POST /auth/logout` | `auth:sanctum` | — | `200`: Revokes current Bearer token |
| `POST /auth/logout-all` | `auth:sanctum` | — | `200`: Revokes all tokens for customer |
| `POST /auth/forgot-password` | Public (`mobile-auth`) | `{ email }` | `200`: Generic acknowledgement |
| `POST /auth/reset-password` | Public (`mobile-auth`) | `{ token, email, password, password_confirmation }` | `200`: Resets password & revokes old tokens |

---

## 3. Boat Catalogue & Configurator Options (`/api/v1/boat-*`)

All catalogue endpoints enforce `active` + `published` visibility and `throttle:catalogue-api` (`60 req/min`):

- `GET /boat-categories?search=&page=1&per_page=15` — Paginated active categories (`id, name, slug, description, image_url, boat_models_count`).
- `GET /boat-models?search=&category=&size=&featured=&page=1&per_page=15` — Paginated boats (`size`: `small|medium|large`). Includes mobile-accessible `thumbnail_url` and verified `dimensions`.
- `GET /boat-models/{slug}` — Detailed metadata, gallery `images` (`image_url`), verified specs (`nullable` when unverified), and `active_asset` (`asset_version, glb_url, orientation, scale`).
- `GET /boat-models/{slug}/customization-options` — Complete backend-driven configurator options: `asset_available`, `asset`, `parts`, `default_colors`, `supported_patterns`, `design_patterns`, `stickers`, `default_configuration`, `default_camera_view`, `features`.
- `GET /boat-models/{slug}/default-configuration` — Active asset's saved `default_camera_view` and `default_configuration` (`schemaVersion: 2`).
- `GET /boat-models/{slug}/design-patterns` — Active UV-compatible decorative patterns for the boat.
- `GET /boat-models/{slug}/stickers` — Active compatible marine stickers (`image_url`, `default_scale`, `default_rotation`, `supports_color_customization`).

---

## 4. Mobile WebView Session Exchange

- **`POST /api/v1/mobile/webview-session`** (`Sanctum` customer OR guest with optional `X-Guest-Token`):
  - **Body**: `{ "boat_model_slug": "fishing-boat-prototype", "draft_id": null, "theme": "light" }`
  - **Response (`201`)**: `{ "launch_url": "http://.../mobile/webview-launch?code=...", "expires_in_seconds": 60, "boat_model_slug": "...", "draft_id": null }`
  - **Security**: Exchanging an opaque 60s single-use code ensures long-lived Sanctum tokens never enter browser query strings. Admin tokens receive `403`.

---

## 5. Assets, Drafts & Requests

### Customization Assets
- `POST /customization-assets` (`multipart/form-data`: `file` PNG/JPG/WebP <= 8 MB, `asset_type: custom_logo|preview_image`, `preview_angle?`):
  - Validates MIME magic bytes & dimensions (`16px..4096px`). Returns `asset` (`uuid`, `url`) + 60-minute `preview_url` + `guest_token` (for guests).
- `GET /customization-assets/{uuid}` (web root route, supports `Authorization: Bearer` or `X-Guest-Token`).

### Saved Designs (`BoatCustomizationDraft`)
- `GET /customization-drafts?boat_model_slug=&page=1&per_page=15` (`auth:sanctum` required) — Paginated non-expired drafts ordered by `updated_at DESC, id DESC`.
- `POST /customization-drafts` — Saves new 30-day draft (`boat_model_slug`, `title?`, `configuration` matching `schemaVersion: 2`). Returns `201` with `draft`, `restore_url`, and `guest_token` (for guests).
- `GET /customization-drafts/{draft}` — Policy/`X-Guest-Token` authorized restore payload (`compatible`, `boatModel` preserving exact historical GLB version, `draft.configuration`, `logoPreviewUrl`). Returns `410` if expired.
- `PUT|PATCH /customization-drafts/{draft}` — Updates draft configuration/title and refreshes expiration.
- `DELETE /customization-drafts/{draft}` — Deletes authorized draft.

### Customization Requests
- `POST /customization-requests` (`application/json` or `multipart/form-data`):
  - Required: `boat_model_slug`, `customer: { full_name, phone_number, email?, address? }`, `confirmed: true`, `configuration` (`schemaVersion: 2`).
  - Optional: `idempotency_key`, `source_draft_id`, `additional_requirements`, `preview_asset_ids[]`, `previews[]`.
  - Returns `201` (or `200` on idempotent replay) with `BC-YYYY-000001` reference number, `request`, `confirmation_url`, `pdf_url`, and `guest_token` (for guests).
- `GET /customization-requests?status=&page=1&per_page=15` (`auth:sanctum` required) — Customer's own request history.
- `GET /customization-requests/{reference}` (Auth or `X-Guest-Token`) — Snapshot, assets, and status timeline (excludes private admin notes).
- `GET /customization-requests/{reference}/pdf` (Auth or `X-Guest-Token`) — Downloads summary PDF (`application/pdf`).

---

## 6. Quotations & Order Tracking

### Quotations
- `GET /quotations?status=&page=1&per_page=15` (`auth:sanctum`) — Excludes internal `draft` quotations; supports status filtering (`sent|viewed|accepted|declined|changes_requested|expired|cancelled`).
- `GET /quotations/{reference}` (Auth or `X-Guest-Token`) — Returns full issued quotation, itemized lines, totals, validity, terms, and revision history (never `private_notes`).
- `GET /quotations/{reference}/pdf` (Auth or `X-Guest-Token`) — Downloads official Quotation PDF.
- `POST /quotations/{reference}/accept` — `{ revision_number?, confirm_configuration: true, confirm_pricing: true, confirm_terms: true, remarks? }`. Prevents stale revisions, expired, cancelled, or already accepted quotations.
- `POST /quotations/{reference}/decline` — `{ remarks? }`.
- `POST /quotations/{reference}/request-changes` — `{ remarks }` (min 3 chars).

### Orders
- `GET /orders?status=&page=1&per_page=15` (`auth:sanctum`) — Paginated customer orders (`confirmed|awaiting_production|in_production|quality_inspection|ready_for_delivery|delivered|cancelled`).
- `GET /orders/{reference}` (Auth or `X-Guest-Token`) — Full accepted customization, itemized pricing, delivery dates, and `customer_visible` timeline.
- `GET /orders/{reference}/history` (Auth or `X-Guest-Token`) — Tracking status & `customer_visible` milestone timeline.

---

## 7. Customer Notifications (`/api/v1/notifications*`, `auth:sanctum`)

- `GET /notifications?unread=0&page=1&per_page=15` — Paginated database notifications (`request_status_changed`, `quotation_issued`, `quotation_revised`, `order_confirmed`, `order_status_updated`).
- `GET /notifications/unread-count` — Returns `{ unread_count }`.
- `POST /notifications/{notification}/read` — Marks single customer-owned notification read (`404` for other users).
- `POST /notifications/read-all` — Marks all unread notifications for current customer read.
