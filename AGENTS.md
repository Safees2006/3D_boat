# BoatCraft — Agent & Developer Guide

This repository implements **BoatCraft**, a 3D Boat Customization and Configuration System for a boat manufacturing yard, consisting of a customer-facing web application, an admin dashboard, an interactive 3D configurator, and versioned REST APIs for a future Flutter mobile app.

## 1. Mandatory Project Memory Workflow

Before starting any task, read only the relevant documentation in `docs/` rather than re-analyzing the entire codebase:

- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — Domain overview, tech stack, and architectural principles
- [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) — Directory boundaries (Customer, Admin, API v1, Shared)
- [docs/DEVELOPMENT_LOG.md](docs/DEVELOPMENT_LOG.md) — Chronological history of completed phases and decisions
- [docs/API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) — REST API v1 contract, envelopes, auth, and endpoints
- [docs/DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md) — Current migrations and planned domain schema
- [docs/3D_MODEL_GUIDELINES.md](docs/3D_MODEL_GUIDELINES.md) — Blender/GLB naming, PBR, scale, and storage rules
- [docs/DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md) — Incremental phase plan

**After completing any task**, update `docs/DEVELOPMENT_LOG.md` and any other affected docs (`PROJECT_STRUCTURE.md`, `API_DOCUMENTATION.md`, `DATABASE_SCHEMA.md`, `DEVELOPMENT_ROADMAP.md`).

## 2. Verified Technology Stack

- **Backend**: PHP 8.2+, Laravel 12 (`laravel/framework: ^12.0`), Laravel Sanctum 4 (`laravel/sanctum: ^4.0`), Dompdf (`barryvdh/laravel-dompdf: ^3.1`)
- **Frontend**: Inertia.js v2 (`@inertiajs/react`, `inertiajs/inertia-laravel`), React 19, TypeScript 5.7, Tailwind CSS v4 (`@tailwindcss/vite`), Radix UI / shadcn primitives, Ziggy
- **Database**: MySQL (`boatcraft` in `.env`), SQLite `:memory:` for Pest tests (`phpunit.xml`)
- **Testing & Quality**: Pest v3.8 (`pestphp/pest-plugin-laravel`), Laravel Pint, ESLint, Prettier
- **3D Configurator**: Three.js (`^0.187.0`), React Three Fiber (`^9.8.2`), React Three Drei (`^10.7.9`), `@types/three` (`^0.187.0`)
  - Supports runtime curved hull UV projection (`hull-graphics-renderer.ts`), DB-driven customizable boat parts & per-part colour controls, procedural + UV-mask design templates, Unicode boat naming (English, Tamil, Sinhala), SVG & uploaded raster sticker placement, private custom logo upload (`local` disk + signed URLs), dynamic DB-backed GLB asset loading, default configuration & versioned draft restore (`/boats/{slug}/customize`), 6-angle 3D PNG/JPEG preview capture, dedicated review & submission workflow (`/boats/{slug}/customize/review`, `/saved-designs`, `/customization-requests/{reference}/confirmation`, PDF summary), Read-Only Admin 3D request inspection with fullscreen mode (`/admin/customization-requests/{reference}`), Admin interactive GLB inspector & part highlighter (`AdminGlbViewer`), and Undo/Redo history (`schemaVersion: 2`).
- **Admin Portal & Authentication**: Separate `/admin/login` authentication with a single `admin` role (`users.role = 'admin'`, equal access across all active Admin accounts, no Super Admin / Staff / RBAC hierarchy), active-account enforcement (`EnsureActiveAdmin`), modular `AdminLayout` (`AdminSidebar`, `SidebarItem`, `SidebarDropdown`, `AdminNavbar`, `ThemeToggle`, `NotificationDropdown`, `ProfileDropdown`), dashboard widgets (`StatisticCard`, `RequestOverviewChart`, `RequestStatusChart`, `RecentRequestsTable`, `PopularBoatModels`, `StatusIndicator`, `LoadingSkeleton`, `EmptyState`, `PageHeader`), right-side drawers, dark/light mode, DB-backed admin notifications, internal notes, immutable audit history, historical GLB version restoration, formula-safe CSV export, and full **Dynamic Boat & Design Management** (`Boat Categories`, `Boat Models` + Publishing Readiness Checklist, `3D Models` with server-side `GlbInspector` + version switching, `Customizable Parts` mesh/material mapping, global `Colours`, `Design Patterns`, `Stickers`, and `Default Configurations`). All future admin modules must follow this single-role Admin architecture.
- **Customer Theme Tokens**: Centralized in `resources/css/app.css` (`#092D40` Primary Navy, `#126B9A` Ocean Blue, `#0891B2` Marine Teal, `#F4F7FA` Light Surface, `#FFFFFF` White, `#F59E0B` Accent Orange).
- **Future Modules (not installed until needed)**: Flutter mobile integration

## 3. Architectural Boundaries

Maintain strict separation between:

1. **Customer Web (`Inertia`)**: `routes/customer.php`, `app/Http/Controllers/Customer/`, `resources/js/pages/customer/`, `resources/js/components/customer/`
2. **Admin Web (`Inertia`)**: `routes/admin.php` (`/admin` prefix, `admin.` route names), `app/Http/Controllers/Admin/`, `resources/js/pages/admin/`, `resources/js/components/admin/`
3. **REST API (`JSON / Sanctum`)**: `routes/api/v1.php`, `routes/api/catalogue.php`, `routes/api/customization.php`, `routes/api/admin.php` (`/api/v1` and `/api` prefixes), `app/Http/Controllers/Api/V1/`, `app/Http/Requests/`, `app/Http/Resources/Api/V1/`
4. **Shared Auth & Settings**: `routes/auth.php`, `routes/settings.php`, `app/Http/Controllers/Auth/`, `app/Http/Controllers/Settings/` (preserve working authentication)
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
