# Project Context — BoatCraft

## 1. Overview

**BoatCraft** is a 3D Boat Customization and Configuration System built for a boat manufacturing yard. It enables customers to browse boat models, customize exterior and interior colors, designs, materials, and compatible accessories with live 3D visual feedback, and submit formal customization requests to the yard's administration and engineering team.

## 2. System Pillars

1. **Customer-Facing Website** (Inertia.js + React + Tailwind CSS)
   - Marine-themed public website (`/`, `/boats`, `/boats/{slug}`, `/boats/{slug}/customize`, `/boats/{slug}/customize/review`, `/saved-designs`, `/customization-requests/{reference}/confirmation`, `/quotations/{reference}`, `/orders/{reference}`), boat catalogue with search/filtering/pagination, verified specification sheets, versioned draft save/restore (`?draft=`), multi-angle 3D preview capture & download, request submission with sequential `BC-YYYY-000001` references, downloadable PDF request & quotation summaries, customer quotation acceptance/decline/change-request portal, and confirmed manufacturing order tracking.
   - Global CSS variables in `resources/css/app.css`: `#092D40` Primary Navy, `#126B9A` Ocean Blue, `#0891B2` Marine Teal, `#F4F7FA` Light Surface, `#FFFFFF` White, `#F59E0B` Accent Orange.
2. **Interactive 3D Boat Configurator** (Three.js + React Three Fiber + React Three Drei)
   - Real-time GLB/GLTF rendering, camera orbit/presets, dynamic zone materials/colors, procedural curved-hull design patterns, multilingual boat naming (English/Tamil/Sinhala), SVG hull stickers, custom logo preview, and Undo/Redo state history.
3. **Administration Dashboard** (Inertia.js + React + Tailwind CSS)
   - Dedicated `/admin/login`, simplified single-role Admin authentication (`users.role = 'admin'` with equal access for all active Admin accounts; no Super Admin, Staff, or complex permission hierarchies), modular `AdminLayout` (`AdminSidebar`, `AdminNavbar`, collapsible `Boat Management` & `Sales` navigation, dark/light mode), live operations & sales dashboard (`/admin/dashboard` with KPI cards, interactive area + donut charts, order breakdown, recent requests/quotations/orders, popular boat models), customization request management (`/admin/customization-requests`), Read-Only 3D vessel inspection (`/admin/customization-requests/{reference}`), validated status workflow & reviewer assignment, private internal notes, immutable audit trail, customer directory (`/admin/customers`), Admin system user management (`/admin/users`), profile/appearance settings, DB notifications, PDF summary downloads, formula-safe CSV exports, complete **Dynamic Boat & Design Management** (`/admin/boat-categories`, `/admin/boat-models`, `/admin/3d-models`, `/admin/customizable-parts`, `/admin/colours`, `/admin/design-patterns`, `/admin/stickers`, `/admin/default-configurations/{assetId}`, plus `BoatPublishingValidator` readiness checks), and **Pricing, Quotations & Order Management** (`/admin/pricing-rules`, `/admin/quotations`, `/admin/quotations/create/{reference}`, `/admin/quotations/{id}`, `/admin/orders`, `/admin/orders/{id}`). Future mobile client auth endpoints will reuse this single-role Admin model.
4. **Centralized Backend & REST API v1** (Laravel 12 + Sanctum)
   - Shared domain logic and versioned JSON endpoints (`/api/v1/*`) designed for the **Flutter mobile application** and external integrations.

## 3. Verified Technology Stack

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| Backend Framework | Laravel | `^12.0` (12.77.0 installed) |
| Language (Backend) | PHP | `^8.2` |
| API Auth | Laravel Sanctum & Guest Tokens | `^4.0` (`HasApiTokens` on `User` + SHA-256 `X-Guest-Token` access) |
| PDF Generation | barryvdh/laravel-dompdf | `^3.1.2` (`dompdf/dompdf ^3.1.6` for customization request summaries) |
| Frontend Bridge | Inertia.js | `inertiajs/inertia-laravel ^2.0`, `@inertiajs/react ^2.0.0` |
| UI Library | React + TypeScript | React `^19.0.0`, TypeScript `^5.7.2` |
| Design System | Meta Astryx (`boatcraftTheme`) | `@astryxdesign/core ^0.7.26`, `@astryxdesign/theme-neutral ^0.7.26`, `@stylexjs/stylex`, `@astryxdesign/cli` (see `docs/DESIGN_SYSTEM.md`) |
| Styling | Tailwind CSS | `^4.0.0` (`@tailwindcss/vite ^4.0.6`), starter `components/ui/*` primitives (`@radix-ui/*` / `@headlessui/react`) retained for auth/settings |
| Routing Helper | Ziggy | `tightenco/ziggy ^2.4` |
| Database | MySQL | `boatcraft` on `127.0.0.1:3306` |
| Automated Testing | Pest PHP | `^3.8` (`pestphp/pest-plugin-laravel ^3.2`, SQLite `:memory:`) |
| Formatting / Linting | Pint, ESLint, Prettier | Installed and configured |
| 3D Rendering Stack | Three.js, R3F, Drei | `three ^0.187.0`, `@react-three/fiber ^9.8.2`, `@react-three/drei ^10.7.9`, `@types/three ^0.187.0` |
| Mobile App Integration | Laravel Sanctum + Mobile WebView | `/api/v1/*`, `/mobile/boats/{slug}/customize`, `window.BoatCraftMobileBridge`, OpenAPI 3.0.3 & Postman handover (`docs/MOBILE_INTEGRATION.md`) |

## 4. Core Architectural Principles

- **Clean Separation of Concerns**: Customer web pages, Admin web pages, and REST API v1 endpoints live in dedicated route files, controller namespaces, and frontend page folders while sharing domain Actions/Services/Models.
- **API-First Parity**: Every business module exposed to the web UI must also expose clean, authenticated, paginated, and validated `/api/v1/*` endpoints for Flutter mobile parity.
- **Incremental Delivery**: Build module by module. Do not install 3D packages or implement domain tables/pages before their scheduled phase.
- **Security by Default**: Policy-based authorization, FormRequest validation, explicit `$fillable` allow-lists, CSRF for stateful web routes, Sanctum Bearer tokens for mobile APIs, and safe file upload handling for 3D GLB assets.
