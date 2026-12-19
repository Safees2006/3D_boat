# BoatCraft — Agent & Developer Guide

This repository implements **BoatCraft**, a private, internet-hosted, browser-based **3D Boat Customization and Order Management Software** operated by authorized Boat Yard Admins inside the Boat Yard office. No public customer-facing website, public registration, or customer mobile app is required; customers visit the yard office while an Admin customizes the selected boat live in 3D, saves the approved design (`DES-...`), exports design files (PNG/JPG/PDF/GLB/JSON/ZIP), and creates manufacturing orders (`ORD-...`).

## 1. Mandatory Project Memory Workflow

Before starting any task, read only the relevant documentation in `docs/` rather than re-analyzing the entire codebase:

- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — Domain overview, tech stack, and architectural principles
- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) — Directory boundaries (Customer, Admin, API v1, Shared)
- [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) — Chronological history of completed phases and decisions
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — REST API v1 contract, envelopes, auth, and endpoints
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — Current migrations and planned domain schema
- [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md) — Meta Astryx integration, `boatcraftTheme` tokens, CSS layers, and theme mode rules
- [docs/QUOTATION_AND_ORDER_WORKFLOW.md](docs/QUOTATION_AND_ORDER_WORKFLOW.md) — Pricing rules, integer-cent calculations, quotation revisions, customer acceptance, and order lifecycle
- [docs/BUG_FIX_REPORT.md](docs/BUG_FIX_REPORT.md) — Confirmed 3D/dynamic mapping/stabilization fixes, root causes, and limitations
- [docs/3D_MODEL_GUIDELINES.md](docs/3D_MODEL_GUIDELINES.md) — Blender/GLB naming, PBR, scale, and storage rules
- [docs/GLB_MODEL_ANALYSIS.md](docs/GLB_MODEL_ANALYSIS.md) — Verified structure, hierarchy, UV bounds, and normal map inspection for `frp-fishing-boat-v1.glb`
- [docs/GLB_MATERIAL_MAPPING.md](docs/GLB_MATERIAL_MAPPING.md) — Multi-primitive association and 17 registered customizable parts
- [docs/CUSTOMIZATION_ENGINE.md](docs/CUSTOMIZATION_ENGINE.md) — Dual 3D pipeline, native UV canvas composition, session cleanup, and exports
- [docs/DESIGN_PRESETS.md](docs/DESIGN_PRESETS.md) — Plain Boat neutral preset & 6 original `KHR_materials_variants` presets
- [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) — Automated verification counts and browser/export notes
- [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) — Incremental phase plan

