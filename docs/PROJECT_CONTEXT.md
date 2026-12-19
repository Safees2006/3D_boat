# Project Context — BoatCraft

## 1. Overview

**BoatCraft** is a private, internet-hosted, browser-based **3D Boat Customization and Order Management Software** built for internal Boat Yard office operations. Authorized Admin users operate the system directly with visiting customers: selecting a boat model, customizing hull colours, parts, patterns, boat names, stickers, and logos in real time, saving the approved design, exporting production/customer files (PNG, JPG, PDF, customized GLB, JSON, ZIP), and creating boat manufacturing orders.

## 2. System Pillars

1. **Private Admin Authentication & Operations Dashboard** (`/admin/login`, `/admin/dashboard`)
   - All public marketing, catalogue, registration, customer dashboard, and customer mobile portals are disabled; unauthenticated visitors redirect cleanly to `/admin/login`.
   - Uses a single administrative role (`users.role = 'admin'`), dark/light mode via Meta Astryx (`boatcraftTheme`), collapsible navigation (`Main Menu`: `Dashboard`, `New Customization`, `Saved Designs`, `Customers`, `Orders`; `Boat Management`: `Boat Categories`, `Boat Models`, `3D Models`, `Customizable Parts`, `Colours`, `Design Patterns`, `Stickers`, `Logos`; `System`: `System Users`, `Settings`), and real database KPIs/charts.
2. **Boat Customization Studio & Authoritative `FRP 21` 3D Asset** (`/admin/studio`)
   - Primary authoritative 3D vessel: `frp-fishing-boat-v1.glb` (`FRP 21 Fishing Boat`, `6,159,068` bytes, `127` meshes, `138` primitives, `141` materials, `45` textures, `119,095` triangles, `38` `TEXCOORD_0` primitives, `6` `KHR_materials_variants`, `KHR_materials_clearcoat`) registered in `boat_models` (`FRP-21`) and `boat_model_assets` (`v1.0.0`) with `17` customizable structural parts while preserving older `v1.0.0-prototype` and `v1.1.0` assets for historical records.
   - Desktop-first interactive 3D studio backed by immutable original GLBs, **Plain Boat** default neutral gelcoat finish (`materialVariant = 'plain'`, `patternId = 'plain'`, zero residual customer name/stickers/logo), and all 6 original **KHR Factory Variants** (`01 Lagoon 6672`..`06 Royal Dolphin`) with independent/synchronized Port & Starboard customization.
   - Supports independent customer sessions (**Reset Design** vs **New Customization** with unsaved-changes Save/Discard/Cancel dialog), fullscreen 3D viewer dynamically framed from the active GLB bounding box, Undo/Redo history, inline customer selection/creation, saving permanently to **Saved Designs** (`DES-YYYY-000001`), and complete design exports (6-angle PNG/JPG, PDF specification, customized GLB via `GLTFExporter`, JSON, and ZIP package via `ZipArchive`).
3. **Saved Designs, Customers, Dynamic Boat Assets & Orders**
   - **Saved Designs** (`/admin/saved-designs`): Permanent searchable designs (`DES-...`) with thumbnails, View, Open in Studio, Edit, Duplicate, Download (PNG/JPG/PDF/GLB/JSON/ZIP), Create Order, and Archive actions without altering confirmed historical orders.
   - **Customers** (`/admin/customers`): Yard customer CRM (name, phone, optional email, optional address, notes, saved design history, order history) with zero customer login accounts required.
   - **Boat Management**: Categories, Boat Models, versioned 3D GLBs, Customizable Parts, Global Colours, Design Patterns, Stickers, and Reusable Logos (`/admin/logos`).
   - **Orders** (`/admin/orders`): Orders (`ORD-YYYY-000001`) created directly from approved Saved Designs (or preserved legacy quotations) storing Price, Advance Payment, Remaining Balance, Expected Completion Date, Order Status, Notes, and an immutable snapshot of the approved design.
4. **Centralized Backend & Internal REST API** (Laravel 12 + Sanctum)
   - Preserves reusable domain services, policies, integer-cent arithmetic (`App\Support\Money`), sequential reference counters, and Sanctum-protected Admin APIs (`/api/v1/admin/*`, `/api/v1/health`) while keeping historical records intact.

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
| Mobile / Legacy Public Portals | Disabled | Replaced by Admin-only internal Boat Yard software (`/admin/login` + `/admin/studio`) while preserving historical database records |

## 4. Core Architectural Principles

- **Clean Separation of Concerns**: Customer web pages, Admin web pages, and REST API v1 endpoints live in dedicated route files, controller namespaces, and frontend page folders while sharing domain Actions/Services/Models.
- **API-First Parity**: Every business module exposed to the web UI must also expose clean, authenticated, paginated, and validated `/api/v1/*` endpoints for Flutter mobile parity.
- **Incremental Delivery**: Build module by module. Do not install 3D packages or implement domain tables/pages before their scheduled phase.
- **Security by Default**: Policy-based authorization, FormRequest validation, explicit `$fillable` allow-lists, CSRF for stateful web routes, Sanctum Bearer tokens for mobile APIs, and safe file upload handling for 3D GLB assets.
