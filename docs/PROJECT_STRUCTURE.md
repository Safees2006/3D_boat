# Project Structure — BoatCraft

## Top-Level Layout

```text
BoatCraft/
├── AGENTS.md                   # AI & developer project rules and workflow
├── app/                        # Laravel backend application code
├── bootstrap/                  # Framework bootstrap & global exception/middleware config
├── config/                     # Application configuration files
├── database/                   # Migrations, factories, and seeders
├── docs/                       # Persistent project memory & technical documentation
├── public/                     # Public web root, built Vite assets, storage symlink, static models
├── resources/                  # Blade root template, CSS, React/TypeScript frontend
├── routes/                     # Modular web, customer, admin, auth, settings, and API routes
├── storage/                    # Logs, framework cache, private & public uploaded assets (3D models)
└── tests/                      # Pest Unit and Feature test suites
```

## Backend Structure (`app/` & `routes/`)

```text
app/
├── Actions/                    # Focused single-purpose domain business operations
├── Enums/
│   ├── CustomizationAssetType.php       # custom_logo, preview_image
│   └── CustomizationRequestStatus.php   # submitted, under_review, changes_requested, approved, rejected, cancelled
├── Http/
│   ├── Controllers/
│   │   ├── Admin/              # Inertia controllers for Administration Dashboard (future)
│   │   ├── Api/
│   │   │   └── V1/
│   │   │       ├── ApiController.php               # Base API v1 controller (pagination & response helpers)
│   │   │       ├── BoatCategoryController.php      # GET /api/boat-categories & /api/v1/boat-categories
│   │   │       ├── BoatModelController.php         # GET /api/boat-models, /{slug}, /{slug}/customization-options
│   │   │       ├── CustomizationAssetController.php # POST /api/customization-assets & /web/customization-assets
│   │   │       ├── CustomizationDraftController.php # CRUD /api/customization-drafts & /web/customization-drafts
│   │   │       ├── CustomizationRequestController.php # POST/GET /api/customization-requests & /web/customization-requests
│   │   │       └── HealthController.php            # GET /api/v1/health readiness endpoint
│   │   ├── Auth/               # Starter authentication controllers (preserved)
│   │   ├── Customer/           # Inertia controllers for Customer-facing pages & configurator
│   │   │   ├── BoatCatalogueController.php                # GET /boats & /boats/{slug}
│   │   │   ├── BoatConfiguratorController.php             # GET /boat-configurator (dev route)
│   │   │   ├── BoatCustomizationController.php            # GET /boats/{slug}/customize (?draft=)
│   │   │   ├── BoatCustomizationReviewController.php      # GET /boats/{slug}/customize/review
│   │   │   ├── CustomizationAssetAccessController.php     # Private & signed GET /customization-assets/{uuid}
│   │   │   ├── CustomizationRequestConfirmationController.php # GET /customization-requests/{ref}/confirmation & /pdf
│   │   │   ├── HomeController.php                         # GET /
│   │   │   └── SavedDesignsController.php                 # GET /saved-designs
│   │   ├── Settings/           # User profile, password, appearance controllers (preserved)
│   │   └── Controller.php      # Base Laravel controller
│   ├── Middleware/
│   │   └── HandleInertiaRequests.php
│   ├── Requests/
│   │   ├── Api/V1/             # BoatCategoryIndexRequest, BoatModelIndexRequest, IndexCustomizationRequestRequest
│   │   ├── Auth/               # Starter auth request validators
│   │   ├── Customization/      # StoreCustomizationAssetRequest, SaveCustomizationDraftRequest, UpdateCustomizationDraftRequest, StoreCustomizationRequestRequest
│   │   └── Settings/           # Starter settings request validators
│   └── Resources/
│       └── Api/V1/             # BoatCategoryResource, BoatModel*, BoatCustomizationDraftResource, CustomizationRequestAssetResource, CustomizationRequestResource, CustomizationRequestStatusHistoryResource
├── Models/
│   ├── BoatCategory.php
│   ├── BoatCustomizationDraft.php
│   ├── BoatModel.php
│   ├── BoatModelAsset.php
│   ├── BoatModelImage.php
│   ├── Customer.php
│   ├── CustomizationRequest.php
│   ├── CustomizationRequestAsset.php
│   ├── CustomizationRequestStatusHistory.php
│   └── User.php                # Authenticatable user model with Sanctum HasApiTokens
├── Policies/
│   ├── BoatCustomizationDraftPolicy.php
│   ├── CustomizationRequestAssetPolicy.php
│   └── CustomizationRequestPolicy.php
├── Providers/
│   └── AppServiceProvider.php  # Model::preventLazyLoading + catalogue-api, customization-uploads, customization-writes limiters
├── Services/
│   ├── BoatCustomizationService.php     # Strict server-side schemaVersion=2 & model asset validation
│   ├── CustomizationAssetService.php    # Private logo/preview image validation, signed URLs & temp cleanup
│   ├── CustomizationDraftService.php    # Versioned draft save/update/restore service
│   ├── CustomizationRequestService.php  # Atomic request submission, snapshot & idempotency service
│   └── RequestReferenceGenerator.php    # Concurrency-safe BC-YYYY-000001 reference generator
└── Support/
    ├── ApiResponse.php         # Standardized JSON envelope builder (success, created, paginated, error)
    ├── BoatPresenter.php       # Customer Inertia card/detail/configurator view-model presenter
    ├── GuestAccessTokenStore.php # SHA-256 guest token generation, session storage & X-Guest-Token lookup
    └── PublicAssetUrl.php      # Absolute mobile & root-relative web asset URL helper

config/
└── boatcraft.php               # Reference prefix, draft/temp-asset TTL, upload size/dimension limits

routes/
├── api/
│   ├── catalogue.php           # Public rate-limited boat catalogue & customization-options API routes
│   ├── customization.php       # Customization asset upload, draft CRUD & request submission API routes
│   └── v1.php                  # Versioned REST API routes (/api/v1/*, named api.v1.*)
├── admin.php                   # Admin Inertia routes (/admin/*, named admin.*)
├── api.php                     # API entry point (loads api/v1.php, api/catalogue.php, api/customization.php, legacy /api/user)
├── auth.php                    # Authentication routes (login, register, verification, reset)
├── console.php                 # Artisan console commands
├── customer.php                # Customer Inertia routes, /web/customization-* handlers & private asset routes
├── settings.php                # Profile, password, appearance routes
└── web.php                     # Web entry point (home, dashboard, requires modular route files)
```

