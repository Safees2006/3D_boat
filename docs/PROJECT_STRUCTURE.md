# Project Structure — BoatCraft

## Top-Level Layout

```text
BoatCraft/
├── AGENTS.md                   # AI & developer project rules and workflow
├── astryx-themes.ts            # CLI-generated Astryx theme module (`neutral`)
├── app/                        # Laravel backend application code
├── bootstrap/                  # Framework bootstrap & global exception/middleware config
├── config/                     # Application configuration files
├── database/                   # Migrations, factories, and seeders
├── docs/                       # Persistent project memory & technical documentation (incl. DESIGN_SYSTEM.md)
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
├── Console/
│   └── Commands/
│       ├── CreateAdminCommand.php            # `boatcraft:create-admin` interactive Admin initializer
│       └── PruneExpiredCustomizationData.php # `boatcraft:prune-expired` daily cleanup of expired drafts & temp uploads
├── Enums/
│   ├── CustomizationAssetType.php     # custom_logo, preview_image
│   ├── CustomizationRequestStatus.php # submitted, under_review, changes_requested, approved, rejected, cancelled + state machine
│   ├── DiscountType.php               # none, fixed, percentage
│   ├── OrderStatus.php                # confirmed, awaiting_production, in_production, quality_inspection, ready_for_delivery, delivered, cancelled
│   ├── PricingRuleCategory.php        # base_boat, body_color, interior_color, design_pattern, sticker, boat_name, custom_logo, other
│   ├── SavedDesignStatus.php          # draft, approved, ordered, archived
│   └── QuotationStatus.php            # draft, sent, changes_requested, accepted, declined, expired, cancelled, converted_to_order
├── Http/
│   ├── Controllers/
│   │   ├── Admin/              # Inertia controllers for Administration Dashboard
│   │   │   ├── Auth/
│   │   │   │   └── AdminAuthenticatedSessionController.php # /admin/login & /admin/logout
│   │   │   ├── AdminBoatCategoryController.php            # /admin/boat-categories CRUD & status
│   │   │   ├── AdminBoatDefaultConfigurationController.php # /admin/default-configurations/{assetId}
│   │   │   ├── AdminBoatModelAssetController.php          # /admin/3d-models upload, inspect & versioning
│   │   │   ├── AdminBoatModelController.php               # /admin/boat-models CRUD, gallery & publish
│   │   │   ├── AdminBoatPartController.php                # /admin/customizable-parts mesh/color mapping
│   │   │   ├── AdminBoatPricingRuleController.php         # /admin/pricing-rules pricing configuration CRUD
│   │   │   ├── AdminColorController.php                   # /admin/colours global palette CRUD
│   │   │   ├── AdminCustomerController.php                # /admin/customers, /{id}
│   │   │   ├── AdminCustomizationRequestController.php    # /admin/customization-requests, /{ref}, status, assignment, notes, pdf, csv, assets
│   │   │   ├── AdminDashboardController.php               # /admin/dashboard
│   │   │   ├── AdminDesignPatternController.php           # /admin/design-patterns templates & compatibility
│   │   │   ├── AdminLogoController.php                    # /admin/logos reusable custom logo library & streaming
│   │   │   ├── AdminNotificationController.php            # /admin/notifications/{id}/read & read-all
│   │   │   ├── AdminOrderController.php                   # /admin/orders create/store from saved design, payment, list, detail, milestones, notes
│   │   │   ├── AdminProfileController.php                 # /admin/profile & /admin/settings
│   │   │   ├── AdminQuotationController.php               # /admin/quotations create, edit, send, revise, cancel, pdf, convert
│   │   │   ├── AdminSavedDesignController.php             # /admin/saved-designs list, show, edit, duplicate, archive, restore, JSON/PDF/ZIP export
│   │   │   ├── AdminStickerController.php                 # /admin/stickers library & compatibility
│   │   │   ├── AdminStudioController.php                  # /admin/studio?fresh=1&design=&boat= Yard Customization Studio
│   │   │   └── AdminUserController.php                    # /admin/users Admin CRUD & active status
│   │   ├── Api/
│   │   │   └── V1/
│   │   │       ├── Admin/      # AdminDashboardController, AdminCustomizationRequestController, AdminCustomerController, AdminUserController, AdminNotificationController, AdminBoatCategoryController, AdminBoatModelController, AdminBoatModelAssetController, AdminBoatPartController, AdminBoatPricingRuleController, AdminColorController, AdminDesignPatternController, AdminStickerController, AdminBoatDefaultConfigurationController, AdminQuotationController, AdminOrderController
│   │   │       ├── ApiController.php               # Base API v1 controller (pagination & response helpers)
│   │   │       ├── BoatCategoryController.php      # GET /api/boat-categories & /api/v1/boat-categories
│   │   │       ├── BoatModelController.php         # GET /api/boat-models, /{slug}, /customization-options, /default-configuration, /design-patterns, /stickers
│   │   │       ├── CustomerAuthController.php      # Customer Sanctum mobile auth (/api/v1/auth/*)
│   │   │       ├── CustomerNotificationController.php # Customer DB notifications (/api/v1/notifications/*)
│   │   │       ├── CustomerOrderController.php     # Customer GET /api/orders, /{reference}, /{reference}/history
│   │   │       ├── CustomerQuotationController.php # Customer GET /api/quotations, /{ref}, /{ref}/pdf & accept/decline/changes
│   │   │       ├── CustomizationAssetController.php # POST /api/customization-assets & /web/customization-assets
│   │   │       ├── CustomizationDraftController.php # CRUD /api/customization-drafts & /web/customization-drafts
│   │   │       ├── CustomizationRequestController.php # POST/GET /api/customization-requests, /{ref}/pdf & /web/customization-requests
│   │   │       ├── HealthController.php            # GET /api/v1/health readiness endpoint
│   │   │       └── MobileWebViewSessionController.php # POST /api/v1/mobile/webview-session single-use launcher
│   │   ├── Auth/               # Starter authentication controllers (preserved + role-aware admin redirect)
│   │   ├── Customer/           # Inertia controllers for Customer-facing pages & configurator
│   │   │   ├── BoatCatalogueController.php                # GET /boats & /boats/{slug}
│   │   │   ├── BoatConfiguratorController.php             # GET /boat-configurator (dev route)
│   │   │   ├── BoatCustomizationController.php            # GET /boats/{slug}/customize (?draft=)
│   │   │   ├── BoatCustomizationReviewController.php      # GET /boats/{slug}/customize/review
│   │   │   ├── CustomerOrderController.php                # GET /orders/{reference}
│   │   │   ├── CustomerQuotationController.php            # GET /quotations/{reference}, /pdf & accept/decline/changes
│   │   │   ├── CustomizationAssetAccessController.php     # Private & signed GET /customization-assets/{uuid}
│   │   │   ├── CustomizationRequestConfirmationController.php # GET /customization-requests/{ref}/confirmation & /pdf
│   │   │   ├── HomeController.php                         # GET /
│   │   │   ├── MobileBoatCustomizationController.php        # GET /mobile/webview-launch & /mobile/boats/{slug}/customize
│   │   │   └── SavedDesignsController.php                 # GET /saved-designs
│   │   ├── Settings/           # User profile, password, appearance controllers (preserved)
│   │   └── Controller.php      # Base Laravel controller (includes AuthorizesRequests)
│   ├── Middleware/
│   │   ├── EnsureActiveAdmin.php      # Blocks customers & deactivated admin accounts on /admin/* and /api/admin/*
│   │   ├── HandleInertiaRequests.php  # Shares auth, admin context/notifications, and flash banners
│   │   └── ResolveMobileViteAssets.php # Forces compiled /build assets on /mobile/* & non-loopback/mobile WebView requests
│   ├── Requests/
│   │   ├── Admin/              # AdminLoginRequest & Index/Store/Update/Transition/Assign/Note/Profile validators
│   │   ├── Api/V1/             # BoatCategoryIndexRequest, BoatModelIndexRequest, IndexCustomizationRequestRequest
│   │   ├── Auth/               # Starter auth request validators
│   │   ├── Customization/      # StoreCustomizationAssetRequest, SaveCustomizationDraftRequest, UpdateCustomizationDraftRequest, StoreCustomizationRequestRequest
│   │   └── Settings/           # Starter settings request validators
│   └── Resources/
│       └── Api/V1/             # Catalogue/Customization resources + Admin/* resources
├── Models/
│   │   ├── BoatCategory.php
│   │   ├── BoatCustomizationDraft.php
│   │   ├── BoatDefaultConfiguration.php
│   │   ├── BoatModel.php
│   │   ├── BoatModelAsset.php
│   │   ├── BoatModelImage.php
│   │   ├── BoatPart.php
│   │   ├── BoatPricingRule.php
│   │   ├── Color.php
│   │   ├── Customer.php
│   │   ├── CustomizationRequest.php
│   │   ├── CustomizationRequestActivityLog.php
│   │   ├── CustomizationRequestAsset.php
│   │   ├── CustomizationRequestNote.php
│   │   ├── CustomizationRequestStatusHistory.php
│   │   ├── DesignPattern.php
│   │   ├── Order.php
│   │   ├── OrderItem.php
│   │   ├── OrderNote.php
│   │   ├── OrderStatusHistory.php
│   │   ├── Quotation.php
│   │   ├── QuotationAcceptance.php
│   │   ├── QuotationDelivery.php
│   │   ├── QuotationItem.php
│   │   ├── QuotationRevision.php
│   │   ├── QuotationStatusHistory.php
│   │   ├── Sticker.php
│   │   └── User.php                # Authenticatable user model with Sanctum HasApiTokens & single-role Admin helpers
├── Notifications/
│   ├── CustomerOrderNotification.php         # DB notification sent to customers on customer-visible order status updates
│   ├── CustomerQuotationNotification.php     # DB notification sent to customers when quotations are sent/revised/cancelled
│   ├── CustomerRequestStatusNotification.php # DB notification sent to customers on request status transitions
│   ├── NewCustomizationRequestNotification.php # DB notification sent to active admins on new submission
│   ├── OrderCreatedNotification.php
│   ├── OrderStatusUpdatedNotification.php
│   ├── QuotationAcceptedNotification.php
│   ├── QuotationChangesRequestedNotification.php
│   └── QuotationDeclinedNotification.php
├── Policies/
│   ├── BoatCategoryPolicy.php
│   ├── BoatCustomizationDraftPolicy.php
│   ├── BoatDefaultConfigurationPolicy.php
│   ├── BoatModelAssetPolicy.php
│   ├── BoatModelPolicy.php
│   ├── BoatPartPolicy.php
│   ├── BoatPricingRulePolicy.php
│   ├── ColorPolicy.php
│   ├── CustomerPolicy.php
│   ├── CustomizationRequestAssetPolicy.php
│   ├── CustomizationRequestPolicy.php
│   ├── DesignPatternPolicy.php
│   ├── OrderPolicy.php
│   ├── QuotationPolicy.php
│   ├── StickerPolicy.php
│   └── UserPolicy.php
├── Providers/
│   └── AppServiceProvider.php  # Model::preventLazyLoading & rate limiters (incl. admin-api)
├── Services/
│   ├── Admin/
│   │   ├── AdminBoatCategoryService.php             # Boat category CRUD, image upload & safe deletion
│   │   ├── AdminBoatDefaultConfigurationService.php # Asset-scoped default configuration save & validation
│   │   ├── AdminBoatModelAssetService.php           # Versioned GLB storage, inspection & activation
│   │   ├── AdminBoatModelService.php                # Boat model CRUD, gallery images & publish guard
│   │   ├── AdminBoatPartService.php                 # Multi-mesh customizable part mapping & schema sync
│   │   ├── AdminColorService.php                    # Global colour palette CRUD & historical safety
│   │   ├── AdminCustomerService.php                 # Paginated customer directory & profile updates
│   │   ├── AdminCustomizationRequestService.php     # Filtering, locked transitions, assignments, notes, 3D payload & safe CSV
│   │   ├── AdminDashboardService.php                # Cross-DB dashboard KPIs, charts & activity queries
│   │   ├── AdminDesignPatternService.php            # Design pattern templates, UV-mask check & compatibility
│   │   ├── AdminOrderService.php                    # Order creation/listing, milestone transitions & private yard notes
│   │   ├── AdminQuotationService.php                # Quotation create, update, send, immutable revisions, cancel & convert
│   │   ├── AdminStickerService.php                  # Sticker library CRUD, image upload & compatibility
│   │   ├── AdminUserService.php                     # Admin user CRUD & last-active-Admin protection
│   │   └── BoatPublishingValidator.php              # Structured 7-point publishing readiness verification
│   ├── BoatConfiguratorOptionsService.php           # Dynamic DB parts, colours, patterns, stickers & default resolver
│   ├── BoatCustomizationService.php                 # Strict server-side schemaVersion=2 & dynamic rule validation
│   ├── BoatPricingCalculatorService.php             # Rule matching & integer-cent subtotal/discount/tax/total computation
│   ├── CustomerOrderService.php                     # Customer/guest order detail & visible milestone queries
│   ├── CustomerQuotationService.php                 # Customer/guest quotation access, acceptance, decline & change requests
│   ├── CustomizationAssetService.php                # Private logo/preview image validation, signed URLs & temp cleanup
│   ├── CustomizationDraftService.php                # Versioned draft save/update/restore service
│   ├── CustomizationRequestService.php              # Atomic request submission, snapshot, idempotency & admin notifications
│   ├── CustomizationSummaryPdfService.php           # Shared Dompdf request summary generator (Customer & Admin)
│   ├── GlbInspector.php                             # Server-side binary GLB parser, URI guard & metadata inspector
│   ├── QuotationPdfService.php                      # Shared Dompdf quotation PDF generator (excludes private_notes)
│   └── RequestReferenceGenerator.php                # Concurrency-safe BC / QT / ORD YYYY-000001 reference generator
└── Support/
    ├── ApiResponse.php         # Standardized JSON envelope builder (success, created, paginated, error)
    ├── BoatPresenter.php       # Customer Inertia card/detail/configurator view-model presenter
    ├── GuestAccessTokenStore.php # SHA-256 guest tokens (`guest_draft_tokens`, `guest_request_tokens`, `guest_quotation_tokens`, `guest_order_tokens`)
    ├── HistoricalModelPayload.php # Exact historical 3D GLB & asset payload builder (no silent replacement)
    ├── Money.php               # Exact integer minor-unit (cent) financial arithmetic helper
    ├── PublicAssetUrl.php      # Absolute mobile & root-relative web asset URL helper
    └── PublicMediaStorage.php  # Safe image validation/storage, existence check & cleanup on public disk

config/
└── boatcraft.php               # Reference prefix, draft/temp-asset TTL, upload limits & admin env config

routes/
├── api/
│   ├── admin.php               # Admin REST API routes (/api/admin/* & /api/v1/admin/*)
│   ├── auth.php                # Mobile customer Sanctum auth & /api/v1/mobile/webview-session routes
│   ├── catalogue.php           # Public rate-limited boat catalogue & customization-options API routes
│   ├── customization.php       # Customization asset upload, draft CRUD & request submission API routes
│   ├── notifications.php       # Customer DB notifications API routes (/api/v1/notifications/*)
│   ├── sales.php               # Customer quotation & order tracking API routes (/api/quotations/*, /api/orders/*)
│   └── v1.php                  # Versioned REST API routes (/api/v1/*, named api.v1.*)
├── admin.php                   # Admin Inertia routes (/admin/*, named admin.*)
├── api.php                     # API entry point (loads api/v1.php, api/auth.php, api/catalogue.php, api/customization.php, api/sales.php, api/notifications.php, api/admin.php)
├── auth.php                    # Authentication routes (login, register, verification, reset)
├── console.php                 # Artisan console commands & daily `boatcraft:prune-expired` schedule (02:30)
├── customer.php                # Customer Inertia routes, /mobile/* WebView launcher/configurator & private asset routes
├── settings.php                # Profile, password, appearance routes
└── web.php                     # Web entry point (home, dashboard, requires modular route files)
```

