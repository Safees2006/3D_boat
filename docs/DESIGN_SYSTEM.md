# BoatCraft Design System Architecture (Meta Astryx)

BoatCraft integrates the official open-source **Meta Astryx Design System** (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@astryxdesign/cli`, `@stylexjs/stylex`) alongside **Tailwind CSS v4** as the primary React UI component system for the Admin Dashboard, Customer Website, and Configurator control panels.

---

## 1. Installed Packages & License

| Package | Installed Version Spec | Role |
| --- | --- | --- |
| `@astryxdesign/core` | `^0.7.26` | Precompiled React 19 UI components (`Button`, `Card`, `Drawer`, `Dialog`, `TextInput`, `TextArea`, `Selector`, `CheckboxInput`, `SegmentedControl`, `TabList`, `Pagination`, `Badge`, `StatusDot`, `Tooltip`, `DropdownMenu`, `Popover`, `EmptyState`, `Skeleton`, `Layout`) + runtime `<Theme>` provider |
| `@astryxdesign/theme-neutral` | `^0.7.26` | Base Neutral theme extended by `boatcraftTheme` |
| `@stylexjs/stylex` | `^0.18.x` (peer) | Required runtime peer dependency for Astryx components (using precompiled Astryx CSS, without introducing a Vite StyleX build plugin) |
| `@astryxdesign/cli` (dev) | `^0.7.26` | Component prop discovery (`npx astryx component`), documentation (`npx astryx docs`), theme compiler (`npx astryx theme build`), and static health verification (`npx astryx doctor`) |

- **License**: MIT License (`@astryxdesign/core`, `@astryxdesign/theme-neutral`, `@astryxdesign/cli`).
- **Beta Considerations (`v0.7.26`)**:
  - `npx astryx upgrade --from <old> --apply` and `npx astryx theme build` must be re-run whenever upgrading `@astryxdesign/*` versions because prebuilt `.js` / `.css` theme bundles trust `__built: true`.
  - Keep Astryx prop names exact (`label` instead of `children` on `Button`/`Badge`, `value`+`onChange` receiving string/boolean directly, `isDisabled`/`isLoading`/`isRequired`/`isOpen`+`onOpenChange`). Verify any new component with `npx astryx component <Name>` before use.

---

## 2. CSS Cascade Layer Order & Tailwind Coexistence

Configured in [resources/css/app.css](file:///c:/xampp/htdocs/BoatCraft/resources/css/app.css):

```css
@layer reset, theme, base, astryx-base, astryx-theme, components, utilities;

@import 'tailwindcss';
@import '@astryxdesign/core/reset.css';
@import '@astryxdesign/core/astryx.css';
@import '../js/themes/boatcraft/boatcraftTheme.css';
```

- **Why `@layer` comes first**: Pre-declaring `@layer reset, theme, base, astryx-base, astryx-theme, components, utilities;` above `@import 'tailwindcss';` ensures Astryx's reset remains lowest precedence, Astryx component/theme layers sit cleanly in the middle, and Tailwind `utilities` retain highest specificity for layout overrides.
- **Generated Theme Module (`astryx-themes.ts`)**: `npx astryx theme add neutral` generated [astryx-themes.ts](file:///c:/xampp/htdocs/BoatCraft/astryx-themes.ts), which imports `@astryxdesign/theme-neutral/built`, `@astryxdesign/theme-neutral/theme.css`, and `@astryxdesign/theme-neutral/fonts.css` once (preventing duplicate `@font-face` registration with `resources/css/app.css`).
- **Why `@theme inline` is used**: BoatCraft's Tailwind `@theme inline` block inlines starter shadcn variables (`--accent`, `--border`, `--card`, etc.) directly into utility classes so Astryx runtime theme tokens (`--color-accent`, `--color-border`, etc.) do not alter unmigrated starter `auth`/`settings` primitives.
- **Verified Imports Order**: [resources/js/app.tsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/app.tsx) imports `../css/app.css` on line 1 before importing `../../astryx-themes` and `boatcraftTheme`.

---

## 3. BoatCraft Custom Astryx Theme (`boatcraftTheme`)

- **Source**: [resources/js/themes/boatcraft/boatcraft.source.ts](file:///c:/xampp/htdocs/BoatCraft/resources/js/themes/boatcraft/boatcraft.source.ts)
- **Built Outputs**: `boatcraft.js`, `boatcraft.d.ts`, `boatcraft.variants.d.ts`, `boatcraftTheme.css`, `boatcraftTheme.css.d.ts` (generated via `npx astryx theme build resources/js/themes/boatcraft/boatcraft.source.ts --out resources/js/themes/boatcraft/boatcraftTheme.css`)
- **Typography**: `Instrument Sans` primary with `"Noto Sans Sinhala", "Noto Sans Tamil"` fallbacks matching [resources/views/app.blade.php](file:///c:/xampp/htdocs/BoatCraft/resources/views/app.blade.php).
- **Token Mapping (`[light, dark]`)**:
  - `--color-accent`: `['#126B9A', '#0891B2']` (`Ocean Blue` / `Marine Teal`, paired with `#FFFFFF` `--color-on-accent`)
  - `--color-background-body`: `['#F4F7FA', '#020617']`
  - `--color-background-surface` / `--color-background-card`: `['#FFFFFF', '#0F172A']`
  - `--color-text-primary`: `['#092D40', '#F8FAFC']` (`Primary Navy` / Crisp White)
  - `--color-info`: `['#0891B2', '#06B6D4']`
  - `--color-warning`: `'#F59E0B'` (`Accent Orange`)

### Dark / Light Mode Synchronization

1. **Global Root & SSR Providers**: `BoatCraftThemeRoot` in [resources/js/app.tsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/app.tsx) wraps Inertia `<App>` ONCE with `<Theme theme={themes[defaultThemeSlug]} mode={appearance}><Theme theme={boatcraftTheme} mode={appearance}>...</Theme></Theme>`. [resources/js/ssr.jsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/ssr.jsx) wraps SSR `<App>` in `<Theme theme={boatcraftTheme} mode="light">` using the precompiled JS/CSS theme outputs for zero hydration flash.
2. **Synchronized Hook**: [resources/js/hooks/use-appearance.tsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/hooks/use-appearance.tsx) broadcasts custom `'boatcraft:appearance-change'` events so toggling appearance via navbar `ThemeToggle`, `admin/profile`, or `admin/login` updates both Tailwind `.dark` classes and Astryx `<Theme mode>` without page reload.
3. **Customer Storefront Isolation**: [resources/js/layouts/customer-layout.tsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/layouts/customer-layout.tsx) wraps customer pages in a nested `<Theme theme={boatcraftTheme} mode="light">` so the customer website remains crisp marine-light regardless of any Admin dark-mode preference.

---

## 4. Layout & Component Architecture Rules

### Admin Portal Shell & Fixed Sidebar
- Defined in [resources/js/layouts/admin-layout.tsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/layouts/admin-layout.tsx) and [resources/js/components/admin/AdminSidebar.tsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/components/admin/AdminSidebar.tsx).
- Viewport-locked flex shell (`flex h-dvh w-full overflow-hidden`) keeps `AdminSidebar` (`w-64 min-w-64 max-w-64` expanded, `w-[72px] min-w-[72px] max-w-[72px]` collapsed via `ADMIN_SIDEBAR_DIMENSIONS`) and `AdminNavbar` stationary while only `<main>` scrolls vertically.
- Sidebar branding header and bottom Admin profile/logout footer remain pinned while `<nav className="admin-scrollbar min-h-0 flex-1 overflow-y-auto">` scrolls independently only if needed.
- Collapse toggle (`localStorage`), icon-only collapsed tooltips (`@astryxdesign/core/Tooltip`), nested Boat Management submenu, and mobile drawer (`w-72`) remain intact across all Admin pages.

### Right-Side Drawers (`RightDrawer`)
- Standardized globally in [resources/js/components/admin/RightDrawer.tsx](file:///c:/xampp/htdocs/BoatCraft/resources/js/components/admin/RightDrawer.tsx) + `boatcraftTheme` (`drawer: { padding: '24px' }`, `'drawer-header-title-block': { gap: '6px' }`).
- Uses matching `padding={6}` (`24px`) on BOTH `<Drawer>` and `<Layout height="fill" padding={6}>` so stationary `<DrawerHeader hasDivider>`, scrollable `<LayoutContent isScrollable>`, and stationary `<LayoutFooter hasDivider>` share identical horizontal alignment, with `~16px–24px` corner/top spacing around the `(X)` close control and `hasDivider` separating header, scrollable body, and pinned footer.
- All 4 dismissal triggers (Cancel button, Header `(X)`, outside dimmed `::backdrop` scrim click via `purpose={isSubmitting ? 'required' : 'info'}`, and `Escape`) route through a unified `requestClose()` handler: clicks inside the drawer never close it, closing is blocked while `isSubmitting` is true, and closing with unsaved edits (`isDirty` prop or internal `onInputCapture`/`onChangeCapture` fallback) opens a sibling top-layer Astryx `<Dialog>` confirmation (`"Discard unsaved changes?"`) before discarding.
- Body scroll lock and trigger focus restoration rely on native HTML `<dialog>.showModal()` via Astryx `<Drawer>`. All 17 Admin right-side drawers across 13 pages pass `footer`, `form`, `isSubmitting`, and `isDirty`.

### Grid & Card Track Rules
- Because Astryx `Card` enforces `minWidth: 0; overflow: 'clip'` and accepts `width` rather than Tailwind `col-span-*` classes, always place `<Card width="100%">` inside an explicit `min-w-0` column wrapper (`<div className="min-w-0 w-full ...">`) inside CSS Grid layouts, and use `minmax(0, ...)` tracks for split views such as Customizable Parts (`lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]`).

### 3D Canvas & Configurator Separation
- Three.js / React Three Fiber / Drei (`BoatCanvasViewer`, `AdminGlbViewer`, `FishingBoatModel`, `CameraRig`, `hull-graphics-renderer.ts`) remain completely decoupled from Astryx UI primitives to preserve WebGL capture APIs, camera presets, orbit controls, fullscreen mode, and curved UV canvas projection.
- Surrounding configurator panels (`ColorCustomizationPanel`, `BoatNameSection`, `RangeControl`, `SideSelectorControl`, `SwatchColorControl`, `CustomLogoSection`) use Astryx `TabList`, `Tab`, `Divider`, `Slider`, `Button`, `Badge`, `StatusDot`, `TextInput`, `Selector`, and `SegmentedControl`.

---

## 5. Starter UI Dependencies Note

- `resources/js/components/ui/*` and `resources/js/pages/{auth,settings}/*` retain starter Radix UI / `@headlessui/react` primitives where directly used by Laravel starter auth/settings scaffolding. All BoatCraft Admin, Customer, and Configurator feature surfaces use Meta Astryx components.
- Whenever updating forms or pages, consult `npx astryx component <ComponentName>` and run `npx astryx doctor` + `npx astryx doctor --built public/build` alongside `npm run build` and `npm run lint`.