## Frontend Structure (`resources/js/`)

```text
resources/js/
├── components/
│   ├── admin/                  # Admin dashboard reusable components (future)
│   ├── common/                 # Shared BoatCraft domain components (future)
│   ├── configurator/           # Interactive 3D viewer & personalization components
│   │   ├── BoatCanvasViewer.tsx
│   │   ├── BoatNameSection.tsx
│   │   ├── CameraRig.tsx
│   │   ├── ColorCustomizationPanel.tsx
│   │   ├── CustomLogoSection.tsx
│   │   ├── DesignPatternSection.tsx
│   │   ├── FishingBoatModel.tsx
│   │   ├── RangeControl.tsx
│   │   ├── SideSelectorControl.tsx
│   │   ├── StickersSection.tsx
│   │   ├── SwatchColorControl.tsx
│   │   └── ViewerErrorBoundary.tsx
│   ├── customer/               # Customer catalogue & website components
│   │   └── BoatCard.tsx
│   └── ui/                     # Base Radix/shadcn UI primitives
├── config/
│   ├── design-patterns.ts      # Design pattern templates & English/Tamil/Sinhala font presets
│   ├── fishing-boat-config.ts  # GLB mesh-to-part mappings, marine swatches & camera presets
│   └── sticker-catalog.ts      # Reusable marine SVG sticker catalog across 6 categories
├── hooks/                      # Reusable React hooks (appearance, mobile, initials, customization history)
│   └── use-customization-history.ts
├── layouts/
│   ├── app/                    # Sidebar & header layouts
│   ├── auth/                   # Auth card/simple/split layouts
│   ├── settings/               # Settings layout
│   └── customer-layout.tsx     # Dedicated customer-facing marine website header/nav/footer layout
├── lib/
│   ├── customization-client.ts   # Draft/request/asset fetch helpers, sessionStorage transfer & pending logo cache
│   ├── hull-graphics-renderer.ts # Curved hull UV projection, normal-offset overlays & CanvasTexture generators
│   └── utils.ts                # Tailwind class merging & utilities
├── pages/
│   ├── admin/                  # Admin Inertia pages (future)
│   ├── auth/                   # Login, register, reset, verification pages
│   ├── customer/               # Customer Inertia pages
│   │   ├── boats/
│   │   │   ├── index.tsx       # Boat catalogue (/boats)
│   │   │   └── show.tsx        # Boat details (/boats/{slug})
│   │   ├── boat-configurator.tsx                # Dynamic 3D boat configurator (/boats/{slug}/customize & /boat-configurator)
│   │   ├── customization-request-confirmation.tsx # Request confirmation & PDF summary link (/customization-requests/{ref}/confirmation)
│   │   ├── customization-review.tsx             # Dedicated 6-angle review & submission page (/boats/{slug}/customize/review)
│   │   ├── home.tsx                             # Customer home page (/)
│   │   └── saved-designs.tsx                    # Saved drafts & submitted requests workspace (/saved-designs)
│   ├── settings/               # Profile, password, appearance pages
│   ├── dashboard.tsx           # Authenticated starter dashboard
│   └── welcome.tsx             # Unused starter landing page
├── services/                   # Frontend API/client helper modules (future)
├── types/
│   ├── api.ts                  # Shared API response, pagination, and error TS interfaces
│   ├── catalogue.ts            # Boat catalogue, gallery, filters, and paginator TS interfaces
│   ├── configurator.ts         # 3D boat part, camera preset, and serializable payload TS types
│   ├── index.ts                # Shared Inertia, Auth, Nav, and User TS interfaces
│   └── vite-env.d.ts
└── app.tsx                     # Inertia + React application bootstrap
```