**After completing any task**, update `docs/DEVELOPMENT_LOG.md` and any other affected docs (`PROJECT_STRUCTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `DEVELOPMENT_ROADMAP.md`).

## 2. Verified Technology Stack

- **Backend**: PHP 8.2+, Laravel 12 (`laravel/framework: ^12.0`), Laravel Sanctum 4 (`laravel/sanctum: ^4.0`), Dompdf (`barryvdh/laravel-dompdf: ^3.1`)
- **Frontend**: Inertia.js v2 (`@inertiajs/react`, `inertiajs/inertia-laravel`), React 19, TypeScript 5.7, Tailwind CSS v4 (`@tailwindcss/vite`), **Meta Astryx Design System** (`@astryxdesign/core ^0.7.26`, `@astryxdesign/theme-neutral`, `@stylexjs/stylex`, `@astryxdesign/cli`), Radix UI / starter primitives (`components/ui/*` retained for starter `auth`/`settings`), Ziggy
- **Design System & Theme (`docs/DESIGN_SYSTEM.md`)**: CLI-managed neutral theme module ([astryx-themes.ts](astryx-themes.ts) via `npx astryx theme add neutral`) + precompiled custom `boatcraftTheme` (`resources/js/themes/boatcraft/boatcraft.source.ts`) built via `npx astryx theme build`, CSS `@layer reset, theme, base, astryx-base, astryx-theme, components, utilities;` ordering in `resources/css/app.css`, root `<Theme theme={themes[defaultThemeSlug]}>` + `<Theme theme={boatcraftTheme} mode={appearance}>` synchronized with `useAppearance()`, SSR wrapping in `resources/js/ssr.jsx`, and nested `mode="light"` `<Theme>` on `CustomerLayout`.
- **Database**: MySQL (`boatcraft` in `.env`), SQLite `:memory:` for Pest tests (`phpunit.xml`)
- **Testing & Quality**: Pest v3.8 (`pestphp/pest-plugin-laravel`), Laravel Pint, ESLint, Prettier
- **3D Configurator**: Three.js (`^0.187.0`), React Three Fiber (`^9.8.2`), React Three Drei (`^10.7.9`), `@types/three` (`^0.187.0`)
  - Uses `frp-fishing-boat-v1.glb` (`FRP 21 Fishing Boat`, `6,159,068` bytes, `127` meshes, `138` primitives, `141` materials, `45` textures, `119,095` triangles, `6` `KHR_materials_variants`, `KHR_materials_clearcoat`) as default primary Studio boat with 17 mapped parts (`frp-variant-engine.ts`), **Plain Boat** neutral default, all 6 factory KHR variants, Left/Right hull synchronization, interactive selection highlighting, native-UV hull canvas composition (`hull-graphics-renderer.ts`), and backwards-compatible prototype rendering for historical records.
- **Private Admin Yard Portal & Authentication**: Root `/` and `/login` redirect directly to `/admin/login` (or `/admin/dashboard` when authenticated). Public registration and public customer portals are disabled. Uses a single `admin` role (`users.role = 'admin'`, equal access across all active Admin accounts, no Super Admin / Staff / RBAC hierarchy), active-account enforcement (`EnsureActiveAdmin`), collapsible `AdminLayout` (`Main Menu`: `Dashboard`, `New Customization`, `Saved Designs`, `Customers`, `Orders`; `Boat Management`: `Boat Categories`, `Boat Models`, `3D Models`, `Customizable Parts`, `Colours`, `Design Patterns`, `Stickers`, `Logos`; `System`: `System Users`, `Settings`), DB-backed notifications, **Dynamic Boat & Design Management**, **Saved Designs** (`DES-YYYY-000001` CRUD, duplicate, archive, restore, export, order creation), **Customers** CRUD (no customer login required), and **Orders** (`ORD-YYYY-000001` created directly from approved Saved Designs with price/advance/remaining balance and immutable design snapshots). All future admin modules must follow this single-role Admin architecture.
- **Marine Design Tokens & Astryx Theme**: Centralized in `resources/css/app.css` and `boatcraftTheme` (`#092D40` Primary Navy, `#126B9A` Ocean Blue, `#0891B2` Marine Teal, `#F4F7FA` Light Surface, `#FFFFFF` White, `#F59E0B` Accent Orange).
- **Internal REST API (`/api/v1/*`)**: Protected by Sanctum Bearer + active Admin authorization (`routes/api/admin.php`, `/api/v1/health`), preserving legacy schema/records non-destructively while disabling public self-service customer portals and public mobile registration.

## 3. Architectural Boundaries

Maintain strict separation between:

1. **Admin Yard Portal & Studio (`Inertia`)**: `routes/admin.php` (`/admin` prefix, `admin.` route names), `app/Http/Controllers/Admin/`, `resources/js/pages/admin/`, `resources/js/components/admin/`
2. **3D Customization Engine (`Three.js / R3F`)**: `resources/js/components/configurator/`, `resources/js/lib/hull-graphics-renderer.ts`, `resources/js/lib/design-exporter.ts`
3. **REST API (`JSON / Sanctum`)**: `routes/api/v1.php`, `routes/api/admin.php` (`/api/v1` and `/api` prefixes), `app/Http/Controllers/Api/V1/`, `app/Http/Requests/`, `app/Http/Resources/Api/V1/`
4. **Shared Auth & Settings**: `routes/auth.php`, `routes/settings.php`, `app/Http/Controllers/Auth/`, `app/Http/Controllers/Settings/` (Admin-only password reset & settings; public registration disabled)
5. **Domain Logic**: `config/boatcraft.php`, `app/Actions/`, `app/Services/`, `app/Policies/`, `app/Enums/`, `app/Notifications/`, `app/Support/`

## 4. API & Security Standards

Every REST API module added in future phases must include:

- **Authentication & Authorization**: `auth:sanctum` middleware + Laravel `Policy` / `Gate` checks (never rely on authentication alone for resource ownership or admin access).
- **Validation**: Dedicated `FormRequest` classes using `$request->validated()` / `$request->safe()`; models must explicitly define `$fillable`.
- **Consistent JSON Envelope**: Extend `App\Http\Controllers\Api\V1\ApiController` and use `App\Support\ApiResponse` (`success()`, `created()`, `paginated()`, `error()`).
- **Pagination**: All collection endpoints must paginate using `resolvePerPage($request)` (default 15, max 100) and `ApiResponse::paginated(...)`, with deterministic `ORDER BY` + unique tie-breaker (`id`).
- **Error Handling**: All `/api/*` routes render standardized JSON errors via `bootstrap/app.php`.
- **Documentation & Tests**: Document every endpoint in `docs/API_DOCUMENTATION.md` and write Pest feature tests covering auth, authorization, validation, pagination, and persistence.

## 5. Development Rules

- Develop incrementally, module by module; do not implement speculative features ahead of their phase.
- Install new Composer/NPM packages only when required by the active phase.
- Preserve existing authentication, settings, and passing tests.
- Avoid N+1 queries (`with()`, `load()`), raw SQL string interpolation, and unvalidated mass assignment.
- Verify changes before finishing:
  - `php artisan test`
  - `npm run build`
  - `npm run lint`
  - `npx tsc --noEmit` (note any pre-existing starter issues separately)

<!-- ASTRYX:START -->
Astryx v0.7.26 · 179 components
CLI: run every command as `npx astryx <cmd>` (shown below as `astryx ...`).

SETUP (once, in app entry e.g. main.tsx) — without these, components render unstyled:
  import "@astryxdesign/core/reset.css";
  import "@astryxdesign/core/astryx.css";

WORKFLOW — start every page from a template, never from scratch:
1. `astryx build "<idea>"` — names the template to scaffold from and the parts it lacks.
2. `astryx template <name> <path>` — scaffold it; keep its frame, gap and padding; replace the content.
3. `astryx component <Name>` to read props before using one; `astryx template <Block>` prints a block example to read for a part it lacks. Astryx names differ from other libraries: buttons, badges, tokens and tabs take their text in `label` (Text, Heading and Link take children), booleans start with `is` or `has` (`isOpen`, `isDisabled`), and every input takes `value` and `onChange`.
Changing an existing page? Keep it: skip step 2 and add components inside its sections; read a block example when it helps.
Before you deliver a build, run `astryx doctor --built <dir>`; don't deliver it if it fails.
When asked to share a page as one file, run `astryx experimental export <page.tsx>`: the file opens anywhere and its controls work; `--reverse` gets the source back.

RULES:
- No <div> — components handle all layout and spacing.
- Read `astryx docs layout` before changing a template's frame.
- Dense data = rows (Table, List/Item), not Card-wrapped lists. Badge = counts only.
- Style with component props first, then Tailwind utilities backed by tokens. No raw hex/px.
- Palettes and custom colors go through the theme, never :root overrides; so does a denser or roomier app, never gap and padding changes page by page. A change to one kind of part (the sidebar, its selected item, the gaps in a form) is a theme change too, not props on one page. Run `astryx theme add <slug>` to import; in code, extend an imported theme to customize it; `theme eject <slug>` only forks source. See `astryx docs theme`.
- SELF-CHECK: re-read the file; replace any style={{…}}, raw <div>/<span>, imported .css/@apply, or hardcoded/arbitrary value (bg-[#fff], p-[13px]) with the component or a token-backed utility.

`astryx help` lists every command. Key ones beyond the workflow:
  search "<query>"   find any component / hook / doc / template
  discover <words>   integrations you could add
  docs <topic>       getting-started, principles, tokens, theme … (`astryx docs` lists all)
  docs cli           commands and API reference
  docs authoring     build an integration package, and every field it holds
  upgrade --from <old version> --apply   run after a dependency bump
To remove this block, run `astryx init --remove-agents`, which removes it from the agent files at the project root and in the folder you run it in; from any other file it leaves, delete everything from ASTRYX:START to ASTRYX:END.
<!-- ASTRYX:END -->
