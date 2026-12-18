# BoatCraft Flutter Mobile Integration & Handover Guide

> **Repository Status Note**: The BoatCraft workspace contains the centralized **Laravel 12 + Sanctum backend**, **React + Three.js 3D Configurator**, **Admin Portal**, and **Mobile WebView 3D Configurator (`/mobile/boats/{slug}/customize`)**. No native Flutter repository exists inside `c:\xampp\htdocs\BoatCraft`; this package provides complete backend readiness, verified REST APIs, Postman/OpenAPI specs, and implementation instructions for the Flutter mobile application.

---

## 1. System Architecture Overview

```text
Flutter App (Android / iOS)
 ├── Native Screens (Riverpod / Dio / FlutterSecureStorage / GoRouter)
 │    ├── Home, Catalogue, Boat Details
 │    ├── Saved Designs, Customization Review & Submit
 │    ├── My Requests, Quotations (Accept/Decline/Change Request), Order Tracking
 │    └── Account Auth & Notifications
 │
 └── Interactive 3D Configurator (webview_flutter)
      ├── Exchanges Sanctum/Guest token via POST /api/v1/mobile/webview-session
      ├── Loads 60s single-use GET /mobile/webview-launch?code=...
      └── Opens clean WebView UI at GET /mobile/boats/{slug}/customize
           └── Communicates via versioned JSON bridge (BoatCraftFlutterBridge / BoatCraftBridge)
```

- **Shared Centralized Backend & Database**: Mobile and Website share the exact same Laravel 12 backend, MySQL database, versioned `boat_model_assets`, `BoatCustomizationService`, `Admin` portal workflow, quotation engine, and order lifecycle.
- **Single Admin Architecture**: BoatCraft uses a single `admin` role (`users.role = 'admin'`) strictly on the Admin Web/API portal. Customer mobile registration issues `customer` accounts (`users.role = 'customer'`) only, and Admin accounts are blocked (`403`) from mobile customer login and mobile WebView launch endpoints.

---

## 2. Environment Configuration (`dev` vs `prod`)

Never hardcode `localhost` or local filesystem paths in production mobile builds. Use `--dart-define`:

| Environment | `API_BASE_URL` | `WEB_ORIGIN` |
| --- | --- | --- |
| Android Emulator (Local Laravel) | `http://10.0.2.2:8000/api/v1` | `http://10.0.2.2:8000` |
| iOS Simulator (Local Laravel) | `http://127.0.0.1:8000/api/v1` | `http://127.0.0.1:8000` |
| Physical Device on LAN | `http://<LAN_IP>:8000/api/v1` | `http://<LAN_IP>:8000` |
| Production | `https://api.yourdomain.com/api/v1` | `https://yourdomain.com` |

---

## 3. Recommended Flutter Project Structure & Packages

### Stable Dependencies (`pubspec.yaml`)
- `dio` (`^5.7.0`) — HTTP client with timeouts, interceptors, multipart uploads, and retry guard
- `flutter_secure_storage` (`^9.2.4`) — Encrypted storage for `bearer_token` and per-resource `X-Guest-Token` map
- `flutter_riverpod` (`^2.6.1`) — State management & async repositories
- `go_router` (`^14.6.0`) — Bottom-tab shell (`Home`, `Boats`, `Saved Designs`, `My Requests`, `Account`) + deep-links
- `webview_flutter` (`^4.10.0`) + `webview_flutter_android` / `webview_flutter_wkwebview` — Mobile 3D Configurator container
- `image_picker` (`^1.1.2`) — Custom PNG/JPEG/WebP boat logo upload
- `cached_network_image` (`^3.4.1`) — Catalogue thumbnails & preview galleries
- `open_filex` / `path_provider` — Save & open downloaded Request and Quotation PDFs

### Folder Layout

```text
lib/
 ├── core/
 │    ├── config/env_config.dart
 │    ├── network/{dio_client.dart,auth_interceptor.dart,api_exception.dart}
 │    ├── storage/secure_token_store.dart
 │    ├── theme/{boatcraft_tokens.dart,boatcraft_theme.dart}
 │    └── router/app_router.dart
 ├── features/
 │    ├── auth/{data,providers,presentation}
 │    ├── catalogue/{data,providers,presentation}
 │    ├── configurator/{data,providers,presentation/mobile_configurator_webview.dart}
 │    ├── drafts/{data,providers,presentation}
 │    ├── requests/{data,providers,presentation}
 │    ├── quotations/{data,providers,presentation}
 │    ├── orders/{data,providers,presentation}
 │    └── notifications/{data,providers,presentation}
 └── main.dart
```

---

## 4. Flutter Marine Theme Tokens (Light & Dark Mode)

Do **not** import Astryx React components into Flutter. Mirror the verified BoatCraft marine palette natively using `ThemeData`:

- **Primary Navy**: `#092D40` (`BoatCraftColors.navy`)
- **Ocean Blue (`colorScheme.primary`)**: `#126B9A` (Light) / `#0891B2` (Dark)
- **Marine Teal (`colorScheme.secondary`)**: `#0891B2` (Light) / `#06B6D4` (Dark)
- **Scaffold Background**: `#F4F7FA` (Light) / `#020617` (Dark)
- **Card / Surface**: `#FFFFFF` (Light) / `#0F172A` (Dark)
- **Accent Orange (`warning` / CTA highlights)**: `#F59E0B`
- **Typography**: `InstrumentSans` (with Noto Sans Sinhala / Tamil system fallback)

---

## 5. Authentication & Guest Token Flow

1. **Guest Browsing & Customization**: Customers do NOT need to log in to browse boats, customize in 3D, upload logos, save drafts, submit customization requests, view quotations, accept quotations, or track orders.
   - Whenever `POST /customization-assets`, `POST /customization-drafts`, or `POST /customization-requests` creates a guest resource, save the returned `data.guest_token` (also returned in `X-Guest-Token` header) securely in `flutter_secure_storage`, keyed by resource UUID/ID/reference.
   - Send `X-Guest-Token: <token>` on follow-up `GET`/`PUT`/`PATCH`/`DELETE` calls for that guest resource.
2. **Customer Sanctum Auth (`/api/v1/auth/*`)**:
   - `POST /auth/register` creates a `customer` user and returns a 30-day Sanctum Bearer token (`abilities: ['customer']`).
   - `POST /auth/login` authenticates active `customer` users (`403` for Admin or inactive accounts).
   - Store `bearer_token` exclusively in `flutter_secure_storage`. Clear on `401 Unauthorized` and redirect cleanly to login/guest choice.

---

## 6. Mobile 3D Configurator WebView & Secure JS Bridge

### A. Secure Scoped Session Launch (No Tokens in URLs)
1. Call `POST /api/v1/mobile/webview-session` with `{ "boat_model_slug": "...", "draft_id": 12, "theme": "light" }` (passing `Authorization: Bearer ...` if signed in, or `X-Guest-Token` if opening a guest draft).
2. Server responds with a **60-second, single-use opaque `launch_url`** (`/mobile/webview-launch?code=...`).
3. Load `launch_url` inside `WebViewController`. Laravel redeems and destroys the single-use code server-side, sets a scoped HTTP session for that customer/draft, and redirects cleanly to `/mobile/boats/{slug}/customize` (excluding website header, footer, and Admin chrome).
4. **Origin & Navigation Lock (`NavigationDelegate`)**:
   - Allow navigations ONLY to your trusted `WEB_ORIGIN` (`/mobile/*`, `/customization-assets/*`, `boat-models` GLB/image assets).
   - Block untrusted third-party URLs or open external links outside WebView.
   - Never inject admin tokens or disable TLS certificate checks (`onReceivedSslError` must reject invalid certificates in production).
5. **Vite Production Bundle & Flutter Error Layout Safety**:
   - Always run `npm run build` and ensure no stale `public/hot` file remains in production; Laravel's `ResolveMobileViteAssets` middleware automatically bypasses loopback Vite HMR servers (`[::1]` / `127.0.0.1` / `localhost`) for `/mobile/*` routes and non-loopback/mobile clients so the WebView always receives compiled `/build/assets/*` JS/CSS bundles.
   - Native Flutter WebView error overlays and loading placeholders must wrap column content inside `LayoutBuilder` + `SingleChildScrollView` (or `Expanded`/`Flexible`) rather than rigid fixed-height `Column`s so small Android devices never trigger `RenderFlex overflow` (`BOTTOM OVERFLOWED BY ... PIXELS`) and always keep Retry buttons visible.

### B. Outbound WebView Events (`window.BoatCraftFlutterBridge.postMessage` & iOS `window.webkit.messageHandlers.BoatCraftBridge.postMessage`)

All events follow:
```json
{
  "bridgeVersion": 1,
  "type": "configurator:ready",
  "eventId": "evt-1734240000000-ab12c3",
  "timestamp": "2026-12-17T06:00:00.000Z",
  "payload": {}
}
```

