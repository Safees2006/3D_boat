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

## Phase 06: Admin Dashboard and Customization Request Management *(Completed — Simplified Single-Role Admin)*
- Uses a single administrative role (`users.role = 'admin'`, migrated safely via `2026_12_15_090000_simplify_admin_role_and_remove_rbac_tables.php`), active-account flags, and secure `AdminSeeder` + `boatcraft:create-admin` Artisan command without hardcoded passwords. All future administration modules must follow this single-role Admin architecture.
- Built separate `/admin/login` authentication (`AdminLoginRequest`, rate-limiting, session regeneration, no public admin registration) and `EnsureActiveAdmin` middleware + Policies protecting `/admin/*` and `/api/admin/*`.
- Created collapsible marine `AdminLayout` with dark/light mode, DB-backed admin notifications dropdown, and clean navigation (keeping unimplemented future modules hidden).
- Built `/admin/dashboard` with real aggregate KPIs, date-range filters, Monthly Requests & Status Distribution charts, top boat models, and recent activity.
- Built `/admin/customization-requests` (search, multi-filter, sort, pagination, formula-safe CSV export) and `/admin/customization-requests/{reference}` featuring Read-Only 3D vessel restoration with fullscreen mode, exact historical GLB version loading, stored preview downloads, PDF summary download, atomic locked status transitions, reviewer assignment, private internal notes, and immutable audit history.
- Built `/admin/customers` (+ customer detail view preserving historical request snapshots), `/admin/users` (Admin user drawer CRUD with final active Admin protection & token revocation), `/admin/profile`, and full `/api/admin/*` + `/api/v1/admin/*` REST APIs.

## Phase 06.1: Admin Dashboard Frontend UI Development *(Completed — Single-Role Admin)*
- Modularized `AdminLayout` into dedicated components: `AdminSidebar` (`Main Menu`: Dashboard, Customization Requests, Customers, `Boat Management` collapsible submenu with 7 visibly disabled upcoming items; `System`: System Users, Settings; collapsed-mode tooltips, mobile drawer, and bottom user avatar/name/profile/logout footer) and `AdminNavbar` (toggles, breadcrumb/page title, quick request search dialog, `ThemeToggle`, `NotificationDropdown`, `ProfileDropdown` showing authenticated Admin name/email without unnecessary role labels).
- Upgraded `/admin/dashboard` with welcome `PageHeader` (`Welcome back, {name}`), 7 reusable `StatisticCard` KPIs (`Total Customization Requests`, `Newly Submitted Requests`, `Pending Requests`, `Approved Requests`, `Rejected Requests`, `Total Customers`, `Total Boat Models`), responsive SVG `RequestOverviewChart` (area + line chart with interactive hover tooltips), `RequestStatusChart` (interactive 6-status donut chart), `RecentRequestsTable`, `PopularBoatModels` (thumbnail cards without 3D bundles), `StatusIndicator`, `LoadingSkeleton`, and `EmptyState`.
- Connected to live single-role Admin backend aggregates, dark/light mode persistence (`useAppearance`), and responsive breakpoints while preserving all customer-facing features cleanly.

## Phase 07: Dynamic Boat and Design Management *(Completed — Single-Role Admin)*
- **07.1 Boat Categories**: Admin drawer CRUD (`/admin/boat-categories`), unique slug generation, safe image storage (`PublicMediaStorage`), display ordering, active/inactive toggle, and reference-safe deletion guard.
- **07.2 Boat Models**: Admin CRUD + gallery management (`/admin/boat-models`, `/admin/boat-models/{id}`), capacity/engine compatibility fields, multi-image upload/reordering/primary selection, search/category/status filtering, and deletion guard for referenced models.
- **07.3 3D Model Management**: Server-side binary glTF parser (`GlbInspector`) validating magic bytes, max upload/mesh/material limits, and rejecting external URIs; versioned GLB asset storage (`/admin/3d-models`, `/admin/3d-models/{id}`), `AdminGlbViewer` interactive inspector, orientation/scale settings, non-destructive version activation, and deletion guard for historical references.
- **07.4 Customizable Parts**: Multi-mesh & material mapping (`/admin/customizable-parts`), auto-detection for prototype groups, per-part `allow_custom_hex` & `is_customizable` flags, live 3D highlight/colour testing, and automatic `customization_schema` syncing.
- **07.5 Colour Management**: Global marine colour catalog (`/admin/colours`), per-part colour assignment pivot (`boat_part_colors`), and immutable preservation of historical HEX values in submitted requests.
- **07.6 Design Pattern Management**: Procedural & UV-mask decorative templates (`/admin/design-patterns`), mask/preview uploads, channel configuration, compatible boat/asset assignments, and GLB UV-map validation preventing incompatible `uv_mask` assignments.
- **07.7 Sticker Management**: Sticker library (`/admin/stickers`) with built-in SVG + custom raster image uploads, scale/rotation defaults, compatible boat assignments, and 3D hull placement support.
- **07.8 Default Boat Configurations**: Asset-version-scoped 3D visual default editor (`/admin/default-configurations/{assetId}`) saving default colours, pattern, boat name, stickers, and initial camera preset without mutating existing customer drafts or submitted requests.
- **07.9 Publishing & Customer Integration**: `BoatPublishingValidator` readiness checklist (category, GLB asset, part mappings, default config, design asset UV compatibility, preview media), unified `BoatConfiguratorOptionsService` driving dynamic Web Inertia configurator + new mobile APIs (`/boat-models/{slug}/default-configuration`, `/design-patterns`, `/stickers`), dynamic server validation in `BoatCustomizationService`, and `DynamicDesignSeeder`.