## Asset, View & Storage Structure

- `resources/views/pdf/customization-request-summary.blade.php` — Dompdf template for customer customization request PDF summaries.
- `storage/app/private/customization-assets/` — Private customer logos (`logos/`) and multi-angle 3D preview renders (`previews/`) served only via policy-checked routes or temporary signed URLs.
- `storage/app/public/models/` — Uploaded GLB/GLTF 3D boat & accessory assets (served publicly at `/storage/models/...` via `public/storage` link).
- `public/models/boats/fishing_boat_prototype.glb` — Temporary Sri Lankan FRP fishing boat prototype GLB asset (268,912 bytes, 23 meshes).
- `public/images/boats/` — Optimized traditional Sri Lankan FRP fishing boat hero & gallery images (`fishing-boat-hero.jpg`, `fishing-boat-prototype-main.jpg`, `fishing-boat-prototype-side.jpg`).

## Test Structure (`tests/`)

- `tests/Feature/Api/V1/` — REST API tests (`ApiFoundationTest.php`, `BoatCatalogueApiTest.php`, `CustomizationWorkflowApiTest.php`)
- `tests/Feature/Auth/` — Existing authentication feature tests
- `tests/Feature/Customer/` — Customer web & configurator tests (`BoatConfiguratorTest.php`, `CustomerWebsiteTest.php`, `CustomizationWorkflowTest.php`)
- `tests/Feature/Settings/` — Existing settings feature tests
- `tests/Unit/` — Framework-independent unit tests