| Event `type` | Trigger | Payload Summary |
| --- | --- | --- |
| `configurator:ready` | Mobile workspace mounted | `{ boatModelSlug, boatModelName, modelVersion, assetAvailable, schemaVersion: 2 }` |
| `boat:loaded` | Three.js GLB finished loading | `{ boatModelSlug, modelVersion, partsCount }` |
| `configuration:changed` | Any color, pattern, boat name, sticker, or logo update | `{ boatModelSlug, modelVersion, draftId, configuration }` |
| `draft:saved` | Customer tapped Save Design & API returned `200`/`201` | `{ draftId, boatModelSlug, modelVersion, updatedAt, guestToken, configuration }` |
| `draft:restored` | Restored initial draft or inbound `restore_configuration` | `{ draftId, boatModelSlug, modelVersion, configuration }` |
| `preview:generated` | 6-angle 3D JPEG previews captured | `{ boatModelSlug, angles, previews }` (`data:image/jpeg;base64,...`) |
| `logo:uploaded` | Custom logo uploaded to `/web/customization-assets` | `{ assetUuid, previewUrl, customLogo }` |
| `review:requested` | Customer tapped Review & Submit inside WebView | `{ boatModelSlug, modelVersion, draftId, configuration, logoUrl, previews }` |
| `request:submitted` | Reserved confirmation event type | `{ referenceNumber, submittedAt }` |
| `configurator:error` | WebGL unsupported, draft restore failure, upload/save failure | `{ code, message }` |

### C. Inbound Flutter → WebView Commands (`runJavaScript`)

Call `window.__boatcraftMobileCommand({...})` (validated for `bridgeVersion: 1` and command whitelist):
- `restore_configuration`: `{ bridgeVersion: 1, command: "restore_configuration", payload: { configuration: { ... } } }`
- `capture_preview`: `{ bridgeVersion: 1, command: "capture_preview", payload: { angles: ["perspective", "front", "left"] } }`
- `set_camera_view`: `{ bridgeVersion: 1, command: "set_camera_view", payload: { preset: "left" } }`
- `reset_customization`: `{ bridgeVersion: 1, command: "reset_customization" }`
- `undo`: `{ bridgeVersion: 1, command: "undo" }`
- `redo`: `{ bridgeVersion: 1, command: "redo" }`

---

## 7. Network Resilience, Idempotency & Performance Rules

- **Idempotent Request Submission**: Generate a client UUID `idempotency_key` once when opening the Submit Request form and reuse that exact `idempotency_key` across automatic or user-triggered retries so slow mobile networks never create duplicate `BC-YYYY-*` records.
- **Safe vs Non-Idempotent Retries**: Auto-retry only `GET`/`HEAD` requests on transient timeouts (`connectTimeout: 15s`, `receiveTimeout: 25s`); never auto-retry `POST`/`PUT`/`PATCH` mutations unless an `idempotency_key` is present.
- **3D & Asset Performance**:
  - Catalogue screens display thumbnail JPEGs/WebPs (`thumbnail_url`), NEVER loading GLBs inside list items.
  - Only `/mobile/boats/{slug}/customize` mounts Three.js WebGL when opened.
  - Existing prototype GLBs (`public/models/boats/fishing_boat_prototype.glb` and uploaded versions up to `25 MB`) are capped by server validation (`config/boatcraft.php`: `25600 KB`, `256` meshes, `128` materials). Keep GLB textures <= `1024x1024` / `2048x2048` and enable Android WebView hardware acceleration (`android:hardwareAccelerated="true"`).
- **Scheduled Maintenance**: Run Laravel scheduler (`php artisan schedule:run`), which runs `boatcraft:prune-expired` daily at `02:30` to prune expired drafts and orphaned temporary upload files.

---

## 8. Postman & OpenAPI Artifacts

- Collection: [docs/postman/BoatCraft-Mobile-API.postman_collection.json](postman/BoatCraft-Mobile-API.postman_collection.json)
- Local Env: [docs/postman/BoatCraft-Local.postman_environment.json](postman/BoatCraft-Local.postman_environment.json)
- Production Example Env: [docs/postman/BoatCraft-Production.example.postman_environment.json](postman/BoatCraft-Production.example.postman_environment.json)
- OpenAPI 3.0 Spec: [docs/openapi/boatcraft-mobile-v1.openapi.yaml](openapi/boatcraft-mobile-v1.openapi.yaml)

---

## 9. Remaining Limitations & Developer Next Steps

1. Native Flutter UI screens (`.dart` codebase) are not present in this repository and must be built inside the mobile repo against the finalized `/api/v1/*` contract, Postman collection, and WebView JS bridge documented above.
2. Android & iOS physical-device WebGL performance and file picker checks must be executed once the Flutter shell repository runs on Android/iOS targets.
3. Push notification delivery (FCM) requires registering your Google Firebase credentials inside Laravel when mobile push tokens are introduced; until then, in-app DB notifications (`/api/v1/notifications*`) store and expose all real request, quotation, and order updates cleanly.
4. `ext-gd` is currently disabled in local XAMPP `php.ini`: PDF generation (`customization-requests/{ref}/pdf`) embeds JPEG 3D previews cleanly, while inline PNG logo thumbnail embedding inside Dompdf requires enabling `extension=gd`.
