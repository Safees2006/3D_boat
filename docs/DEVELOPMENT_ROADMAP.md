# Development Roadmap — BoatCraft

## Phase 01: Project Initialization & Architecture Preparation *(Completed)*
- Audit existing Laravel 12, React 19, Inertia v2, Tailwind v4, MySQL, and Sanctum setup.
- Enable Sanctum `HasApiTokens` on `User` and configure standardized JSON envelopes + exception handling for `/api/*`.
- Separate Customer, Admin, and API v1 route and directory boundaries.
- Create persistent project memory (`AGENTS.md`, `docs/*.md`) and verify baseline tests & build.

## Phase 02: Interactive 3D Fishing Boat Configurator (Prototype) *(Completed)*
- Imported `fishing_boat_prototype.glb` into `public/models/boats/fishing_boat_prototype.glb` and mapped all 23 meshes into 10 customizable boat parts.
- Installed React 19-compatible `three`, `@react-three/fiber`, `@react-three/drei`, and `@types/three`.
- Built `/boat-configurator` with responsive desktop/mobile layout, 360° orbit/zoom/touch controls, camera angle presets, lighting/shadows, real-time swatch & custom HEX colour updates, reset controls, and API-ready `BoatConfigurationPayload` state.

## Phase 03: Advanced 3D Fishing Boat Design and Personalization *(Completed)*
- Inspected `fishing_boat_prototype.glb` geometry (`1089` indexed vertices, `121` X-slices, missing `TEXCOORD_0`) and built sheerline-normalized curved hull UV projection + normal-offset graphic overlays (`hull-graphics-renderer.ts`).
- Implemented 6 design templates (`plain`, `classic_stripe`, `wave`, `arrow`, `shark`, `multi_colour`) with preview thumbnails and Primary/Secondary/Accent colour customization.
- Implemented multilingual boat name rendering (English, Tamil, Sinhala via Noto Sans Tamil/Sinhala + Unicode canvas) with font, size, weight, outline, X/Y position, rotation, and Port/Starboard/Both placement without mirroring.
- Implemented a 12-sticker library across 6 categories (`fish`, `shark`, `dolphin`, `anchor`, `marine_symbols`, `decorative`) with multi-sticker placement, sizing, rotation, color, and removal.
- Implemented client-side validated PNG/JPEG/WebP custom logo upload (transparent PNG support, 5 MB limit, transient local `ObjectURL` preview separated from serialized `BoatConfigurationPayload`).
- Upgraded UI into 5 tabbed sections with Undo, Redo, Reset Section, and Reset All (`schemaVersion: 2`).

## Phase 04: Customer Website and Boat Catalogue *(Completed)*
- Designed and migrated `boat_categories`, `boat_models`, `boat_model_images`, and `boat_model_assets` with factories and `BoatCatalogueSeeder`.
- Built marine-themed `CustomerLayout` with centralized CSS theme tokens (`#092D40`, `#126B9A`, `#0891B2`, `#F4F7FA`, `#FFFFFF`, `#F59E0B`).
- Implemented Customer Home (`/`), searchable/filterable/paginated Boat Catalogue (`/boats`), Boat Details (`/boats/{slug}`), dynamic 3D Configurator (`/boats/{slug}/customize`), and Customization Review modal (`CustomizationReviewModal`) without fake submission.
- Implemented rate-limited public REST APIs (`/api/boat-categories`, `/api/boat-models`, `/api/boat-models/{slug}`, `/api/boat-models/{slug}/customization-options` and `/api/v1/*` equivalents) with mobile-accessible asset URLs and Pest feature tests.

## Phase 05: Save and Submit Boat Customization Requests *(Completed)*
- Migrated `customers`, `boat_customization_drafts`, `request_reference_counters`, `customization_requests`, `customization_request_assets`, and `customization_request_status_histories`.
- Implemented draft save, in-place update, `/saved-designs`, and historical GLB version restoration (`/boats/{slug}/customize?draft={id}`) with policy + SHA-256 guest token protection (`GuestAccessTokenStore`).
- Added 6-angle real Three.js canvas preview capture (`perspective`, `front`, `back`, `left`, `right`, `top`) with PNG/JPEG downloads and automatic camera restoration.
- Built dedicated `/boats/{slug}/customize/review` page with customer contact form, strict server-side customization normalization (`BoatCustomizationService`), concurrency-safe `BC-YYYY-000001` reference generation (`RequestReferenceGenerator`), idempotency deduplication, private asset uploads + signed URLs, confirmation page, and Dompdf summary download (`/customization-requests/{reference}/pdf`).
- Exposed mobile-ready REST APIs (`/api/customization-assets`, `/api/customization-drafts*`, `/api/customization-requests*` and `/api/v1/*` aliases) with `X-Guest-Token`, Sanctum auth, pagination, and full Pest coverage.

## Phase 06: User Roles, Mobile Auth API & Admin Dashboard
- Add role support (`customer`, `admin`, `staff`) and role-based policies for administrative access.
- Implement Sanctum token auth endpoints (`/api/v1/auth/login`, `/register`, `/logout`, `/me`) for Flutter mobile integration.
- Build the `/admin/*` Inertia dashboard to manage boat models, versioned GLB assets, and review/update submitted `customization_requests` statuses (recording `customization_request_status_histories`).

## Phase 07: Admin Quotations, Notifications & Extended Configurator Assets
- Add quotation management, engineering/admin notes, accessory/material catalog management, and real email/notification triggers for status transitions.
- Expand GLB production models with native UV unwrapping and mount points.

## Phase 08: Flutter Mobile App Integration & Production Hardening
- Validate complete REST API v1 contract against Flutter mobile client requirements.
- End-to-end API contract verification, scheduled pruning of expired temporary assets/drafts, load checks, and release documentation.