## Frontend Structure (`resources/js/`)

```text
resources/js/
├── components/
│   ├── admin/                  # Reusable Admin Portal UI components
│   │   ├── AdminCharts.tsx             # Re-exports RequestOverviewChart & RequestStatusChart
│   │   ├── AdminGlbViewer.tsx          # Interactive R3F GLB model inspector with part highlighting & live colour test
│   │   ├── AdminNavbar.tsx             # Compact top bar (toggles, breadcrumb, quick search, theme, notifications, profile)
│   │   ├── AdminPagination.tsx
│   │   ├── AdminSidebar.tsx            # Fixed-width collapsible left sidebar (`ADMIN_SIDEBAR_DIMENSIONS`), independent nav scroll, mobile drawer + bottom profile/logout section
│   │   ├── ConfirmActionDialog.tsx
│   │   ├── EmptyState.tsx              # Reusable empty state container
│   │   ├── LoadingSkeleton.tsx         # Dashboard, chart & table loading skeletons
│   │   ├── NotificationDropdown.tsx    # DB-backed unread badge & read actions dropdown
│   │   ├── PageHeader.tsx              # Reusable welcome/section header with actions slot
│   │   ├── PopularBoatModels.tsx       # Top requested hulls thumbnail cards
│   │   ├── ProfileDropdown.tsx         # User avatar, name/email, profile/settings & logout menu (no role badges)
│   │   ├── QuotationItemsEditor.tsx    # Interactive quotation line-item, discount & tax editor
│   │   ├── RecentRequestsTable.tsx     # Compact recent requests summary table
│   │   ├── RequestOverviewChart.tsx    # Responsive SVG area+line chart with hover tooltips
│   │   ├── RequestStatusChart.tsx      # Responsive SVG donut chart for all 6 request statuses
│   │   ├── RightDrawer.tsx
│   │   ├── SidebarDropdown.tsx         # Collapsible nested submenu component (Boat Management architecture)
│   │   ├── SidebarItem.tsx             # Collapsible tooltip-aware sidebar nav link
│   │   ├── StatisticCard.tsx           # Reusable KPI stat card
│   │   ├── StatusBadge.tsx             # StatusIndicator compatibility wrapper
│   │   ├── StatusIndicator.tsx         # Compact status dot + label indicator
│   │   └── ThemeToggle.tsx             # Light / Dark / System theme dropdown toggle
│   ├── common/                 # Shared BoatCraft domain components (future)
│   ├── configurator/           # Interactive 3D viewer & personalization components
│   │   ├── BoatCanvasViewer.tsx
│   │   ├── BoatConfiguratorWorkspace.tsx # Shared customer web & mobile WebView 3D configurator workspace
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
│   ├── admin-layout.tsx        # Viewport-locked (`h-dvh overflow-hidden`) marine admin shell with fixed sidebar, stationary top navbar, and scrollable `<main>` content area
│   ├── app/                    # Sidebar & header layouts
│   ├── auth/                   # Auth card/simple/split layouts
│   ├── settings/               # Settings layout
│   └── customer-layout.tsx     # Dedicated customer-facing marine website header/nav/footer layout
├── lib/
│   ├── customization-client.ts   # Draft/request/asset fetch helpers, sessionStorage transfer & pending logo cache
│   ├── design-exporter.ts        # 6-angle PNG/JPG canvas capture, customized GLB export, JSON download & PDF/ZIP submission helpers
│   ├── hull-graphics-renderer.ts # Curved hull UV projection, normal-offset overlays & CanvasTexture generators
│   ├── mobile-webview-bridge.ts  # Legacy WebView bridge helpers (routes disabled)
│   └── utils.ts                # Tailwind class merging & utilities
├── pages/
│   ├── admin/                  # Admin Portal Inertia pages
│   │   ├── 3d-models/
│   │   │   ├── index.tsx       # Versioned 3D GLB assets library & upload drawer (/admin/3d-models)
│   │   │   └── show.tsx        # GLB mesh/material/UV inspector & orientation/scale editor (/admin/3d-models/{id})
│   │   ├── boat-categories/
│   │   │   └── index.tsx       # Boat categories listing & Add/Edit right drawer (/admin/boat-categories)
│   │   ├── boat-models/
│   │   │   ├── index.tsx       # Boat models catalogue listing & Add/Edit right drawer (/admin/boat-models)
│   │   │   └── show.tsx        # Model details, image gallery manager & 7-point publish readiness checklist (/admin/boat-models/{id})
│   │   ├── colours/
│   │   │   └── index.tsx       # Global marine colour palette CRUD & swatch drawer (/admin/colours)
│   │   ├── customizable-parts/
│   │   │   └── index.tsx       # Asset mesh-to-part mapping, live 3D highlight & approved swatch assignment (/admin/customizable-parts)
│   │   ├── customization-requests/
│   │   │   ├── index.tsx       # Requests listing, search, filters, sorting, CSV export
│   │   │   └── show.tsx        # Request details, Read-Only 3D viewer, workflow actions, notes & audit log
│   │   ├── customers/
│   │   │   ├── index.tsx       # Customer directory & contact edit drawer
│   │   │   └── show.tsx        # Customer contact profile & associated requests history
│   │   ├── default-configurations/
│   │   │   └── show.tsx        # Visual 3D default boat configuration editor (/admin/default-configurations/{assetId})
│   │   ├── design-patterns/
│   │   │   └── index.tsx       # Decorative design patterns, mask uploads & compatible boat mapping (/admin/design-patterns)
│   │   ├── logos/
│   │   │   └── index.tsx       # Reusable Yard Logo Library CRUD & asset usage inspection (/admin/logos)
│   │   ├── orders/
│   │   │   ├── create.tsx      # Direct Order creation from Approved Saved Design with total/advance/balance (/admin/orders/create)
│   │   │   ├── index.tsx       # Confirmed orders listing, search & status filters (/admin/orders)
│   │   │   └── show.tsx        # Order details, balance & payment update, read-only 3D spec, milestone timeline & notes (/admin/orders/{id})
│   │   ├── pricing-rules/
│   │   │   └── index.tsx       # Configurable boat & customization charge rules CRUD (/admin/pricing-rules)
│   │   ├── quotations/
│   │   │   ├── create.tsx      # Full-page quotation builder from approved request (/admin/quotations/create/{ref})
│   │   │   ├── index.tsx       # Quotations listing, filters & approved request picker (/admin/quotations)
│   │   │   └── show.tsx        # Quotation details, send, revise, PDF, portal link & convert-to-order (/admin/quotations/{id})
│   │   ├── saved-designs/
│   │   │   ├── index.tsx       # Saved Designs (`DES-YYYY-000001`) directory, status filters & actions (/admin/saved-designs)
│   │   │   └── show.tsx        # Saved Design detail, 3D preview, export drawer (PNG/JPG/PDF/GLB/JSON/ZIP) & Create Order (/admin/saved-designs/{id})
│   │   ├── stickers/
│   │   │   └── index.tsx       # Marine sticker catalog, image upload & compatible boat mapping (/admin/stickers)
│   │   ├── studio/
│   │   │   └── index.tsx       # Private Boat Yard 3D Customization Studio (/admin/studio) with Reset Design vs New Customization guard & exports
│   │   ├── users/
│   │   │   └── index.tsx       # Admin system users directory & Add/Edit right drawer
│   │   ├── dashboard.tsx       # Admin KPI dashboard & charts (/admin/dashboard)
│   │   ├── login.tsx           # Dedicated admin login (/admin/login)
│   │   └── profile.tsx         # Admin profile, password & theme preferences (/admin/profile, /admin/settings)
│   ├── auth/                   # Login, register, reset, verification pages
│   ├── customer/               # Customer Inertia pages
│   │   ├── boats/
│   │   │   ├── index.tsx       # Boat catalogue (/boats)
│   │   │   └── show.tsx        # Boat details (/boats/{slug})
│   │   ├── boat-configurator.tsx                # Dynamic 3D boat configurator (/boats/{slug}/customize & /boat-configurator)
│   │   ├── customization-request-confirmation.tsx # Request confirmation & PDF summary link (/customization-requests/{ref}/confirmation)
│   │   ├── customization-review.tsx             # Dedicated 6-angle review & submission page (/boats/{slug}/customize/review)
│   │   ├── home.tsx                             # Customer home page (/)
│   │   ├── order-show.tsx                       # Customer manufacturing order tracking & 3D spec (/orders/{ref})
│   │   ├── quotation-show.tsx                   # Customer quotation inspection, PDF & accept/decline/changes portal (/quotations/{ref})
│   │   └── saved-designs.tsx                    # Saved drafts, submitted requests, quotations & orders (/saved-designs)
│   ├── mobile/                 # Mobile WebView Inertia pages
│   │   └── boat-configurator.tsx                # Headless mobile 3D configurator (/mobile/boats/{slug}/customize)
│   ├── settings/               # Profile, password, appearance pages
│   ├── dashboard.tsx           # Authenticated starter dashboard
│   └── welcome.tsx             # Unused starter landing page
├── services/                   # Frontend API/client helper modules (future)
├── types/
│   ├── admin.ts                # Admin dashboard, request workflow, customer & user management TS interfaces
│   ├── api.ts                  # Shared API response, pagination, and error TS interfaces
│   ├── catalogue.ts            # Boat catalogue, gallery, filters, and paginator TS interfaces
│   ├── configurator.ts         # 3D boat part, camera preset, and serializable payload TS types
│   ├── index.ts                # Shared Inertia, Auth, Nav, and User TS interfaces
│   └── vite-env.d.ts
├── themes/
│   └── boatcraft/              # Custom Astryx theme source (`boatcraft.source.ts`) & compiled CSS/JS tokens
└── app.tsx                     # Inertia + React application bootstrap with `BoatCraftThemeRoot`
```