## Meta Astryx Design System Integration *(Completed)*
- Installed `@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`, and `@astryxdesign/cli` (`v0.7.26`), created custom `boatcraftTheme` extending `neutralTheme`, configured CSS `@layer` precedence with Tailwind CSS v4, and synchronized light/dark `useAppearance` mode across `BoatCraftThemeRoot` and `CustomerLayout`.
- Migrated Admin shared shell/widgets (preserving fixed sidebar dimensions & independent scroll), all 18 Admin Inertia pages, Customer catalogue/review/saved-designs/confirmation pages, and Configurator UI controls while preserving starter `auth`/`settings` scaffolding and decoupling 3D WebGL components.
- Documented architecture and upgrade steps in `docs/DESIGN_SYSTEM.md`.

## Phase 08: Boat Pricing, Quotations & Order Management *(Completed — Single-Role Admin)*
- Migrated `boat_pricing_rules`, `quotations`, `quotation_items`, `quotation_revisions`, `quotation_status_histories`, `quotation_acceptances`, `quotation_deliveries`, `orders`, `order_items`, `order_status_histories`, and `order_notes`.
- Implemented backend integer-cent financial arithmetic (`App\Support\Money`, `BoatPricingCalculatorService`), sequential `QT-YYYY-000001` / `ORD-YYYY-000001` reference generation (`RequestReferenceGenerator`), and asset/model deletion guards referencing quotations, revisions, or orders.
- Built `/admin/pricing-rules`, full-page quotation creation from approved requests (`/admin/quotations/create/{reference}`), quotation listing/management (`/admin/quotations`, `/admin/quotations/{id}`), immutable numbered revisions, `QuotationPdfService` PDF export, customer quotation portal (`/quotations/{reference}`), atomic order conversion, manufacturing order tracking (`/admin/orders`, `/admin/orders/{id}`, `/orders/{reference}`), Admin notifications, Sales dashboard KPIs/charts, `/saved-designs` quotation & order integration, and full `/api/admin/*` + `/api/quotations/*` + `/api/orders/*` REST parity.
- Documented workflows in `docs/QUOTATION_AND_ORDER_WORKFLOW.md` and verified via Pest feature/API tests (`AdminBoatPricingRuleTest`, `AdminQuotationAndOrderTest`, `SalesQuotationAndOrderApiTest`).

## Phase 09: Flutter Mobile App Integration *(Superseded by Yard Pivot — Preserved API Specs)*
- Historical mobile integration specs and test artifacts remain archived in documentation; active customer mobile endpoints and public WebView launch routes are disabled in favor of private office-based Admin software.

## Phase 10: Private Boat Yard Software Restructuring *(Completed — Single-Role Admin)*
- Convert application into private, internet-hosted browser software with Admin-only authentication (`/` & `/login` -> `/admin/login`), public registration disabled, and public customer/mobile portals removed from active routing.
- Restructure Admin Sidebar (`Main Menu`: Dashboard, New Customization, Saved Designs, Customers, Orders; `Boat Management`: Boat Categories, Boat Models, 3D Models, Customizable Parts, Colours, Design Patterns, Stickers, Logos; `System`: System Users, Settings).
- Build desktop-first **Boat Customization Studio** (`/admin/studio`) enforcing neutral plain original boat starts, cloned materials/state, dual **Reset Design** vs **New Customization** (Save/Discard/Cancel guard), fullscreen 3D viewer, and multi-format Export & Download (PNG, JPG, PDF, customized GLB, JSON, ZIP).
- Build **Saved Designs** (`/admin/saved-designs` with `DES-YYYY-000001`, View, Open in Studio, Edit, Duplicate, Download, Create Order, Archive), **Logos** (`/admin/logos`), expanded **Customers** CRUD (`notes`, Saved Designs & Orders history), direct Saved-Design-to-Order conversion (`price`, `advance_payment`, `remaining_balance`, immutable design snapshot), and updated internal operations Dashboard.
