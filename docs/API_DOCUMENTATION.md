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
- **Description**: Returns `asset_available`, `asset`, `parts`, `default_colors`, `supported_patterns`, and `features` for initializing the web or Flutter 3D configurator. Returns `404` JSON envelope for unpublished, inactive, or missing slugs.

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

## Planned API v1 Modules (Future Phases)

| Phase | Endpoint Group | Purpose |
| --- | --- | --- |
| Phase 06 | `/api/v1/auth/*` | Mobile login, registration, logout, token revocation, profile |
| Phase 06+ | `/api/v1/admin/*` | Admin management for boat models, GLB assets, and request status workflow |