## Asset, View & Storage Structure

- `resources/views/pdf/saved-design-summary.blade.php` — Dompdf template for Yard Saved Design specification sheets (`DES-YYYY-000001`) with multi-angle JPEG 3D previews and component breakdown.
- `resources/views/pdf/customization-request-summary.blade.php` — Dompdf template for historical customization request PDF summaries.
- `resources/views/pdf/quotation.blade.php` — Dompdf template for quotation PDFs (excludes `private_notes`).
- `storage/app/private/customization-assets/` — Private custom logos (`logos/`, `library/`), Saved Design preview captures, and historical request preview renders served only to authorized Admins via policy-checked routes.
- `storage/app/public/models/` — Uploaded GLB/GLTF 3D boat & accessory assets (served publicly at `/storage/models/...` via `public/storage` link).
- `public/models/boats/fishing_boat_prototype.glb` — Temporary Sri Lankan FRP fishing boat prototype GLB asset (268,912 bytes, 23 meshes).
- `public/images/boats/` — Optimized traditional Sri Lankan FRP fishing boat hero & gallery images (`fishing-boat-hero.jpg`, `fishing-boat-prototype-main.jpg`, `fishing-boat-prototype-side.jpg`).

## Test Structure (`tests/`)

- `tests/Feature/Admin/` — Admin auth, workflow, Yard Studio & exports/orders (`AdminYardStudioAndWorkflowTest.php`), boat categories, boat models, 3D assets, parts, colours, design patterns, stickers, default configurations, publishing integration, pricing rules & quotations/orders (`AdminDashboardAndWorkflowTest.php`, `AdminBoatCategoryTest.php`, `AdminBoatModelTest.php`, `AdminBoatModelAssetTest.php`, `AdminBoatPartTest.php`, `AdminBoatPricingRuleTest.php`, `AdminColorTest.php`, `AdminDesignPatternTest.php`, `AdminStickerTest.php`, `AdminDefaultConfigurationTest.php`, `AdminPublishingAndIntegrationTest.php`, `AdminQuotationAndOrderTest.php`)
- `tests/Feature/Api/V1/` — Internal Admin REST API tests (`ApiFoundationTest.php`, `BoatCatalogueApiTest.php`, `CustomizationWorkflowApiTest.php`, `AdminPortalApiTest.php`, `SalesQuotationAndOrderApiTest.php`, `MobileIntegrationApiTest.php`)
- `tests/Feature/Auth/` — Admin-only authentication and disabled public registration tests (`AuthenticationTest.php`, `RegistrationTest.php`, `PasswordResetTest.php`, `PasswordConfirmationTest.php`, `EmailVerificationTest.php`)
- `tests/Feature/Customer/` — Public customer route deactivation verification & Studio dynamic GLB tests (`BoatConfiguratorTest.php`, `CustomerWebsiteTest.php`, `CustomizationWorkflowTest.php`, `DynamicGlbCustomizationTest.php`)
- `tests/Feature/Settings/` — Admin-only settings feature tests (`ProfileUpdateTest.php`, `PasswordUpdateTest.php`)
- `tests/Unit/` — Framework-independent unit tests
