# CrashMap

**Version:** 0.7.78

**CrashMap** ([crashmap.io](https://crashmap.io)) is a public-facing web application for visualizing crash data involving injuries and fatalities to bicyclists and pedestrians in Washington State. Crash data is self-collected from state DOT sources and displayed on an interactive, filterable map — making it easy to explore where and how crashes happen in your community.

---

## Overview

Every year, bicyclists and pedestrians are injured or killed in preventable crashes. CrashMap puts that data on the map — literally. By visualizing crash records with severity, mode, date, and location filters, CrashMap helps advocates, planners, journalists, and concerned residents understand crash patterns and make the case for safer streets.

The application is built as a **classic three-tier architecture** (Client → GraphQL API → PostgreSQL database), deployed as a single Next.js application on [Render](https://render.com/). All crash data is open and publicly accessible — no account required.

---

## Data

Crash data is sourced from the [WSDOT Crash Data Portal](https://www.wsdot.wa.gov/mapsdata/crash/crashdatadownload.htm) via the ESRI feature API. The [esri-exporter](https://github.com/nickmagruder/esri-exporter) companion tool handles fetching records, converting them to SQL, and generating import files for the database.

For the full import workflow (fetch → generate → import → refresh → validate), see the [Data Pipeline Guide](data-pipeline.md).

---

## Features

### Interactive Map

- Crash locations rendered as color-coded dots using [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/), with severity visible at a glance
- Click any crash dot to open its details in a panel on the right (a sheet on phones): date, time, injury type, mode, city/county, jurisdiction, involved persons, and collision report number
- The panel includes links to **Apple Maps** and **Google Street View** for the crash location
- Copy the collision report number to clipboard directly from the panel
- **3D tilt view** (pitch 45°) and zoom controls built into the map
- **Satellite imagery** toggle for aerial context

### Severity Color Scale

Crashes are rendered in four layers so higher-severity dots always appear on top:

| Severity       | Color         | Meaning                               |
| -------------- | ------------- | ------------------------------------- |
| Death          | Deep orange   | Fatal crash                           |
| Major Injury   | Middle orange | Suspected serious injury              |
| Minor Injury   | Light orange  | Suspected minor or possible injury    |
| None / Unknown | Gray          | No apparent injury or unknown outcome |

Those shades are the light map’s. The ramp gets darker with severity there, and runs the other way, lighter with severity, on the dark and satellite maps.

An **accessible color palette** (Paul Tol Muted scheme — teal, tan, rose, indigo) is available via the Eye icon for users with color vision differences.

### Filters

All filters combine with AND logic and update the map in real time:

| Filter       | Options                                                        |
| ------------ | -------------------------------------------------------------- |
| **Mode**     | All / Bicyclist / Pedestrian                                   |
| **Severity** | Death, Major Injury, Minor Injury, None/Unknown                |
| **Date**     | 90 Days, YTD, 1 Year, Last Year, 3 Years, or custom date range |
| **Location** | County and City (independent, not cascading)                   |

### Smart Map Behavior

- **Auto-zoom**: Selecting a county or city automatically animates the map to fit the matching crashes
- **Update as map moves**: Toggle on to continuously query crashes within the current viewport as you pan and zoom
- **Metered zoom**: Clicking a crash zooms to exactly halfway between your current zoom and street level — never jarring

### URL-Based State

Every filter is encoded in the URL, so you can **share a filtered view** just by copying the address bar. Opening a shared link loads the same filters. The map position and display settings (satellite view, accessible colors, theme) are not part of the link.

### Data Export

Export crash records as a **CSV file** for use in spreadsheets or GIS tools. The export uses the mode, severity and date filters you've set; the area depends on **Update search as map moves**:

- **Off**: crashes in the selected state, county and city. The filename includes them, any custom date range, and the export date (e.g., `crashmap-washington-king-2026-12-30.csv`).
- **On**: crashes in the visible map area, including the small margin the map loads around it, whatever county or city is selected. The filename leaves out the state, county and city (e.g., `crashmap-2026-12-30.csv`). The button is disabled until the map has loaded and its visible area is known.

In both modes the button is also disabled when the filters load no crashes: no dates are selected, every severity is unchecked, or a date preset is waiting for the dataset's date range to load.

### Light / Dark Mode

The map and UI automatically match your system preference, with a manual toggle. The Mapbox basemap swaps between `light-v11` and `dark-v11` to match.

---

## Tech Stack

| Layer            | Technology                                                                                    |
| ---------------- | --------------------------------------------------------------------------------------------- |
| Frontend         | [Next.js](https://nextjs.org/) (App Router) + React + TypeScript                              |
| UI Components    | [shadcn/ui](https://ui.shadcn.com/) (Radix UI + Tailwind CSS)                                 |
| Map              | [Mapbox GL JS](https://docs.mapbox.com/mapbox-gl-js/) via `react-map-gl`                      |
| State Management | React Context (`useReducer`)                                                                  |
| API              | [Apollo Server](https://www.apollographql.com/docs/apollo-server/) at `/api/graphql`          |
| GraphQL Client   | [Apollo Client](https://www.apollographql.com/docs/react/) with InMemoryCache                 |
| ORM              | [Prisma 7](https://www.prisma.io/) (`prisma-client` generator + `@prisma/adapter-pg`)         |
| Database         | PostgreSQL + PostGIS on [Render](https://render.com/)                                         |
| Hosting          | Render (Professional web service + Basic PostgreSQL)                                          |
| Type Safety      | `graphql-codegen` for end-to-end GraphQL types                                                |
| Monitoring       | [Sentry](https://sentry.io/) + [Lighthouse CI](https://github.com/GoogleChrome/lighthouse-ci) |

---

## Getting Started

### Prerequisites

- **Node.js 24** (see `.nvmrc`)
- **npm**
- A **PostgreSQL** database (the schema is introspected — no migrations needed)
- A **Mapbox** account and public access token ([sign up free](https://account.mapbox.com/))

### 1. Clone the Repository

```bash
git clone https://github.com/nickmagruder/crashmap.git
cd crashmap
```

### 2. Install Dependencies

```bash
npm install
```

This also runs `prisma generate` automatically via the `postinstall` script, generating the Prisma client from your schema.

### 3. Configure Environment Variables

Copy the example env file and fill in your values:

```bash
cp .env.example .env
```

| Variable                   | Description                                                         |
| -------------------------- | ------------------------------------------------------------------- |
| `DATABASE_URL`             | PostgreSQL connection string (append `?sslmode=require` for Render) |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Your Mapbox public access token                                     |
| `NEXT_PUBLIC_SENTRY_DSN`   | Optional: Sentry DSN for error reporting                            |
| `SENTRY_AUTH_TOKEN`        | Optional: lets the build upload source maps to Sentry               |

> **Note:** Use `.env` rather than `.env.local`: the Prisma CLI reads only `.env`. Never commit either file; both are gitignored.

### 4. Set Up the Database

CrashMap uses `prisma db pull` to introspect an existing database — **do not run `prisma migrate dev`**. Your database must already have the PostGIS extension, the `crashdata` table, and the `filter_metadata` and `available_years` materialized views, which the filter options come from (see [ARCHITECTURE.md](ARCHITECTURE.md)).

To pull the current schema:

```bash
npx prisma db pull
npx prisma generate
```

### 5. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. The GraphQL API is available at [http://localhost:3000/api/graphql](http://localhost:3000/api/graphql) with the Apollo Sandbox Explorer.

---

## Development Commands

| Command                 | Description                                    |
| ----------------------- | ---------------------------------------------- |
| `npm run dev`           | Start the Next.js development server           |
| `npm run build`         | Production build                               |
| `npm run start`         | Start the production server                    |
| `npm run lint`          | Run ESLint                                     |
| `npm run format`        | Format all files with Prettier                 |
| `npm run format:check`  | Check formatting without writing               |
| `npm run typecheck`     | TypeScript type check (`tsc --noEmit`)         |
| `npm run test`          | Run unit and integration tests (Vitest)        |
| `npm run test:watch`    | Run tests in watch mode                        |
| `npm run test:coverage` | Run tests; fail if coverage drops              |
| `npm run codegen`       | Regenerate GraphQL TypeScript types            |
| `npm run knip`          | Find unused files, exports and dependencies    |
| `npm run guards`        | Check for weakened tests and lint suppressions |
| `npm run version-check` | Check a version bump against `main`            |
| `npm run smoke`         | Playwright smoke tests against the live site   |

The full CI pipeline runs: **Lint → Knip → Change guards → Version check → Format check → Typecheck → Tests with coverage thresholds → Codegen drift check → Build**. On `main` it then runs **Deploy → Wait for deploy → Lighthouse and smoke tests**. On `staging` it runs **Wait for staging → Smoke test**.

---

## Project Structure

```text
crashmap/
├── app/
│   ├── api/graphql/        # Apollo Server GraphQL endpoint
│   ├── api/health/         # Health check endpoint (GET /api/health)
│   ├── layout.tsx          # Root layout with providers
│   └── page.tsx            # Root page (renders AppShell)
├── components/
│   ├── export/             # CSV export button
│   ├── filters/            # Date, severity, mode, and location filter components
│   ├── info/               # Info and Support side panels
│   ├── layout/             # AppShell — the top-level layout orchestrator
│   ├── map/                # MapContainer, CrashLayer, CrashPanel, MapLoadingOverlay
│   ├── summary/            # SummaryBar (active filter badges)
│   └── ui/                 # shadcn/ui components (project-owned)
├── context/
│   └── FilterContext.tsx   # Global filter state (useReducer)
├── lib/
│   ├── apollo-cache.ts     # Apollo Client cache and type policies
│   ├── crashColors.ts      # Shared severity color constants
│   ├── csv-export.ts       # CSV generation and download utilities
│   ├── filterUrlState.ts   # URL encode/decode for shareable filter links
│   ├── graphql/
│   │   ├── typeDefs.ts     # GraphQL schema (SDL)
│   │   ├── resolvers.ts    # Prisma-backed resolvers
│   │   ├── queries.ts      # Apollo Client query documents
│   │   └── __generated__/  # Codegen output (committed)
│   ├── prisma.ts           # PrismaClient singleton
│   ├── rate-limit.ts       # In-memory sliding-window rate limiter
│   └── sentryConfig.ts     # Shared Sentry settings
├── prisma/
│   └── schema.prisma       # Introspected schema (do not migrate)
├── scripts/                # CI checks and Git hook scripts
├── smoke/                  # Post-deploy Playwright smoke tests
├── AGENTS.md               # Agent context (canonical; CLAUDE.md imports it)
├── ARCHITECTURE.md         # Full architecture reference
├── CLAUDE.md               # `@AGENTS.md` import for Claude Code
├── PLAN.md                 # Phased plan checklist and bugs list
├── data-pipeline.md        # Monthly data import runbook
├── render.yaml             # Render service definitions
└── tutorial.md             # Step-by-step build tutorial (blog post draft)
```

---

## API

The GraphQL API is available at `/api/graphql`. Key queries:

| Query                            | Description                                                         |
| -------------------------------- | ------------------------------------------------------------------- |
| `crashes(filter, limit, offset)` | Paginated crash records (`limit` defaults to 1,000, maximum 40,000) |
| `crash(colliRptNum)`             | One crash by its collision report number                            |
| `crashStats(filter)`             | Totals, fatal count, and breakdowns by mode, severity and county    |
| `filterOptions`                  | States, counties, cities, years, severities, modes and date bounds  |

Crashes with no injury or unknown severity are left out unless the filter sets `includeNoInjury: true` or lists that severity.

The API is rate-limited to **60 requests per minute per IP** and enforces a query depth limit of 5. An operation can select each field under one name only, so aliases can't repeat a field, a document can have at most 1,000 tokens, and each operation at most 1,000 selections with fragments expanded.

---

## Deployment

CrashMap is deployed on [Render](https://render.com/) using `output: 'standalone'` in Next.js.

- **Production** (`main` branch): deploys automatically after CI passes via a Render deploy hook
- **Staging** (`staging` branch): no `staging` branch currently exists. If one is pushed, Render deploys it while the service is on, and CI waits for the commit and smoke-tests it

Build command:

```bash
npm ci && npm run build && cp -r public .next/standalone/public && cp -r .next/static .next/standalone/.next/static
```

Start command:

```bash
node .next/standalone/server.js
```

Set `HOSTNAME=0.0.0.0` in the service's environment. `render.yaml` declares it; add it by hand to a service created in the dashboard.

The health check endpoint (`GET /api/health`) returns `{"status":"ok","commit":"<deployed SHA>"}` (`commit` is `null` outside Render), is never cached, and is used by Render's Health & Alerts monitoring and by CI to tell when a deploy is live.

---

## Security

- **Rate limiting:** 60 req/min per IP (in-memory sliding window)
- **GraphQL limits:** maximum query depth of 5, one name per field in an operation, at most 1,000 tokens per document and 1,000 expanded selections per operation
- **CSP headers:** Scoped to Next.js, Mapbox, Sentry, and self-hosted fonts
- **CORS:** Restricted to `crashmap.io`, `crashmap.onrender.com`, and `localhost:3000`
- **No auth required** for public read-only crash data queries

---

## Contributing

This project is developed in the open. To report issues or suggest features, please open an [issue on GitHub](https://github.com/nickmagruder/crashmap/issues). See [CONTRIBUTING.md](CONTRIBUTING.md) for how changes are made and the coding standards, and [SECURITY.md](SECURITY.md) to report a vulnerability privately.

## License

[MIT](LICENSE) © 2026 Nick Magruder

---

## Changelog

### 2026-03-04 — Filter Sentry Browser Extension Noise

- Added `beforeSend` hook to `instrumentation-client.ts` to drop Sentry events caused by browser extensions: Firefox Reader Mode (`window.__firefox__`) and crypto wallet extensions (`window.ethereum`); checks both `hint.originalException.message` and `event.exception.values[0].value` to catch all event shapes

### 2026-03-04 — Better Stack Metrics Stream

- Connected Better Stack as a Render metrics stream (Render dashboard → Log & Metrics → Configure metrics) for both `crashmap` and `crashmap-staging`; streams infrastructure metrics (CPU, memory, HTTP response times, uptime)

### 2026-02-26 — Raise Display Limit to 40,000

- Raised the crash display cap from 10,000 to 40,000 (resolver hard cap, `CrashLayer` `DISPLAY_LIMIT` constant, and CSV export limit); covers the full ~34,000-row dataset without truncation

### 2026-02-25 — Display Limit & Toast Warning

- Raised the crash display cap from 5,000 to 10,000 (resolver hard cap, `CrashLayer` query variable, and CSV export limit all updated)
- Added a persistent warning toast when `totalCount > 10,000`: "Showing 10,000 of X,XXX crashes — narrow your filters to see all results." (auto-dismisses when filters are narrowed below the limit)
- Repositioned toasts to top-center on desktop; on mobile (≤600px) Sonner's full-width mode is used with `mobileOffset={{ top: 80 }}` to push toasts below the top button row

### 2026-02-25 — Simplify Desktop Panels: Pinned-Only Layout

- Removed the "unpinned" (Sheet overlay) variant from both desktop side panels (`Sidebar`, `InfoSidePanel`); panels are now always flex-column siblings that push the map
- Removed Pin/PinOff buttons and `sidebarPinned`/`infoPanelPinned` state from `AppShell`
- Reduced `map.resize()` timeout from 300ms to 0ms — the delay was only needed for the Sheet slide animation, which no longer exists; eliminates the blank-bar flash after closing a panel

### 2026-02-25 — Map Controls: Popup Centering, Metered Zoom, Tilt & Zoom Buttons

- Popup centering: `flyTo` now uses Mapbox `padding` (mobile: top 200px / bottom 70px, desktop: top 150px) so the popup clears the top UI buttons; padding resets to zero when the popup is dismissed
- Metered zoom: clicking a crash flies to exactly halfway between the current zoom and 15.5 (e.g. at zoom 10 → lands at zoom 12.75) rather than always jumping to 15.5
- Viewport retention: panning or zooming while a popup is open now updates the saved viewport via `handleMoveEnd`, so dismissing the popup returns to wherever the user navigated; `flyingRef` guards programmatic `flyTo` animations from triggering false saves
- Added tilt-toggle button (Box icon) at bottom-left of the map: toggles between flat view (pitch 0°) and 3D view (pitch 45°) via `map.easeTo()`; button fills (`variant="default"`) when tilted
- Added zoom in / zoom out buttons (Plus / Minus icons) at bottom-left above the SummaryBar

### 2026-02-25 — Date Filter: Named Preset Buttons

- Replaced hardcoded year quick-select buttons (2025–2022) with four dynamic presets: **YTD**, **90 Days**, **Last Year**, and **3 Years**
- Presets are stored as a named `DatePreset` type (`'ytd' | '90d' | 'last-year' | '3y'`) in `FilterContext` rather than being resolved immediately to date ranges — active button stays highlighted on page reload
- Preset date ranges are anchored to `dataBounds.maxDate` so they never exceed available data (YTD: Jan 1 → max, 90 Days: max−90d → max, 3 Years: max−36mo → max, Last Year: always previous full calendar year)
- URL encodes preset names (`?date=90d`, `?date=last-year`, `?date=3y`); YTD is the new default and is omitted from the URL; old `?year=N` URLs still decode correctly for backward compatibility
- Popover trigger button now shows the computed date range when a preset is active (e.g. `01/01/2025 – 11/30/2025`)
- `CrashLayer` skips the GraphQL query until `dataBounds` resolves to avoid an unbounded query on initial render with a preset active
- Updated `presetToDateRange()` utility exported from `FilterContext` and shared between `toCrashFilter` (query variables) and `DateFilter` (display label)

### 2026-02-25 — Date Filter Refactor: shadcn Range Calendar

- Replaced custom date picker (text inputs, year-nav arrows, Apply button) with the default shadcn Range Calendar (`mode="range"`, `captionLayout="dropdown"`) — reduced `DateFilter.tsx` from 247 to ~155 lines
- Added month/year dropdown navigation bounded by `dataBounds` (`startMonth`/`endMonth` props)
- Fixed DayPicker v9 single-click bug: v9 sets `from === to` on first click; intercepted in `handleRangeSelect` to treat it as start-only, keeping the popover open for end-date selection
- Added controlled `month`/`setMonth` state + `onMonthChange` handler to prevent dropdown navigation from corrupting the pending range selection
- Changed Clear to keep the popover open (allows immediately starting a new selection)
- `dateFilter.type === 'none'` now skips the GraphQL query entirely (`skip: noDateFilter` in `CrashLayer`), clearing all map dots when no date is active
- Added persistent "No dates selected" warning banner (top-center of map, `TriangleAlert` icon) that appears whenever `dateFilter.type === 'none'`

### 2026-02-25 — Date Filter Overhaul + Data Bounds Validation

- Refactored `DateFilter.tsx` to follow a new project-wide React file structure convention (imports → types → helpers → component → hooks → guard clauses → render); all React files follow this order going forward
- Fixed calendar jumping to today's month after first date click by adding controlled `month`/`onMonthChange` state
- Added prev/next year arrow buttons (`«`/`»`) inside the popover, sitting above the calendar's own month arrows; both share the same controlled month state
- Added Start/End text inputs (MM/DD/YYYY format) inside the popover above the calendar; bidirectional sync: calendar clicks fill the inputs, valid typed dates update the calendar highlight and navigate to that month
- Changed commit behavior: dates are no longer applied on calendar click; they commit only on "Apply" button click or when clicking outside the popover; an "Apply" button appears when a complete pending range exists; "Clear" appears when a committed range exists; both share the same footer row
- Added `dataBounds: { minDate: string; maxDate: string } | null` to `FilterState` in `FilterContext`; populated on app load via `GET_FILTER_OPTIONS` query dispatching `SET_DATE_BOUNDS`
- Added `minDate` and `maxDate` fields to the `FilterOptions` GraphQL type and resolvers (each runs `SELECT MIN/MAX("CrashDate") FROM crashdata`); updated `GET_FILTER_OPTIONS` client query and generated types
- Installed shadcn Sonner (`npx shadcn@latest add sonner`); added `<Toaster />` to `app/layout.tsx`
- Added validation in `DateFilter` that fires a toast error (via Sonner) when: start > end, start < `dataBounds.minDate`, end > `dataBounds.maxDate`, or text input is 10 chars but not a valid MM/DD/YYYY date; validation blocks commit on Apply but allows close on outside-click (discards pending range)
- Added shadcn `Input` component (`npx shadcn@latest add input`)

### 2026-02-24 — Drop CrashStatePlaneX / CrashStatePlaneY from Prisma Schema

- Removed `crashStatePlaneX` and `crashStatePlaneY` fields from `prisma/schema.prisma` to match the DB columns already dropped from the Render PostgreSQL database; all spatial work uses `Latitude`, `Longitude`, and the PostGIS `geom` generated column exclusively
- Regenerated Prisma client (`npx prisma generate`); no migration needed since the DB columns were already dropped manually

### 2026-02-23 — Accessible Color Scale

- Added colorblind-safe color palette toggle using the Paul Tol Muted scheme: teal / tan / rose / indigo replaces the standard red / orange / yellow / green
- Eye icon button in the top-right controls bar enables/disables accessible colors; button fills when active to show state at a glance
- "Accessible colors" Switch toggle also added to Map Controls in the filter panel
- Severity legend dots in the filter panel and Map Key in the info panel update in sync with the map layers
- Extracted shared `lib/crashColors.ts` constants used by all three locations; fixes pre-existing color inconsistency between `CrashLayer.tsx` and `SeverityFilter.tsx`

### 2026-02-23 — Support Panel

- Added Heart (❤) button to the top-left map controls, to the right of the existing Info button
- Clicking it opens the left panel in a new "Support this App" view with hosting-costs blurb, PayPal/CashApp/Venmo donate links, and a contact link
- "← Back to Info" and "❤️ Support this App" nav links let users switch views in-place without reopening the panel
- Added shared `PanelCredit` component (author name + tagline) rendered at the top of both panel views
- Added GitHub repo link to The Data section of the info panel
- Fixed top map button dark-mode styling: solid `dark:bg-zinc-900 dark:border-zinc-700` instead of default semi-transparent border

### 2026-02-23 — Health Check Endpoint

- Added `GET /api/health` route returning `200 {"status":"ok"}`; `force-dynamic` prevents static caching
- Added `healthCheckPath: /api/health` to both `crashmap` and `crashmap-staging` services in `render.yaml`
- Set **Health Check Path** to `/api/health` in Render dashboard (both services) → Health & Alerts

### 2026-02-23 — Satellite Map, Apple Maps Link, Popup Refactor

- Added "Satellite view" Switch toggle to the Map Controls section in the filter panel; when on, the map uses `mapbox://styles/mapbox/satellite-streets-v12` regardless of dark/light theme
- Dot opacity raised by 0.1 across all severity layers when satellite view is active (e.g. Death: 0.85 → 0.95) to maintain visual contrast against aerial imagery (raised to 0.15 later that day: Death 0.85 → 1.0)
- Added "Open in Apple Maps" link to the crash detail popup above the existing Google Street View link; uses `https://maps.apple.com/?ll={lat},{lng}&z=20` (opens native Maps app on iOS/macOS)
- Extracted crash popup into its own `components/map/CrashPopup.tsx` component; exports `SelectedCrash` type; owns `copied` state internally; `MapContainer` now renders `<CrashPopup crash={selectedCrash} onClose={closePopup} />`

### 2026-02-23 — CI/CD Pipeline and Staging Environment

- Added `crashmap-staging` Render web service tracking the `staging` branch; auto-deploys on every push to `staging`
- Production service (`crashmap`) set to `autoDeploy: false`; deploys are now triggered exclusively via a Render deploy hook called from GitHub Actions after CI passes on `main`
- Added codegen drift check to CI: runs `npm run codegen` and fails if `lib/graphql/__generated__/types.ts` differs from the committed file, catching schema-type divergence before it reaches production
- Added `deploy` job to CI workflow that runs after `check` passes on `main` pushes; POSTs to `RENDER_DEPLOY_HOOK_PRODUCTION` GitHub secret to trigger the Render deploy
- Full pipeline: Lint → Format → Typecheck → Test → Codegen check → Build → Deploy (main only)
- Updated `codegen` script in `package.json` to pipe prettier through the output (`graphql-codegen ... && prettier --write lib/graphql/__generated__/types.ts`); fixes a prettier/codegen conflict where codegen adds semicolons but the project's `.prettierrc` (`semi: false`) strips them, causing an unresolvable drift loop on every commit

### 2026-02-23 — Update Search as Map Moves, Decoupled Location Filters

- Added "Update search as map moves" toggle in the Map Controls section of the filter panel; when on, the crash query uses the current viewport bounding box instead of state/county/city text filters
- Map pans and zooms trigger a new query on `moveend`; previous dots stay visible during loading (Apollo `previousData`) so there is no flash-to-empty on each movement
- Viewport bbox computed by unprojecting canvas corner pixels via `map.unproject()` rather than `map.getBounds()`, which ignores camera padding from prior `fitBounds` calls; bbox includes a 5% buffer beyond the canvas edges
- Auto-zoom on geographic filter change is suppressed while "update with movement" is active (map position is user-driven)
- Removed the State selector from the Location filter (all data is from Washington)
- Decoupled County and City: either can be selected independently without resetting the other; both dropdowns load all Washington options regardless of the other's value
- `?movement=1` URL param added to `filterUrlState` encode/decode for shareable movement-mode links
- Active filter badge shows "📍 Viewport" when movement mode is on

### 2026-02-23 — Popup Viewport Centering

- Clicking a crash now animates the map to zoom in (zoom 15.5) and tilt (pitch 45°) on the crash location via `map.flyTo()`
- The viewport before clicking is saved (center, zoom, bearing, pitch) and restored with a matching `flyTo()` when the popup is dismissed (via close button or clicking empty space)
- Clicking from one crash to another while a popup is open flies to the new crash but keeps the original viewport for the eventual restore
- Implemented with `useImperativeHandle` so the existing external `mapRef` used by `AppShell` for `map.resize()` continues to work unchanged; a `savedViewportRef` (not state) stores the captured viewport without triggering re-renders

### 2026-02-23 — Monitoring (Sentry + Lighthouse CI)

- Installed `@sentry/nextjs` and ran Sentry wizard; configured `instrumentation-client.ts` (client, Session Replay), `sentry.server.config.ts`, `sentry.edge.config.ts`, `instrumentation.ts` (`onRequestError`), and `app/global-error.tsx`
- Added `consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] })` and `enableLogs: true` to all three Sentry init files — forwards `console.log/warn/error` calls to Sentry Logs
- DSN stored in `NEXT_PUBLIC_SENTRY_DSN` env var; declared in `render.yaml` for both services and set in Render dashboard; `SENTRY_AUTH_TOKEN` added as GitHub Actions secret and exposed in the CI build step env for source-map uploads
- Added `tunnelRoute: "/monitoring"` to `withSentryConfig` to bypass ad blockers; updated `connect-src` CSP to include `*.ingest.sentry.io` and `*.ingest.us.sentry.io` as fallback
- Updated `app/error.tsx` to call `Sentry.captureException` instead of `console.error`
- Added Lighthouse CI: `.lighthouserc.json` targeting `https://crashmap.io`; `lighthouse` job in `ci.yml` runs after `deploy` on `main`, uploads report to temporary public storage (report-only, never fails CI)
- Fixed `FilterUrlSync` sub-route redirect bug: `router.replace` now uses `usePathname()` to preserve the current path instead of always replacing to `/`

### 2026-02-20 — Summary Bar Redesign and Emoji Mode Badges

- `SummaryBar` mobile layout changed to a fixed full-width strip flush against the viewport bottom (`fixed bottom-0 left-0 right-0`), minimal height, no rounded corners; desktop changed to a `rounded-md` bar close to the bottom edge (`bottom-3`) with tighter padding
- Crash count removed from `SummaryBar`; moved to the top of `FilterContent` in `Sidebar` and to the header of `FilterOverlay`
- Export button hidden on mobile in `SummaryBar` (desktop-only via `hidden md:flex`)
- `getActiveFilterLabels` updated: mode now shows emoji(s) (🚲, 🚶🏽‍♀️, or both) instead of text; year shortened to `'25` format; state label removed (only Washington data); county omitted when a city is also selected

### 2026-02-20 — About Panel, Pinnable Panels, and Emoji Favicon

- Added `components/info/InfoPanelContent.tsx` — content for the About panel: a dedication, data description (with link to the WSDOT Crash Data Portal), a map key showing severity color legend, a data disclaimer, and a "Get Involved" list of bicycle/pedestrian safety and advocacy resources
- Added `components/info/InfoOverlay.tsx` — mobile full-screen About overlay (mirrors `FilterOverlay`, hidden on desktop via `md:hidden`)
- Added `components/info/InfoSidePanel.tsx` — desktop About panel with two rendering modes: Sheet (slides from left, with Pin button) and pinned div (flex column, with PinOff + Close buttons)
- Modified `components/sidebar/Sidebar.tsx` — added pinnable mode: Sheet renders with a Pin button; pinned renders as a flex column with PinOff + Close header; `showCloseButton={false}` so the custom header owns both actions consistently
- Refactored `components/layout/AppShell.tsx` — outer flex container so pinned panels push the map rather than overlaying it; `sidebarOpen`/`sidebarPinned`/`infoPanelOpen`/`infoPanelPinned` state; both panels default to open + pinned on desktop; `map.resize()` fires on all panel state changes; Info button added to top-left
- Changed favicon to 💥 emoji via inline SVG data URI in `app/layout.tsx` metadata

### 2026-02-20 — CSV Data Export

- Added `lib/csv-export.ts` — `generateCsv()` converts crash records to a UTF-8 CSV string with BOM (for Excel compatibility) and `downloadCsv()` triggers a browser file download; no external dependencies
- Added `GET_CRASHES_EXPORT` GraphQL query to `lib/graphql/queries.ts` — fetches all fields needed for export (colliRptNum, crashDate, time, injuryType, mode, state, county, city, jurisdiction, region, ageGroup, involvedPersons, latitude, longitude)
- Added `components/export/ExportButton.tsx` — self-contained client component using `useLazyQuery`; fires on click with the current filter state (up to 5000 records); two variants: `icon` (ghost icon button for the SummaryBar pill) and `full` (full-width outline button for Sidebar/FilterOverlay); filename includes active geo and date filters (e.g. `crashmap-washington-king-2025-2026-02-20.csv`)
- `SummaryBar` now accepts an optional `actions` slot (rendered with a separator after the filter badges); `AppShell` passes `<ExportButton variant="icon" />` there
- `Sidebar` and `FilterOverlay` each include `<ExportButton variant="full" />` at the bottom of their filter lists

### 2026-02-20 — Jurisdiction in Crash Popup

- Added `jurisdiction` field to the `GET_CRASHES` GraphQL query, `CrashLayer` GeoJSON properties, and `MapContainer` `SelectedCrash` type
- Popup now displays jurisdiction beneath the city/county line when present

### 2026-02-20 — Crash Layer Z-Ordering and Zoom Scaling

- Split `CrashLayer` from a single `crashes-circles` layer into four separate Mapbox layers (`crashes-none`, `crashes-minor`, `crashes-major`, `crashes-death`) — layers render in order, so Death dots now always appear on top of Major Injury, which appear on top of Minor Injury, etc.
- Each layer uses a Mapbox `filter` expression and static paint properties instead of nested `match` expressions
- Exaggerated zoom-based dot sizing: smaller at state-scale (zoom 5: 1–2.5px) and larger at street-scale (zoom 15: 9–18px); mid-zoom (zoom 10) reference sizes unchanged
- Updated `interactiveLayerIds` in `MapContainer` and cursor hover effects in `CrashLayer` to reference all four layer IDs

### 2026-02-20 — Google Street View Link

- Added "Open Street View" link to the crash detail popup in `MapContainer.tsx` — appears at the bottom of the popup below a divider line and opens Google Street View centered on the crash coordinates in a new tab using the `map_action=pano&viewpoint={lat},{lng}` URL scheme
- Added copy-to-clipboard button next to the collision report number — Lucide `Copy` icon switches to `Check` for 2 seconds after clicking; uses `navigator.clipboard.writeText()`

### 2026-02-20 — Shareable Filter URLs

- Added `lib/filterUrlState.ts` — pure `encodeFilterParams` / `decodeFilterParams` utilities that convert `FilterState` to/from `URLSearchParams`; default values are omitted so a clean URL (`/`) means the default view (Washington, 2025, all modes); `?state=none` encodes null/all-states; `None` in the severity CSV encodes `includeNoInjury`
- Added `components/FilterUrlSync.tsx` — invisible client component that syncs URL ↔ `FilterContext` via two effects: mount reads URL → `INIT_FROM_URL` dispatch; subsequent filter changes → `router.replace` (no history pollution); `skipFirstSyncRef` prevents the initial render from overwriting an incoming shared URL with defaults
- Added `INIT_FROM_URL` action and `UrlFilterState` exported type to `context/FilterContext.tsx` — atomic state write that bypasses cascading reset logic
- Wired `<FilterUrlSync />` in `app/layout.tsx` inside `<Suspense fallback={null}>` within `FilterProvider` (required by `useSearchParams` in the App Router)

### 2026-02-19 — Error Boundaries

- Added `components/ErrorBoundary.tsx` — reusable React class component with a `fallback` prop; logs caught errors to console via `componentDidCatch`
- Added `app/error.tsx` — Next.js route-level error page with a "Try again" reset button
- Applied boundaries in `AppShell`: `MapContainer` gets a "Map failed to load / Refresh" full-screen fallback; `Sidebar` + `FilterOverlay` silently suppress (`fallback={null}`) so the map stays usable if filters crash

### 2026-02-19 — Skeleton Screens

- Added `components/ui/skeleton.tsx` via `npx shadcn@latest add skeleton` — animated pulse rectangle used as a placeholder wherever data is still loading
- `GeographicFilter` now shows three skeleton rectangles (matching the height of the Select dropdowns) while the initial `filterOptions` query is in flight — replaces the previous behavior of rendering disabled, empty dropdowns
- `SummaryBar` now shows an inline skeleton pill in place of the `—` dash while `crashCount` is null (the initial query hasn't resolved yet); once data arrives it switches to the real count with the existing pulse/spinner for subsequent refetches

### 2026-02-19 — Loading States

- `GeographicFilter` now captures `loading` from the counties and cities queries; a `Loader2` spinner appears next to the "Location" label while either cascading query is in flight
- `SummaryBar` now shows a spinning `Loader2` icon alongside the existing `animate-pulse` on the crash count text while any query is in flight
- `AppShell` filter button icon swaps from `SlidersHorizontal` to a spinning `Loader2` on both mobile and desktop while the crash query is in flight — directly signals that a filter change is being processed

### 2026-02-19 — CSP Headers and CORS

- Added `Content-Security-Policy` header via `headers()` in `next.config.ts` — directives cover Next.js hydration (`unsafe-inline`; `unsafe-eval` in dev only for HMR), Mapbox tiles/telemetry (`*.mapbox.com`, `events.mapbox.com`), Mapbox blob: workers (`worker-src blob:`), and self-hosted Geist fonts (`font-src 'self'`)
- Added `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` (camera, microphone, geolocation all denied) to all routes
- Added `OPTIONS` preflight handler and CORS headers to `app/api/graphql/route.ts` — cross-origin access restricted to `crashmap.io`, `crashmap.onrender.com`, and `localhost:3000`; `withCors()` helper clones the Apollo handler response to attach headers cleanly without losing body/status

### 2026-02-19 — Rate Limiting

- Added `lib/rate-limit.ts` — zero-dependency in-memory sliding window rate limiter; 60 requests per minute per IP; `getClientIp()` reads the `x-forwarded-for` header (set by Render's proxy) to identify real client IPs; a `setInterval` sweep runs every 5 minutes to evict IPs with no recent activity
- `GET` and `POST` handlers in `app/api/graphql/route.ts` now check the rate limit before delegating to Apollo Server; rate-limited requests receive a `429` response with a GraphQL-shaped `errors` body and a `Retry-After` header

### 2026-02-19 — Default Filter State (Washington, 2025, All Modes)

- `initialState` in `FilterContext` now defaults to `state: 'Washington'`, `dateFilter: { type: 'year', year: 2025 }`, and `mode: null` (All modes) — the map loads focused on Washington 2025 data
- `getActiveFilterLabels` now always emits a mode badge (`'All modes'` when null, `'Bicyclists'`/`'Pedestrians'` otherwise) so the SummaryBar always reflects the active mode selection; the existing `RESET` action returns to these same defaults

### 2026-02-19 — Auto-Zoom on Geographic Filter Change

- When a State, County, or City filter is selected, the map now automatically animates to fit the bounds of matching crashes (`map.fitBounds()` with 80px padding, 800ms animation, max zoom 14)
- Single-crash results use `map.flyTo()` at zoom 13 instead
- Non-geographic filter changes (severity, mode, date) do not trigger auto-zoom — the user's manually panned viewport is preserved
- Implemented via a two-ref pattern in `CrashLayer.tsx`: `prevGeoRef` tracks prior geo filter values; `zoomPendingRef` flags a pending zoom; separate effects decouple filter-change detection from data-arrival execution

### 2026-02-19 — Filter Loading State

- Added `isLoading: boolean` and `SET_LOADING` action to `FilterContext` (alongside the existing `totalCount` query-state field)
- Added `notifyOnNetworkStatusChange: true` to the `GET_CRASHES` `useQuery` call in `CrashLayer`; dispatches `SET_LOADING` on each `loading` change so the SummaryBar reflects in-flight refetches
- `SET_TOTAL_COUNT` now only dispatches when `loading` is false, keeping the previous count visible during a filter-change refetch instead of flashing `—`
- `SummaryBar` accepts an `isLoading` prop; applies `animate-pulse` to the crash-count text while a refetch is in flight

### 2026-02-19 — Dark Reader Hydration Mismatch Fix

- Added `suppressHydrationWarning` to `<Sun>` and `<Moon>` in `ThemeToggle` and to both `<SlidersHorizontal>` instances in `AppShell` — the Dark Reader browser extension injects `data-darkreader-inline-stroke` attributes into SVG elements after SSR but before React hydration, causing a harmless but noisy mismatch warning; Lucide icons forward all props to the underlying `<svg>`, so the suppression lands on the correct element

### 2026-02-19 — Geographic Cascading Dropdowns (State → County → City)

- Added `GET_FILTER_OPTIONS`, `GET_COUNTIES`, and `GET_CITIES` query documents to `lib/graphql/queries.ts`, each with exported TypeScript result types
- Created `components/filters/GeographicFilter.tsx` — three cascading shadcn `Select` dropdowns (State → County → City); states and years are loaded on component mount via `GET_FILTER_OPTIONS`; counties load lazily when a state is selected; cities load lazily when a county is selected (both using Apollo `skip` option); selecting a parent level resets children via existing `FilterContext` reducer cascade logic
- Added `<GeographicFilter />` to both `Sidebar` (desktop) and `FilterOverlay` (mobile)

### 2026-02-19 — Date Filter (Year Quick-Select + Custom Range Picker)

- Created `components/filters/DateFilter.tsx` — four year quick-select buttons (most recent 4 years, derived from `new Date().getFullYear()` at runtime); clicking the active year deselects it (`CLEAR_DATE`); clicking a new year dispatches `SET_DATE_YEAR`
- Added a "Custom range…" Popover + Calendar button below the year buttons; uses `react-day-picker` `mode="range"` to capture a start and end date with two clicks; dispatches `SET_DATE_RANGE` only when both ends are selected, then auto-closes
- `pendingRange` local state tracks in-progress calendar clicks without prematurely writing to context; reset if the popover is closed before a full range is chosen
- "Clear dates" footer appears inside the popover when a range is committed; dispatches `CLEAR_DATE`
- Year buttons and the custom range share the same `dateFilter` slot in `FilterContext` — selecting one implicitly clears the other
- Added `DateFilter` to `Sidebar` and `FilterOverlay` between Mode and Severity sections

### 2026-02-19 — Severity Multi-Select Filter

- Created `components/filters/SeverityFilter.tsx` — three checkboxes for Death, Major Injury, Minor Injury (all checked by default) plus a separate opt-in "No Injury / Unknown" checkbox below a divider; each row includes a colored dot matching the corresponding Mapbox circle color
- `toggleBucket()` builds a new `SeverityBucket[]` array and dispatches `SET_SEVERITY`; the None opt-in dispatches `TOGGLE_NO_INJURY` (handled separately in the reducer)
- Added `SeverityFilter` to `Sidebar` and `FilterOverlay`; `toCrashFilter()` merges both `severity` and `includeNoInjury` into `effectiveSeverity` before passing to the GraphQL query

### 2026-02-19 — Mode Toggle Filter

- Created `components/filters/ModeToggle.tsx` — shared `ToggleGroup` component with three items: **All** / **Bicyclist** / **Pedestrian**; maps `null` (all modes) ↔ the `"all"` string for Radix ToggleGroup's value prop; ignores empty-string deselection events so exactly one item is always active
- Added `ModeToggle` to `Sidebar` (desktop) and `FilterOverlay` (mobile), replacing the placeholder text in both; filter state is shared via `useFilterContext()` so both surfaces stay in sync
- Dispatches `SET_MODE` to `FilterContext`; `toCrashFilter()` already maps `mode` to the GraphQL `CrashFilter` input, so the map updates automatically on selection change

### 2026-02-19 — Filter State Context

- Created `context/FilterContext.tsx` — React `useReducer`-based filter state for all filter dimensions: mode (`Bicyclist`/`Pedestrian`/`null`), severity buckets (`Death`, `Major Injury`, `Minor Injury`), no-injury opt-in, date (year shortcut or custom range), and geographic cascading dropdowns (state → county → city)
- Cascading resets baked into the reducer: selecting a new state clears county and city; selecting a new county clears city
- `FilterProvider` wraps children in `app/layout.tsx`; `useFilterContext()` hook provides typed access to state and dispatch throughout the component tree
- `toCrashFilter()` helper converts `FilterState` → `CrashFilter` GraphQL input object; `getActiveFilterLabels()` derives human-readable badge strings for non-default active filters
- `CrashLayer` now reads filter state from context and passes it to the `GET_CRASHES` query; dispatches `SET_TOTAL_COUNT` after each query so `AppShell` can pass the live crash count to `SummaryBar`

### 2026-02-19 — Crash Detail Popup — Dark Mode

- Popup container dark mode override added to `globals.css` (`.dark .mapboxgl-popup-content`) — required `!important` to win the cascade against mapbox-gl's own stylesheet loaded via `layout.tsx`; popup arrow tip (`anchor-bottom`) and close button also themed
- Popup content muted text switched from Tailwind `text-muted-foreground` class to inline `style={{ color: 'var(--muted-foreground)' }}` — Tailwind v4 `@theme inline` may compile color utility classes as static values rather than live CSS variable references; direct inline CSS `var()` references update reliably when the `.dark` class toggles on `<html>`

### 2026-02-19 — Crash Detail Popup

- Clicking a crash circle opens a Mapbox `Popup` with date, time, injury type (raw `MostSevereInjuryType` value), mode, city/county, involved persons, and collision report number
- Report number links to the WSP crash report portal (`wrecr.wsp.wa.gov/wrecr/order`); opens in a new tab
- Added `injuryType` field to GraphQL schema (`typeDefs.ts`, `resolvers.ts`, generated types) returning the raw `MostSevereInjuryType` value; severity bucket is still used for the color dot
- Added `interactiveLayerIds` to `Map` component to enable feature-level click events; clicking empty space closes the popup
- Used `useMap` hook in `CrashLayer` to attach `mouseenter`/`mouseleave` cursor-pointer events on the circle layer
- Added `time`, `involvedPersons`, `city`, `county`, `injuryType` to `GET_CRASHES` query and GeoJSON feature properties

### 2026-02-19 — Style crash circles by severity and zoom

- Replace fixed circle styling with severity-aware appearance and zoom-scaled sizes.
- Circle color and opacity now use 'match' on the feature's severity (Death, Major Injury, Minor Injury, None) to provide a clear visual hierarchy
- Circle-radius interpolates with zoom and severity to keep markers legible at different scales.
- A fallback value is present for unknown severities and stroke width is set to 0.

### 2026-02-19 — Line Ending Normalization

- Added `.gitattributes` enforcing LF line endings on all platforms, fixing Prettier `format:check` failures on Windows caused by `git core.autocrlf=true` converting LF → CRLF on checkout

### 2026-02-19 — GeoJSON Data Layer

- Created `lib/graphql/queries.ts` with `GET_CRASHES` Apollo query document
- Created `components/map/CrashLayer.tsx` — fetches up to 5000 crashes via `useQuery`, converts to GeoJSON FeatureCollection, renders Mapbox `Source` + circle `Layer`
- Updated `MapContainer.tsx` to render `<CrashLayer />` inside `<Map>`
- Fixed Apollo Client v4 import paths: `useQuery` → `@apollo/client/react`; `HttpLink` → `@apollo/client/link/http`
- Fixed `PrismaPg` constructor: pass `{ connectionString }` PoolConfig instead of raw string
- Added `?sslmode=require` to `DATABASE_URL` for SSL-required Render external connections

### 2026-02-19 — Light/Dark Mode

- Installed `next-themes` for system-preference detection and localStorage persistence
- Created `components/theme-provider.tsx` — thin `NextThemesProvider` wrapper (`attribute="class"`, `defaultTheme="system"`, `enableSystem`)
- Created `components/ui/theme-toggle.tsx` — Sun/Moon icon button using `useTheme()`; CSS-driven icon swap avoids hydration flash
- Updated `app/layout.tsx` — added `ThemeProvider` wrapper and `suppressHydrationWarning` on `<html>`
- Updated `components/map/MapContainer.tsx` — swaps Mapbox basemap between `light-v11` and `dark-v11` based on `resolvedTheme`
- Updated `components/layout/AppShell.tsx` — consolidated top-right controls into a single flex container with ThemeToggle alongside filter button

### 2026-02-18 — Mobile Default Zoom

- Set `MapContainer` default view to Seattle (longitude -122.3321, latitude 47.6062, zoom 11) on mobile (<768px); Washington state view unchanged on desktop

### 2026-02-18 — Wire map.resize() to Sidebar and Overlay Transitions

- Converted `MapContainer` to a `forwardRef` component so the Mapbox `MapRef` can be held in `AppShell`
- Added `mapRef = useRef<MapRef>(null)` in `AppShell`; `useEffect` watching `[sidebarOpen, overlayOpen]` calls `mapRef.current?.resize()` after a 300ms delay to let the Sheet slide animation complete before Mapbox recomputes canvas bounds
- `MapRef` imported from `react-map-gl/mapbox` (root `react-map-gl` is not resolvable as a module in this project setup)

### 2026-02-18 — SummaryBar Component

- Created `components/summary/SummaryBar.tsx` — floating pill centered at viewport bottom showing crash count (`"—"` placeholder) and active filter badges; `bg-background/90 backdrop-blur-sm` overlay style; `role="status" aria-live="polite"` for screen readers
- Updated `AppShell.tsx` to render `<SummaryBar />` (no props wired yet — count and filters connected when filter panel is built)

### 2026-02-18 — Mobile Filter Overlay Scaffold

- Created `components/overlay/FilterOverlay.tsx` — full-screen fixed overlay (`md:hidden`), with header, close button, and scrollable content area; renders `null` when closed
- Updated `AppShell.tsx` — added `overlayOpen` state and a mobile-only floating toggle button (`md:hidden`) at the same position as the desktop button; both swap cleanly at the `md` breakpoint

### 2026-02-18 — Desktop Sidebar Scaffold

- Created `components/sidebar/Sidebar.tsx` — Sheet-based right panel (320px), desktop-only overlay with "Filters" header and placeholder content
- Created `components/layout/AppShell.tsx` — `'use client'` wrapper managing sidebar open/close state; renders `MapContainer`, a floating `SlidersHorizontal` toggle button (hidden on mobile via `hidden md:block`), and `Sidebar`
- Updated `app/page.tsx` to render `AppShell` instead of `MapContainer` directly; page stays a Server Component

### 2026-02-18 — Map Page Built

- Created `components/map/MapContainer.tsx` — `'use client'` component with `react-map-gl/mapbox`, centered on Washington state, `light-v11` basemap
- Replaced `app/page.tsx` boilerplate with a full-viewport layout (`100dvh`, `position: relative` for future overlays)
- Added `devIndicators: false` to `next.config.ts` to suppress the Next.js dev-mode badge overlapping the map

### 2026-02-18 — Mapbox Token Configured

- Added `NEXT_PUBLIC_MAPBOX_TOKEN` to `.env.local` for local development (gitignored)
- Set `NEXT_PUBLIC_MAPBOX_TOKEN` in Render dashboard for production (already declared in `render.yaml` with `sync: false`)
- Applied URL restrictions to the Mapbox public token (localhost, Render URL, crashmap.io)

### 2026-02-18 — Map Dependencies Installed

- Installed `react-map-gl@8.1.0`, `mapbox-gl@3.18.1`, `@types/mapbox-gl@3.4.1`
- Added `transpilePackages: ['react-map-gl', 'mapbox-gl']` to `next.config.ts` for ESM/App Router compatibility
- Added `import 'mapbox-gl/dist/mapbox-gl.css'` to `app/layout.tsx` (required for popups, markers, and controls to render correctly)

### 2026-02-18 — shadcn/ui Components

- Added 10 shadcn/ui components to `components/ui/`: `button`, `select`, `checkbox`, `toggle-group`, `toggle`, `sheet`, `dialog`, `badge`, `popover`, `calendar`
- New runtime dependencies: `date-fns`, `react-day-picker` (required by `calendar`)
- CLI command changed from `npx shadcn-ui@latest` to `npx shadcn@latest` (package was renamed)

### 2026-02-18 — Render Smoke-Test Deploy Confirmed

- Created Render web service linked to GitHub `main` branch; auto-deploy set to **After CI Checks Pass**
- `/api/graphql` GraphQL endpoint verified live on Render; full stack confirmed working in production

### 2026-02-17 — Apollo Client Setup (Phase 3 Start)

- Installed `@apollo/client` and `@apollo/client-integration-nextjs` (the current successor to the deprecated `@apollo/experimental-nextjs-app-support`)
- Created `lib/apollo-client.ts` — RSC client via `registerApolloClient` (use `getClient()` in Server Components)
- Created `app/apollo-provider.tsx` — `"use client"` wrapper with `ApolloNextAppProvider` for Client Components
- Updated `app/layout.tsx` to wrap children in `<ApolloProvider>`
- Configured `InMemoryCache` type policies: `Crash` → `keyFields: ["colliRptNum"]`; all aggregate/wrapper types → `keyFields: false`

### 2026-02-17 — Initial Config & Database Setup

- Scaffolded Next.js project with TypeScript, Tailwind CSS, and App Router
- Initialized shadcn/ui (`components.json`, `lib/utils.ts`)
- Added `ARCHITECTURE.md` with full stack architecture, data model, GraphQL schema, Prisma model, indexes, action plan, and stretch goals
- Added `CLAUDE.md` with project context for Claude Code sessions
- Enabled PostGIS extension on Render PostgreSQL database
- Added `CrashDate` DATE column to `crashdata` table (derived from ISO 8601 `FullDate` text column) with index (`idx_crashdata_date`)
- Installed Prisma CLI and `@prisma/client`
- Updated `.gitignore` with env file handling (`!.env.example`) and `prisma/migrations/`
- Updated `ARCHITECTURE.md` and `CLAUDE.md` to reflect new `CrashDate` column across schema, Prisma model, GraphQL types, materialized views, and checklists
- Added `tutorial.md` for step-by-step blog post draft

### 2026-02-17 — CI Pipeline

- Created `.github/workflows/ci.yml` with lint, format check, typecheck, and build steps
- Added `typecheck` script (`tsc --noEmit`) to `package.json`
- Added `.next/cache` caching to CI workflow to eliminate Next.js build cache warning and speed up repeat builds
- Added Vitest test step to CI workflow (runs all unit and integration tests before build)
- Configured `main` branch protection: require CI to pass before merging

### 2026-02-17 — Linting & Formatting

- Installed Prettier, `eslint-config-prettier`, Husky, and lint-staged
- Added `.prettierrc` (no semis, single quotes, 100 char width) and `.prettierignore`
- Updated `eslint.config.mjs` to include `eslint-config-prettier` and ignore `lib/generated/**`
- Initialized Husky with pre-commit hook running `lint-staged` on staged files
- Added `format` and `format:check` scripts to `package.json`
- Formatted all existing files with Prettier; ESLint and Prettier both pass clean

### 2026-02-17 — Materialized Views

- Created `filter_metadata` materialized view (distinct state/county/city combinations) with `idx_filter_metadata_geo` index for cascading dropdown queries
- Created `available_years` materialized view (distinct years from `CrashDate`)
- Fixed import artifact: 51 King County, WA rows with `CityName = "'"` set to NULL; refreshed `filter_metadata`

### 2026-02-17 — Data Validation

- Confirmed 1,315 rows with no null coordinates, no null `CrashDate`, all coordinates within US bounds
- Normalized `Mode` value "Bicycle" → "Bicyclist" (543 rows updated)
- Discovered `MostSevereInjuryType` has 8 raw values; defined 4 display buckets (Death, Major Injury, Minor Injury, None) with resolver-level mapping
- Updated `ARCHITECTURE.md` and `CLAUDE.md` to reflect real severity values and bucket mapping ("Serious Injury" renamed to "Major Injury")

### 2026-02-17 — PostGIS Geometry Column and Indexes

- Added generated `geom geometry(Point, 4326)` column to `crashdata` (computed from `Latitude`/`Longitude`, STORED)
- Created GIST spatial index (`idx_crashdata_geom`) for bounding-box and radius queries
- Created B-tree indexes on `MostSevereInjuryType`, `Mode`, `StateOrProvinceName`, `CountyName`, `CityName`
- Ran `prisma db pull` to pick up new column and indexes; `geom` represented as `Unsupported("geometry")` with GIST index captured as `type: Gist`
- Ran `prisma generate` to regenerate typed client

### 2026-02-17 — GraphQL Resolvers

- Implemented full Prisma resolvers in `lib/graphql/resolvers.ts`: `crashes`, `crash`, `crashStats`, `filterOptions` queries
- Added severity bucket mapping (`Death`/`Major Injury`/`Minor Injury`/`None`) with `rawToBucket` and `bucketsToRawValues` helpers
- Added `buildWhere` helper translating `CrashFilter` input to Prisma where clauses (mode, geography, date range, year shortcut, bbox, severity, `includeNoInjury`)
- `FilterOptions` field resolvers query `filter_metadata` and `available_years` materialized views via `$queryRaw`
- Created `lib/prisma.ts` singleton with `@prisma/adapter-pg` (required by Prisma 7's new `prisma-client` generator)
- Added `"postinstall": "prisma generate"` to `package.json` so CI generates the client after `npm ci`
- Installed `@prisma/adapter-pg`

### 2026-02-17 — Query Depth Limiting

- Added inline `depthLimitRule` validation rule to Apollo Server in `app/api/graphql/route.ts` (max depth: 5)
- No external dependency — rule walks the AST using graphql-js built-in types (`ValidationRule`, `ValidationContext`, `ASTNode`)

### 2026-02-17 — Pagination

- `crashes` query already had `limit`/`offset` args and `CrashResult.totalCount` from initial schema design; confirmed offset-based pagination is fully functional
- Added server-side `limit` cap of 5000 in resolver to prevent unbounded queries (`Math.min(limit ?? 1000, 5000)`)

### 2026-02-17 — GraphQL Codegen

- Installed `@graphql-codegen/cli`, `@graphql-codegen/typescript`, `@graphql-codegen/typescript-resolvers`
- Created `codegen.ts` — points `CodeFileLoader` at `lib/graphql/typeDefs.ts`; maps `Crash` parent to `CrashData` (Prisma model), `FilterOptions` parent to `{}`
- Added `"codegen": "graphql-codegen --config codegen.ts"` script to `package.json`
- Generated `lib/graphql/__generated__/types.ts` with full resolver and input types
- Updated `lib/graphql/resolvers.ts` to use generated `Resolvers` type — removed manual `CrashFilterInput` and `CrashParent` interfaces; all argument and parent types now enforced by codegen

### 2026-02-17 — GraphQL Schema

- Defined full GraphQL schema in `lib/graphql/typeDefs.ts`: `Crash`, `CrashResult`, `CrashStats`, `FilterOptions` types; `CrashFilter` and `BBoxInput` inputs; `crashes`, `crash`, `crashStats`, `filterOptions` queries
- Added stub resolvers in `lib/graphql/resolvers.ts` (Prisma implementation next)
- Updated `app/api/graphql/route.ts` to import from `lib/graphql/`

### 2026-02-17 — Apollo Server Setup

- Installed `@apollo/server`, `graphql`, and `@as-integrations/next`
- Created `app/api/graphql/route.ts` with a stub hello-world schema using `startServerAndCreateNextHandler`
- GraphQL endpoint accessible at `/api/graphql`; Apollo Sandbox Explorer available on GET

### 2026-02-17 — Resolver Integration Tests

- Installed Vitest (`vitest`) and created `vitest.config.ts` with `@` path alias matching tsconfig
- Added `test` and `test:watch` scripts to `package.json`
- Exported `SEVERITY_BUCKETS`, `rawToBucket`, `bucketsToRawValues`, `buildWhere` from `lib/graphql/resolvers.ts` for testability
- Created `lib/graphql/__tests__/helpers.test.ts` — 37 unit tests for severity mapping and filter-to-where-clause logic
- Created `lib/graphql/__tests__/queries.test.ts` — 19 integration tests using Apollo Server `executeOperation` with mocked Prisma (crashes, crash, crashStats, filterOptions queries + Crash field resolver edge cases)

### 2026-02-17 — Render Deployment Setup

- Added `render.yaml` declaring web service build/start commands, Node 20, and env var declarations (`DATABASE_URL`, `NEXT_PUBLIC_MAPBOX_TOKEN`, `NEXT_PUBLIC_APP_URL`)
- Created `.env.example` documenting all required env vars with placeholder values
- Set `output: 'standalone'` in `next.config.ts` for optimized Render deploys (start command: `node .next/standalone/server.js`)
- Confirmed production build passes locally (`npm run build` compiles clean; Windows-only EINVAL warning on bracket filenames is harmless on Render's Linux)

### 2026-02-17 — Prisma Setup

- Initialized Prisma (`npx prisma init`) with PostgreSQL provider, generating `prisma/schema.prisma` and `prisma.config.ts`
- Installed `dotenv` dev dependency for Prisma config env loading
- Ran `npx prisma db pull` to introspect `crashdata` table from Render database
- Refined generated Prisma model: renamed to `CrashData`, added camelCase field names with `@map` decorators and `@@map("crashdata")`
- Ran `npx prisma generate` to produce typed client in `lib/generated/prisma/`
- Added `lib/generated/prisma` to `.gitignore`

### 2026-03-08 — February 2026 Data Ingestion

- Imported February 2026 crash data: 43 pedestrian + 8 bicyclist records (51 total; EG82570 missing coordinates)
- Added post-import checklist steps to `data-pipeline.md`: update `InfoPanelContent.tsx` data range and log entry after each ingestion

### 2026-03-08 — WCAG 2.1 AA Accessibility Improvements (Phase 8.1)

- Added skip link ("Skip to main content") at top of `app/layout.tsx` — visually hidden, visible on focus, jumps to `#map-region`
- Added `id="map-region"` + `role="main"` to map container in `AppShell.tsx`; added `aria-label="Crash data map"` to Mapbox `<Map>`
- Added explicit `<label>` elements for County and City dropdowns in `GeographicFilter.tsx` with matching `id` on `SelectTrigger`
- Both mobile overlays (`FilterOverlay`, `InfoOverlay`) now use `aria-labelledby` pointing to heading `id`, close on Escape, move focus to close button on open, and restore focus to the trigger button on close
- Fixed copy-report-number button in `CrashPopup.tsx` — replaced mouse-only `title` with dynamic `aria-label`; both icon variants marked `aria-hidden`

### 2026-03-08 — Sentry Noise Filtering & Spurious Navigation Fix

- Fixed `FilterUrlSync` spurious same-URL `router.replace` — added early-return guard when encoded params match current `searchParams`; prevents redundant RSC fetches and downstream Mapbox worker errors on every page load
- Expanded Sentry `beforeSend` noise filters: added `runtime.sendMessage` (Safari extension), `CustomEvent` exception type (Mapbox GL tile/worker rejections), and `InvalidStateError` + "The object is in an invalid state." (Mapbox GL worker termination)

### 2026-11-16 — AI Context Aligned with clankers

- Moved agent context from `CLAUDE.md` into a canonical `AGENTS.md`; `CLAUDE.md` now just imports it
- Moved the phased plan and bugs list into `PLAN.md`; dropped the already-applied Tutorial Phase 1 audit notes
- Trimmed the key-files list to one line each; moved the detailed per-file notes and code patterns (depth limit, CSP, CORS) to `ARCHITECTURE.md` §11
- Removed rules that duplicate the shared clankers standards; recorded the git and versioning overrides explicitly
- Fixed stale docs: the default date preset is 90 days (not YTD); marked the Apollo `FilterOptions` cache bug resolved

### 2026-11-16 — Dependency Upgrades Phase 9.1: Node 24 + Security Patches

- Added Phase 9 (dependency upgrade plan) to `PLAN.md`
- Moved from Node 20 (end of life 2026-04-30) to Node 24: `render.yaml`, CI, new `.nvmrc`, `engines` in `package.json`, `@types/node` `^24`
- Upgraded Next.js and `eslint-config-next` 16.1.6 → 16.4.6 (fixes a critical request-smuggling advisory) and React 19.2.3 → 19.3.1
- Applied all in-range minor/patch updates (Apollo Client 4.3, Apollo Server 5.5, Prisma 7.10, Sentry 10.78, Mapbox GL 3.35, Radix UI 1.8, Tailwind 4.3, Prettier 3.10, Vitest 4.1, others) and `npm audit fix`; vulnerabilities went from 104 (4 critical) to 23 (0 critical)
- GitHub Actions: `actions/checkout` v7, `actions/setup-node` v7, `actions/cache` v6
- `next.config.ts` imports `withSentryConfig` from `@sentry/nextjs/config` (the old path is deprecated)

### 2026-11-16 — Dependency Upgrades Phase 9.2: Tooling Majors + Lucide 1.x

- Upgraded GraphQL Code Generator (`cli` 8, `add` 8, `typescript` 7, `typescript-resolvers` 7); regenerated types drop five unused helper types
- Upgraded `lint-staged` 17, `dotenv` 18 and the `shadcn` CLI 4; no config changes needed
- Upgraded `lucide-react` 0.574 → 1.x; icons without an accessible label now get `aria-hidden="true"` automatically
- Recorded the Phase 9.1 production checks in `PLAN.md`: Render runs Node 24.22.3, and the `MaxListenersExceededWarning` comes from Next 16.4's external-rewrite proxy behind the Sentry `/monitoring` tunnel (log noise, fixed in 9.4)
- `npm audit`: 23 → 11 vulnerabilities (0 critical)

### 2026-11-16 — Dependency Upgrades Phase 9.3: Vitest 5

- Upgraded Vitest 4.1 → 5.1 and added `vite` 8 as an explicit devDependency (Vitest 5 makes it a peer dependency)
- Renamed `vitest.config.ts` → `vitest.config.mts` (ESM, `import.meta.dirname`), removing Vitest's "ESM loaded as CommonJS" warning
- Added `.vitest/` (Vitest 5's report and artifact directory) to `.gitignore`
- No test changes needed; all 56 tests pass

### 2026-11-16 — Dependency Upgrades Phase 9.4: Sentry v11 + Privacy

- Upgraded `@sentry/nextjs` 10.78 → 11.13
- **Privacy:** Sentry no longer receives visitors' IP addresses, cookies, HTTP headers or request/response bodies. `sendDefaultPii: true` is replaced by an explicit `dataCollection` shared by the browser, server and edge configs (`lib/sentryConfig.ts`); error capture, masked session replay, tracing and console logs are unchanged
- Replaced the deprecated `tunnelRoute` rewrite with Sentry's managed tunnel (`tunnel: '/monitoring'` in the browser, `serveTunnelIntegration` on the server and edge). The server SDK answers tunnel requests directly, which ends the `MaxListenersExceededWarning` that Next.js's rewrite proxy logged on every browser Sentry event
- Removed `enableLogs` (dropped in v11); logs still flow through `consoleLoggingIntegration`
- Tracing now streams spans instead of sending transactions (Sentry v11 default)
- `npm audit`: 11 → 7 vulnerabilities (0 critical); production dependencies 6 → 1

### 2026-11-17 — Phase 9.4 Production Verification

- Confirmed in production that browser and server errors reach Sentry through the `/monitoring` tunnel with no IP address, headers or cookies on the stored events
- Turned on Sentry's "Prevent Storing of IP Addresses" for the project as extra insurance
- Confirmed in the Render logs that `MaxListenersExceededWarning` stopped when the 9.4 deploy went live
- Explained the one expected `/monitoring` 400 on `/sentry-example-page` (its `diagnoseSdkConnectivity()` reachability probe)

### 2026-11-17 — Dependency Upgrades Phase 9.5: TypeScript 6

- Upgraded TypeScript 5.9.3 → 6.0.3, the bridge release to the native TypeScript 7 compiler; no type errors or deprecation warnings
- `tsconfig.json`: added `"types": ["node"]` (TypeScript 6 no longer loads every `@types` package by default) and dropped `dom.iterable` (now part of `dom`)
- Noted a new picomatch ReDoS advisory (GHSA-fc5q-39xc-vjpf, all versions, no fix yet) that raises the `npm audit` count; it reaches production only through Sentry's build tooling

### 2026-11-17 — Dependency Upgrades Phase 9.6: DayPicker 10

- Replaced `react-day-picker` 9.14 with `@daypicker/react` 10.0.2 (DayPicker's new package name) in the shadcn `Calendar` and the date filter
- `Calendar`: renamed the removed `table` class key to `month_grid`, and let clicks pass through the nav row so the month/year dropdowns stay clickable
- Tested the custom date range locally: dropdowns, data-bounded years, start-only first click, and commit-on-second-click all work

### 2026-11-17 — Sentry Issue Triage

- Stopped false "N+1 API Call" performance issues: browser tracing no longer records spans for Mapbox's parallel style/tile requests (`isMapboxRequest` in `lib/sentryConfig.ts`, with unit tests), which also keeps token-bearing URLs out of traces
- Filtered Mapbox's internal worker error `Can't serialize object of unregistered class "DOMException"` in `beforeSend`
- Triaged the remaining issues: a Google Translate hydration mismatch and a Next.js RSC invariant from bots (old Next version, no recent events); neither needs a code change

### 2026-11-17 — Close-Out-Session Prompt

- Added `PROMPTS.md` with a CrashMap-specific `Close-Out-Session` prompt: memory vs. AGENTS.md routing, docs and plan updates, prompt review, checks (Prettier for Markdown), production checks only after a deploy (CI, crashmap.io smoke test, Render logs, Sentry), and an offer-then-PR ship step that never merges
- `AGENTS.md` `## Close-out` now points to it; key-files and docs lists include `PROMPTS.md`
- `AGENTS.md` git rule restored to "commit, push or open a PR only when Nick asks in the session; never merge" (it had reverted to "never commit, even when asked")

### 2026-11-17 — Phase 9 Close-Out

- `AGENTS.md`: Stack lists Node 24, TypeScript 6 and Vitest 5; key files include `lib/__tests__/`
- `ARCHITECTURE.md` §11: notes for `lib/__tests__/sentryConfig.test.ts`
- `tutorial.md`: new Phase 9 chapter on the dependency upgrades: what replaced the earlier chapters' Node 20, `vitest.config.ts`, `react-day-picker` and Sentry `tunnelRoute`/`sendDefaultPii` setups, and the Mapbox tracing fix
- `PLAN.md`: ticked the Phase 9 docs item; added follow-ups for the picomatch and `@graphql-tools/utils` advisories, Sentry regression watching, pre-9.4 Sentry events with visitor IPs, and a production mobile smoke test
- `PROMPTS.md`: `Close-Out-Session` now checks for doc changes made outside the session, adds tutorial chapters instead of rewriting history, and fact-checks new prose

### 2026-11-17 — Phase 10 Data Refresh

- Imported WSDOT pedestrian and bicyclist crash data from 2025-01-01 through 2026-11-17 using guarded upserts; the production table now contains 38,386 records through 2026-11-12
- Recorded pre-import baselines and post-import validation in `data-pipeline.md`; February 2026's 240 records match the source export
- Updated the info panel's data range to November 2026; no version bump

### 2026-11-17 — YTD Default Date Filter

- The map now opens on **YTD** instead of 90 Days (`DEFAULT_DATE_PRESET` in `FilterContext`); YTD is omitted from the URL, and 90 Days is now written as `?date=90d`. Old shared links without a date param open on YTD
- YTD now starts on January 1 of the newest crash's year instead of today's year, so in early January (before new-year data is imported) the default view isn't empty
- Added unit tests for the URL default and round-trip (`lib/__tests__/filterUrlState.test.ts`) and for preset ranges, including the January case (`context/__tests__/presetToDateRange.test.ts`)

### 2026-11-17 — 1-Year Date Preset

- New **1yr** date preset: the 365 days ending at the newest crash (today, when the data is current). It's now the first-load default (`DEFAULT_DATE_PRESET = '1y'`) and is omitted from the URL; YTD is now written as `?date=ytd`
- Preset buttons reordered to 90d, YTD, 1yr, Last Year, 3yrs
- Tests updated for the new default and the 1-year range

### 2026-11-17 — Sentry Environments

- Sentry's environment is now set explicitly (`resolveSentryEnvironment` in `lib/sentryConfig.ts`, inlined at build time by `next.config.ts`): `production`/`staging` only for Render builds, `development` for `next dev`, `local` otherwise
- Local production builds (`next build` + `next start`) no longer send anything to Sentry; one of them had reported a client-aborted GraphQL request as a production error
- Added unit tests for the environment resolution

### 2026-11-18 — Repo Standards

- Pending `PLAN.md` work is now tracked as GitHub issues (#198–#211) on the CrashMap project board; `PLAN.md` links to them
- `main` is protected by a ruleset: PR required, the `check` job required and up to date, no force pushes; Copilot reviews every PR using `.github/copilot-instructions.md`, path-scoped security instructions and the vendored `code-review` skill
- Merges are squash-only and delete the branch; Dependabot alerts, security updates and private vulnerability reporting are on
- New pre-commit gitleaks scan (`scripts/gitleaks-staged.sh`) and commit-msg check (`scripts/commit-msg.ts`, with tests)
- CI actions are pinned by commit SHA and Node comes from `.nvmrc`; new CodeQL (`security-extended`) and OpenSSF Scorecard workflows and weekly grouped Dependabot updates. Deploy and Lighthouse are unchanged
- Added `CONTRIBUTING.md`, `SECURITY.md`, issue forms and a PR template; `AGENTS.md` and `PROMPTS.md` now open a PR per issue as the next step and triage Copilot's comments

### 2026-11-18 — MIT License

- CrashMap is now MIT-licensed (`LICENSE`, `"license"` in `package.json`), matching agent-bus and esri-exporter

### 2026-11-20 — Accessibility: High-Priority Fixes

- The crash count in the desktop filter panel and the mobile filter overlay is now a polite live region (`role="status"`), so screen readers announce the new count when filters change
- Every external link (info, support and credit panels, crash popup) now tells screen readers it opens in a new window; the decorative `ExternalLink` icons are hidden from them
- The location filter's loading spinner is hidden from screen readers; its container sets `aria-busy` while counties or cities load

### 2026-11-21 — Accessibility: Recommended Fixes

- Decorative emoji in the desktop info panel title, the "Support this App" button and the "Get Involved!" heading are hidden from screen readers
- The summary bar's filter badges now start with hidden "Active filters:" text
- Audited icons: none carries its own label, and all 29 on the page are hidden from screen readers, so no control's name is read twice
- Measured the severity dots' contrast against the light and dark maps in both palettes (`ARCHITECTURE.md` › Map Icon Design › Contrast). Most fall below WCAG's 3:1; the fix is tracked in #227

### 2026-11-21 — Accessibility: Filter Badge Text

- The summary bar's mode badge still shows emoji, but screen readers now hear "Bicyclists", "Pedestrians" or "All modes" instead of the emoji's Unicode names
- The 📍 on the "Viewport" badge is hidden from screen readers
- The badges are now a list, so screen readers pause between them
- `getActiveFilterLabels` returns `{ icon, text, srText }` badge labels instead of strings (the type requires `text` or `srText`), with new unit tests and `SummaryBar` render tests

### 2026-11-21 — Dependency Safeguards

- Dependabot waits 3 days before proposing a new release (a guard against compromised fresh publishes) and no longer opens the majors deferred in #202 (ESLint, TypeScript, graphql, `@types/node`)
- New `dependency-review` workflow fails a PR that adds a dependency with a high or critical advisory; advisories already on `main` stay tracked in #203
- Dependabot devDependency patch PRs (the new `dev-patch` group) auto-merge once the `check` job passes; everything else still waits for review

### 2026-11-21 — Lint and Test Guards

- Lint now fails on warnings and adds type-aware promise rules; it caught two unhandled promises, including the crash popup showing "copied" when the browser blocked the clipboard (now it only confirms a successful copy)
- New `npm run knip` CI step for unused files, exports and dependencies (`knip.json`); `@types/geojson` is now a direct dev dependency
- New change guards in CI (`scripts/change-guards.ts`): fail on focused or skipped tests, `eslint-disable` and `@ts-ignore`-style suppressions, and net-removed assertions (override with a `Test-guard: <reason>` commit line); warn above about 400 changed lines
- CI reports test coverage (`npm run test:coverage`; 19% of lines at the start); thresholds come later as a ratchet
- The PR template asks "Tests changed? Why:"

### 2026-11-21 — Post-Deploy Smoke Test

- New Playwright smoke tests (`smoke/site.smoke.ts`, `npm run smoke`) run against crashmap.io after every production deploy, on desktop and mobile: the page loads without uncaught errors, the map renders, the crash count appears, and `/api/graphql` answers. A failure fails the `main` CI run

### 2026-11-21 — Fix Page Scroll and Report-Number Copy

- The page no longer scrolls on desktop when the info panel is open. The hidden "(opens in new window)" text added for screen readers sat outside the panel's scroll area and made the page taller than the screen; the panels' scroll areas now contain it (#234)
- The crash popup's Copy button says "copied" only when the copy works. When the browser blocks the clipboard, an error message shows the report number to copy by hand, and the error no longer goes uncaught (#235). Builds on the Lint and Test Guards fix above, which stopped showing "copied" on failure but only logged the error

### 2026-11-22 — Fix Unchecking Every Severity

- Unchecking every injury severity no longer shows every crash. The map is now empty, the count reads 0 and a warning toast says no severities are selected (#208). The API treats an empty `severity` list as matching nothing, and the state survives in the URL as `?severity=`

### 2026-11-22 — Change Guards Synced from clankers

- The change-guard scripts are now verbatim copies of the canonical version in [clankers](https://github.com/nickmagruder/clankers/tree/main/templates/change-guards); this repo's generated-code paths and test folders moved to `scripts/change-guards.config.ts`. They now also flag `skipIf`/`runIf` and `.concurrent` focus or skip, check Python files and skip more lockfile types

### 2026-11-23 — Follow clankers Standards

- `AGENTS.md` points to the clankers standards for git, PRs, AI review and
  issues instead of restating them, and keeps only crashmap facts (merges
  deploy to production, the board). Clankers is checked first; this repo's
  only exception is its own close-out, until clankers#46 (#249).
- AI review comes from whichever reviewer is best at the time, requested by
  the agent that opened the PR; the ruleset no longer requests Copilot.
- Agents bump the version on line 2 in each PR per clankers
  `standards/docs.md`; the manual-version rule is gone (`PROMPTS.md` and the
  PR template follow). Memory goes in `memory/` per clankers, never a tool's
  own store. Bumped version to 0.7.4.

### 2026-11-23 — Load the memory indexes

- New tracked `CLAUDE.md` (no longer gitignored) imports `AGENTS.md` and both memory indexes
  (`memory/MEMORY.md`, `memory/local/MEMORY.md`); `AGENTS.md` says to read
  them at the start of a session.
- `.gitignore` now ignores `CLAUDE.local.md` (personal notes) instead of `CLAUDE.md`.
- The PR template points at `AGENTS.md` for the version rule; `AGENTS.md`
  notes that `package.json`'s version isn't used. Bumped version to 0.7.5.

### 2026-11-23 — Centered Loading Overlay

- While crashes load, the map dims and a large spinner shows in its center (screen readers hear "Loading crashes…") (`components/map/MapLoadingOverlay.tsx`), replacing the small spinner in the bottom summary bar, which was easy to miss (#253).
- It appears only after 300ms so fast or cached responses don't flash it, never blocks panning or zooming, and stops spinning under reduced motion. The filter-button spinners stay.

### 2026-11-29 — Production smoke test and Dark Reader hydration fix

- Smoke-tested the 1yr default and the Phase 9 upgrades on crashmap.io, desktop and a Pixel 7 viewport: first load shows 1yr with no `date` param (3,067 crashes), 90d and YTD round-trip, mobile overlay and summary bar work, no page scroll or console errors (#205). CI Lighthouse (mobile): performance 36 (LCP 8.0s, TBT 14.6s), unchanged from 34–39 before the 1yr default; accessibility, best practices and SEO 100.
- Color dots (severity filter, map key) and the Lucide icons rendered on first load (panel and map controls, the date button, export, checkbox tick, select chevron) set `suppressHydrationWarning`, to stop Dark Reader's injected attributes causing hydration mismatches (#207). Not yet re-checked with Dark Reader on. Bumped version to 0.7.6.

### 2026-11-29 — Notes on Merging Dependabot PRs

- `AGENTS.md` explains how to merge a batch of Dependabot PRs: the `main` ruleset requires an
  up-to-date branch, so rebase each one with a `@dependabot rebase` comment, re-read the diff
  (a rebase can raise versions or replace the PR), and add an AI review comment for the merge
  guard. Merged this way: #256 (CI actions), #257 (Sentry 11.17, mapbox-gl, lucide-react,
  tailwind-merge) and #259 (knip, typescript-eslint).
- The close-out prompt in `PROMPTS.md` confirms API and tunnel status codes from the page's
  resource timings, and marks the Render log check unverified when Render asks to sign in.
- `PLAN.md` links #255 (a warning when the filters match zero crashes). No version bump of its own:
  it merged after #262 and shipped as 0.7.6.

### 2026-11-30 — Zero-results message

- When the filters match no crashes (for example a county and a city that don't overlap), a persistent warning toast says "No crashes match your filters. Try adjusting your filters." It goes away as soon as a filter change returns crashes (#255).
- It appears only for a successful empty result and keeps its current state while loading. It is dismissed on errors, in "Update search as map moves" mode (an empty viewport isn't a filter mismatch), and when the "No dates selected" or "No severities selected" toasts apply. The logic lives in `lib/zeroResultsToast.ts` with unit tests. Bumped version to 0.7.7.

### 2026-12-06 — Close-out notes

- `AGENTS.md`: squash commits carry every commit's closing keywords, so use `Refs #n` for issues that stay open; pushes from Copilot's cloud agent hold CI as "action required" until approved; mobile smoke tests use Playwright's Pixel 7 profile, spaced under the 60/min rate limit.
- `PROMPTS.md` close-out: Render and Sentry checks can use their MCP tools, a status seen only in Chrome's capture needs a Render match, and scanner probes are named so they aren't mistaken for app errors.
- `PLAN.md`: production check of #255 recorded; the Apollo cache warning, marked resolved without a browser check, is reopened as #272; mobile performance follow-up #273.
  No version bump of its own: it merged after #271, which had already taken 0.7.8.

### 2026-12-06 — Fix a Duplicate Version Note

- The "Notes on Merging Dependabot PRs" entry, like the Dark Reader entry before it, said it
  bumped the version to 0.7.6. It merged after #262 and kept 0.7.6, so it now says it had no bump
  of its own (#270). Bumped version to 0.7.8.

### 2026-12-07 — Version Line and Duplicate Bumps

- The docs said the version is on line 2 of `README.md`; it's on line 3. Fixed in `AGENTS.md`,
  `PROMPTS.md`, `CONTRIBUTING.md`, the PR template and `.github/copilot-instructions.md`.
- `AGENTS.md` "Version and changelog": before merging or resolving a conflict, check that no other
  PR has taken the version, since that happened twice. The "Close-out notes" entry (#275) above
  now says it had no bump of its own. Bumped version to 0.7.9.

### 2026-12-07 — "Part of" Wording for Open Issues

- `AGENTS.md` and the `PROMPTS.md` close-out say `Part of #n` (clankers `standards/git.md`) instead of `Refs #n` for commits about an issue that stays open; the squash message carries every commit's closing keywords, so `Fixes #n` is only for issues the PR finishes.
- `PLAN.md`: the #255 production check names the commit production was running (`9c59196`, which includes `20427de`).
- The duplicate 0.7.8 note this PR first fixed was corrected by #278. Bumped version to 0.7.11 (0.7.10 is #280's).

### 2026-12-07 — Catch Stale Version Bumps

- CI's `check` job runs `npm run version-check` (`scripts/version-check.ts`, rules in `scripts/version-check-rules.ts`, 17 tests). When a PR changes the README version line (line 3) or adds a new "Bumped version to X", the line must be X and ahead of `main`; a moved or reworded older entry doesn't count as a new claim. A branch brought up to date after another changelog PR merges now fails until it bumps past it, instead of shipping a duplicate note (#271 and #278 each fixed one by hand); this automates the manual check #278 added. PRs that claim no bump, such as Dependabot's, pass. Bumped version to 0.7.10.

### 2026-12-14 — Merge `Query.filterOptions` in Apollo Cache

- Extracted `makeApolloCache()` into `lib/apollo-cache.ts` (shared by `app/apollo-provider.tsx` and `lib/apollo-client.ts`) and added `Query.fields.filterOptions: { merge: true }` so `GetFilterOptions`, `GetCounties`, and `GetCities` merge instead of overwriting each other (#272).
- Added `lib/__tests__/apollo-cache.test.ts` and verified on the local dev server with Playwright across `/`, `/?county=King`, `/?county=King&city=Spokane`, and county/city dropdown switches: zero cache-loss or stopped-refetching warnings. Bumped version to 0.7.12.

### 2026-12-14 — Mobile First-Load Performance

- Lazy-loaded non-initial-paint UI (`Sidebar`, `InfoSidePanel`, `FilterOverlay`, `InfoOverlay`, `ExportButton`, `CrashPopup`, and `Calendar`) with `next/dynamic`, and gated desktop-only panels behind `useIsDesktop` (`lib/useIsDesktop.ts`) so mobile (`<768px`) avoids mounting and hydrating hidden desktop panels on first load (#273).
- Lifted `GET_FILTER_OPTIONS` date-bounds fetch into `AppShell.tsx`, added `fetchPolicy: 'no-cache'` on `GET_CRASHES` and `GET_CRASHES_EXPORT` to skip `InMemoryCache` normalization for thousands of read-only crash rows, and memoized GeoJSON/layer construction in `CrashLayer.tsx` (`buildCrashGeoJson`). Bumped version to 0.7.13.

### 2026-12-15 — Ignore `@apollo/server` Majors in Dependabot

- Ignored `@apollo/server` semver-major updates in `.github/dependabot.yml` and documented the `@apollo/server` v6 (#291) deferral in `PLAN.md` Phase 9.7 until `@as-integrations/next` ships v6 support (Part of #202). Bumped version to 0.7.14.

### 2026-12-16 — Reconcile Close-Out Instructions

- Use the clankers `close-out-session` skill with CrashMap-specific additions in
  `AGENTS.md`; reduce `PROMPTS.md` to a pointer. Bumped version to 0.7.15.

### 2026-12-21 — Raise the PR Size Warning to 1,000 Lines

- Re-synced the change guards from clankers [#214](https://github.com/nickmagruder/clankers/pull/214): CI warns above 1,000 changed lines
  instead of 400, since PR size is now set when issues and plans are
  written. Updated `CONTRIBUTING.md` to match. Bumped version to 0.7.16.

### 2026-12-21 — Override Prisma's `mysql2` for a SQL Injection Advisory

- Added an npm `overrides` entry that lifts the `mysql2` pinned by the `prisma` CLI from 3.24.4 to 3.27.0 (GHSA-f763-mv98-7rv9, fixed in 3.25.0). CrashMap uses PostgreSQL and never connects through `mysql2`. Part of #203. Bumped version to 0.7.17.

### 2026-12-23 — Post-Deploy Checks Wait for the New Build

- CI's Lighthouse and smoke jobs could check the previous build, because the wait before them only looked for an HTTP 200, which the old build also returns. A new `wait-for-deploy` job (`npm run wait-for-deploy`) polls `/api/health` until it names the pushed commit, or a newer one that contains it when a later push replaced the deploy. After 20 minutes it fails the run, naming the commit it last saw, and Lighthouse and smoke are skipped (#245).
- `GET /api/health` also returns the deployed commit's SHA (`commit`, from Render's `RENDER_GIT_COMMIT`) and sends `Cache-Control: no-store`. Bumped version to 0.7.18.

### 2026-12-24 — Fail CI When the Deploy Hook Fails

- CI's `deploy` job now fails when the Render deploy hook returns an HTTP error or doesn't answer within 30 seconds. Before, the error passed and only showed when `wait-for-deploy` timed out 20 minutes later. The hook's response no longer goes to the log (#305). Bumped version to 0.7.19.

### 2026-12-25 — Re-sync the Change Guards and Review Skill

- Re-synced the change guards from [clankers](https://github.com/nickmagruder/clankers/tree/main/templates/change-guards): they now also fail on `oxlint-disable` comments, and compare with the repo's default branch, which CI names in `GUARDS_BASE`, instead of a fixed `main`. The vendored `code-review` skill is re-synced too. Bumped version to 0.7.20.

### 2026-12-29 — Stop Tracing Health Checks

- The server no longer sends a Sentry trace for `/api/health`. Render calls it every few seconds, and each trace was uploaded and then discarded by Sentry's health-check filter, which used outbound bandwidth for nothing. Errors and all other traces are unchanged (#313).
- Corrected `ARCHITECTURE.md`: the web service's paid instance type, not the workspace plan, keeps it from spinning down, and the internal database URL uses the bare database ID as its hostname. Bumped version to 0.7.21.

### 2026-12-29 — Smoke Test Checks That the Page Doesn't Scroll

- The post-deploy smoke test now fails if the page itself scrolls: on desktop with the info and filter panels open, and on mobile with each overlay open. It would have caught the regression in #234 (#240). Bumped version to 0.7.22.

### 2026-12-29 — Remove the Unused Server-Side Apollo Client

- Deleted `lib/apollo-client.ts`, the Apollo Client for Server Components, which nothing imported; the app queries from the browser through `app/apollo-provider.tsx`. Removed `@types/mapbox-gl`, an empty stub, because `mapbox-gl` ships its own types. knip no longer ignores either one (#243). Bumped version to 0.7.23.

### 2026-12-29 — Research: Crash Data Beyond Washington

- Added `docs/crash-data-expansion-research.md`: publicly available bicycle and pedestrian crash data for Oregon, Idaho, British Columbia, the ten most populous US states, Ontario, Quebec and national sources, with ratings, republishing terms and the schema and pipeline changes expansion would need. No code or data changed.

### 2026-12-30 — Docs Audit

- Checked the docs against the code and fixed what was wrong or stale, mostly in `ARCHITECTURE.md` and `tutorial.md`: the filter panel and map layers, API limits, security headers, and the CI and deploy steps. The README no longer lists `NEXT_PUBLIC_APP_URL`, which nothing reads (#158).
- The Full Import Checklist in `data-pipeline.md` now describes a rolling 12-month refresh (part of #206).

### 2026-12-30 — Re-sync the Change Guards Test

- Re-synced the change guards test from [clankers](https://github.com/nickmagruder/clankers/tree/main/templates/change-guards), which drops a type cast (nickmagruder/clankers#294). The app is unchanged. Bumped version to 0.7.24.

### 2026-12-30 — Accessibility Fixes From the WCAG 2.1 AA Audit

- Keyboard focus no longer gets lost. The mobile filter and info overlays keep it inside until they close, the desktop panels take it when opened and give it back when closed, widening the window closes an open overlay for good, and Escape closes the crash popup. In an overlay, Escape in an open list or calendar now closes only that.
- Screen readers get names for the map, the side panels, the filter groups and the date picker. They hear the crash count when no panel shows it, and hear when a report number is copied.
- The map no longer animates its camera when the system asks for reduced motion.
- The smoke test now checks that focus follows the panels. The findings, including colour and design choices left open, are on #200. Bumped version to 0.7.25.

### 2026-12-30 — Tests for the Crash Popup's Focus and Escape Behaviour

- Added tests that a crash popup takes focus when it opens, gives it back to the map when it closes, closes on Escape only when nothing is open on top of it, and announces a copied report number (#321). They run in jsdom, a new dev dependency; the other tests still run in plain Node. The app is unchanged. Bumped version to 0.7.26.

### 2026-12-30 — Correct the Tutorial's Caching Notes

- `tutorial.md` now says that Apollo caches only the filter options, that crash queries fetch again on every filter change, and that `data` is empty while they do.

### 2026-12-30 — SEO Strategy

- Wrote down an SEO strategy in `PLAN.md`: proposed goals, audiences and search terms for Nick to confirm, what the site gives search engines today, and the order to work in (#201). Docs only, no version change.

### 2026-12-30 — Search and Sharing Metadata

- The page now has a descriptive title and description, a canonical URL (so filtered links count as the home page), a sharing card (`app/opengraph-image.tsx`), `robots.txt`, `sitemap.xml` and `WebApplication` structured data. The Sentry test page and staging ask search engines not to index them. The shared values live in `lib/siteMetadata.ts`, and the smoke test checks the tags after each deploy (#201). Bumped version to 0.7.27.

### 2026-12-30 — Update the `minimatch` Copy Brought In by `shadcn`

- Updated the `minimatch` that the `shadcn` CLI brings in (through `ts-morph`) from 11.0.9 to 11.0.28 in the lockfile, with the two packages it needs. This fixes GHSA-3924-r96c-gp9w and this copy's part of GHSA-p9q2-3w37-w9wr (#309 and #317 cover the rest). `minimatch` is a development dependency here; one of the two packages, `@isaacs/nonrecursive-glob-match`, is shared with Sentry's build tooling. Part of #203. Bumped version to 0.7.28.

### 2026-12-30 — Coverage Thresholds

- CI now fails when test coverage drops below 44% of statements, 43% of branches, 41% of functions or 45% of lines: today's level, rounded down, with functions one point lower because CI and local runs count it differently (`coverage.thresholds` in `vitest.config.mts`). `CONTRIBUTING.md` says when to raise them (#244). Bumped version to 0.7.29.

### 2026-12-30 — Refresh the CI Build Cache When Nested Source Files Change

- CI's Next.js build cache key now covers source files in every folder. Its patterns matched only files at the top of the repo, so a change in `app/`, `components/` or `lib/` kept the old key and the updated cache was never saved. The key leaves out source files in `node_modules`; the two copies of the step in `tutorial.md` match (#333). Bumped version to 0.7.30.

### 2026-12-30 — Remove the Unused Reset Action

- Removed the `RESET` action from the filter reducer in `context/FilterContext.tsx`: nothing dispatched it. `tutorial.md` no longer describes it. The app behaves the same (#334). Bumped version to 0.7.31.

### 2026-12-30 — CSV Export Follows the Map

- With "Update search as map moves" on, the CSV export now covers the visible map area, like the map and the crash count, instead of the selected state, county and city. Its filename leaves those out, and the button is disabled until the visible area is known. The map and the export now build their query in one place, `toCrashFilter` (#331). The new tests raise coverage, so its thresholds go up too. Bumped version to 0.7.32.

### 2026-12-30 — Map Fits Its Space on Desktop

- The desktop map no longer loads wider than its space, which put its centre off to one side and hid part of it behind the filter panel. Mapbox could measure the space before the side panels had loaded; the map now adjusts whenever its space changes. The smoke test checks this (#339). Coverage rose a little, so two of its thresholds go up. Bumped version to 0.7.33.

### 2026-12-30 — Contain Errors in the Desktop Panels and Summary Bar

- An error in the info panel, the filter panel or the summary bar no longer replaces the whole page. The map and the other parts keep working, and the broken part shows a short message; a broken panel can still be closed. Reopening it tries again, unless its code failed to download; that needs a page refresh (#332).
- Errors caught this way are now reported to Sentry as errors, including those from the map and the mobile overlays, which were only logged before.
- The tests for this run in jsdom. They raise coverage, so its thresholds go up too. Bumped version to 0.7.34.

### 2026-12-30 — No CSV Export Without Dates

- The CSV export button is now disabled when no dates are selected, or while a date preset is waiting for the dataset's date range to load. The map shows no crashes then, but the export used to download every date. The map and the button now share one check, `skipsCrashQuery` (#338). The branch coverage threshold goes up to 57%. Bumped version to 0.7.35.

### 2026-12-30 — Ignore Impossible Dates in the URL

- A link with an impossible date, such as `?dateFrom=2025-13-45&dateTo=2025-13-46`, no longer replaces the page with the error page. The app ignores the date range and shows the default one, as it does for other invalid values (#343). The function coverage threshold goes up to 56%. Bumped version to 0.7.36.

### 2026-12-30 — Say When the Date Range Fails to Load

- If the request for the dataset's date range fails, a message now says the dates couldn't be loaded and to reload the page or choose a custom date range. Before, the map stayed empty without a reason (#342).
- It shows only while a date preset is selected, because a custom range doesn't need that request. It goes away if the range loads later, and screen readers hear it like the app's other messages. The coverage thresholds go up to 62% of statements, 59% of branches and 63% of lines. Bumped version to 0.7.37.

### 2026-12-30 — Closing a Crash Returns to the Right View After a Resize

- Opening or closing a side panel, resizing the window or rotating a phone while a crash is open no longer makes the map forget where you were. Closing the crash returns to the view from before it opened, or to wherever you moved the map since (#345). The coverage thresholds go up to 63% of statements, 58% of functions and 64% of lines. Bumped version to 0.7.38.

### 2026-12-30 — Task Form Fields and Change Guards Re-Sync

- The task issue form has new **Out of scope** and **Verify with** fields.
- Re-synced the change guards from clankers (nickmagruder/clankers#81). The size warning no longer counts test snapshots or files that move with no edits, and paths with spaces or non-ASCII characters are now checked. Bumped version to 0.7.39.

### 2026-12-31 — One Name per GraphQL Field

- The GraphQL API now takes each field under one name per operation: a query that selects the same field twice under different aliases is rejected. A document can have at most 1,000 tokens, and each operation at most 1,000 selections with fragments expanded. The app's own queries are unchanged. Bumped version to 0.7.40.

### 2026-12-31 — Count Fragments in GraphQL Query Depth

- The GraphQL API's depth limit now counts the fields inside named fragments at the level where each fragment is spread, and inline fragments no longer add a level. The app's own queries are unchanged. Bumped version to 0.7.41.

### 2026-12-31 — Keep Keyboard Focus When the Desktop Panels Disappear

- Narrowing the window, or zooming far enough in, removes the desktop side panels. Keyboard focus that was in one now moves to the map instead of being lost (#330). Bumped version to 0.7.42.

### 2026-12-31 — Correct Outdated Tutorial Statements

- `tutorial.md` statements that no longer matched the code are corrected, and passages that describe an earlier stage now carry a "Later change" note. Bumped version to 0.7.43.

### 2026-12-31 — Freeze `main` for the Restyle

- `main` takes only urgent fixes until the derailleur restyle is released; restyle work goes to a `staging` branch (`AGENTS.md`, "Restyle freeze").
- Dependabot version updates are paused for npm and GitHub Actions; security updates still open pull requests. The app is unchanged. Bumped version to 0.7.44.

### 2026-12-31 — CI and Smoke Tests for Staging

- A push to `staging` now waits for the staging service to run the commit, then smoke-tests it. Restyle task branches are compared with `staging` by the change guards and version check (#357). The app is unchanged. Bumped version to 0.7.45.

### 2026-12-31 — Filter Interaction and Accessibility Tests

- Component tests now click the severity, location, date and mode filters and check the filter state that results, and run axe on them (Testing Library and jest-axe, new dev dependencies; #358). The app is unchanged. Bumped version to 0.7.46.

### 2026-12-31 — AppShell and Basemap Tests

- Tests now cover where focus goes when the filter and about panels and dialogs open and close at both layout widths, which basemap the map uses for the theme and satellite settings, and axe on the about and support views (#359). The app is unchanged. Bumped version to 0.7.47.

### 2026-12-31 — One `FilterControls` for Both Filter Panels

- The desktop sidebar and the mobile filter overlay now render the filters through one shared component, `FilterControls` (#360). The app is unchanged. Bumped version to 0.7.48.

### 2026-12-31 — One Source of Severity Colors

- Severity colors and opacities now come only from `lib/crashColors.ts`, and every dot outside the map is one shared `SeverityDot` (#361). The crash popup now follows the accessible colors setting. Dots in the filters and popup now have the map key's sizes (10px to 14px, growing with severity) and the map's opacity, so they look fainter than before; the label beside each still names the level. Bumped version to 0.7.49.

### 2026-12-31 — One `MapControlButton` for the Map's Buttons

- The info, support, accessible colors, filters, tilt and zoom buttons are now one component, `MapControlButton` (#362). The accessible colors and tilt buttons keep one name each ("Accessible colors", "Tilt map") and report on or off with `aria-pressed`, instead of changing their names. Every map button that uses it now has a tooltip with its name. They look as before. Bumped version to 0.7.50.

### 2026-12-31 — Tidy `components/ui/`

- `components/ui/` now holds only shadcn files: CrashMap's toast wrapper moved to `components/app-toaster.tsx` and its color mode button to `components/theme-toggle.tsx`, and the unused `dialog.tsx`, `sheet.tsx` and `input.tsx` are deleted (#363). Each moved file now counts toward coverage and has a render test. The app is unchanged. Bumped version to 0.7.51.

### 2027-01-01 — derailleur Theme and IBM Plex Fonts

- The site now uses derailleur's theme (v0.3.0) in place of the stock neutral one, so colors, corners and type sizes change in both color modes, and IBM Plex Sans and Mono replace Geist (#364). Focus rings are drawn at full strength. Bumped version to 0.7.52.

### 2027-01-01 — Native County and City Selects

- The County and City filters are now the browser's own selects, so a phone opens its own picker (#365). While the lists load, each shows a disabled "Loading…" option in place of the gray placeholder bars. A county or city from a link that isn't in the list now shows by name. Bumped version to 0.7.53.

### 2027-01-01 — Active Filter Tags

- The summary bar shows each active filter as a derailleur tag, a bordered label in IBM Plex Mono, in place of the gray pill (#371). A long filter now wraps inside its tag. Bumped version to 0.7.54.

### 2027-01-01 — Bigger Severity Checkboxes

- The severity filter uses derailleur's checkbox, a browser checkbox in a 44px square, and the whole row toggles it (#369). The four boxes are grouped in a fieldset named Severity. Bumped version to 0.7.55.

### 2027-01-01 — Underlined Links in the About Panel

- Links in the About and Support panels, the "Support this App" link included, are underlined all the time, not only on hover, and the panels' faintest text now uses the full muted color, so it meets 4.5:1 contrast in both color modes (#381). Bumped version to 0.7.56.

### 2027-01-01 — Outlined Dots

- Crash dots have an outline that stands out from the map: the text color on the light and dark maps, white on satellite imagery (#382). It grows in from zoom 8 to 1px at zoom 10. The dots in the filters, map key and popup are outlined too. Bumped version to 0.7.57.

### 2027-01-01 — Crash Details on Their Own

- What the crash popup shows moved into its own component, `CrashDetails`, so the restyled crash card can reuse it (#378). Nothing looks or behaves differently. Bumped version to 0.7.58.

### 2027-01-01 — Mode Is a Select

- The Mode filter is the browser's own select with All, Bicyclist and Pedestrian, in place of the three-button toggle (#366). Bumped version to 0.7.59.

### 2027-01-01 — Map Options Group

- The three map switches are now their own group named "Map options", in place of "Map Controls", which read like the map buttons (#370). They use derailleur's switch, each whole row toggles its switch, and screen readers now read the map-movement hint with its switch. Bumped version to 0.7.60.

### 2027-01-01 — Date Presets Are a Select

- The date presets are now one "Dates" select in place of five buttons, with "Choose dates" to clear the date and "Custom" to show the calendar button (#367). Bumped version to 0.7.61.

### 2027-01-01 — New Severity Colors

- The map dots, filters, map key, popup and sharing card use new standard colors: gray for no injury and a three-step orange ramp for minor, major and fatal, darker for more severe on the light map and lighter for more severe on the dark and satellite maps (#383). "Accessible colors" is unchanged. Bumped version to 0.7.62.

### 2027-01-01 — Date inputs replace the calendar

- Choosing Custom now shows Start date and End date inputs in place of the calendar popover. Typed dates apply once, when focus leaves the two inputs or on Enter
- Invalid dates say why under the field instead of in a toast
- Removed `@daypicker/react` and the `calendar` and `popover` components; added derailleur's `input` (#368)

Bumped version to 0.7.63.

### 2027-01-01 — Bigger buttons

- Every button is at least 44px, using derailleur's `button` (#372)
- The buttons at the top of the map wrap instead of covering each other or a side panel when the map is narrow

Bumped version to 0.7.64.

### 2027-01-01 — One About panel

- About is one panel at every width, using derailleur's `detail-panel`: beside the map on wide screens, a sheet from the bottom on narrow ones, titled "About CrashMap" or "Support CrashMap" (#375)
- Escape closes it beside the map too, and widening the window keeps an open sheet open as the side panel
- "Support this App" and "Back to Info" are at least 44px
- The branch coverage threshold goes up to 82%, and the function and line thresholds to 83%

Bumped version to 0.7.65.

### 2027-01-01 — Tilt button follows the map

- "Tilt map" now shows as pressed whenever the map is tilted, including after clicking a crash or tilting with a gesture, and not pressed once it's flat again (#392)

Bumped version to 0.7.66.

### 2027-01-02 — Satellite opacity note corrected

- The 2026-02-23 "Satellite Map" entry said dot opacity goes down on satellite view. It goes up, by 0.15 today (#399)

### 2027-01-02 — Render listens on every interface

- `render.yaml` sets `HOSTNAME=0.0.0.0` for both services, so a recreated one does not answer 502 as staging did (#397)

Bumped version to 0.7.67.

### 2027-01-02 — Phone filters in a sheet

- Below 768px the filters open in a sheet from the bottom, using derailleur's `detail-panel`, in place of the full-screen overlay (#376)
- Narrowing the window with focus in the filter side panel moves focus to "Open filters"
- If the sheet fails to load, its error message shows and can be closed

Bumped version to 0.7.68.

### 2027-01-02 — Color Mode Toggle

- The map's light/dark button is now derailleur's `color-mode-toggle`: it cycles system, light and dark, so you can go back to following your system (#373)
- After a click it shows the chosen mode for two seconds

Bumped version to 0.7.69.

### 2027-01-02 — Forced colors keep the on and off states

- In a forced colors mode such as Windows high contrast, a pressed map button and a switch that is on now show in the system highlight color, and the severity dots keep their colors (#398)
- The About panel shows its focus there too

Bumped version to 0.7.70.

### 2027-01-02 — Failure messages and the export's pending state

- A failed map and the error page show derailleur's `status-message` as an alert with its retry button (#374)
- While a CSV export runs, its button keeps keyboard focus (`aria-disabled` instead of `disabled`) and another click starts nothing

Bumped version to 0.7.71.

### 2027-01-02 — Filter bar over the map

- From 768px the filters, the crash count and the CSV export are in a bar above the map, using derailleur's `filter-bar`, in place of the right-hand panel (#377)
- The bar is always there, so "Open filters" shows only below 768px, and the summary bar no longer has its own export button

Bumped version to 0.7.72.

### 2027-01-02 — One panel at a time, on the right

- The About panel is on the right of the map from 768px, and only one panel is open at any width (#379)

Bumped version to 0.7.73.

### 2027-01-02 — Crash Details in the Panel

- Crash details open in the panel on the right, a sheet over the bottom half on phones, instead of a popup on the map. The text is normal size and the copy button is 44px (#380)
- The map flies to the crash in what is left of it, and back when the panel closes; Escape closes it at every width, and focus returns to the map
- Bumped version to 0.7.74.

### 2027-01-02 — Restyle Freeze Lifted

- The restyle is released, so `main` takes normal changes again and the freeze is out of `AGENTS.md` and `CONTRIBUTING.md`
- Dependabot version updates are back on
- Bumped version to 0.7.75.

### 2027-01-02 — Focus When Widening

- Widening past 768px with "Open filters" focused moves focus to the map instead of dropping it to the page (#420)
- Bumped version to 0.7.77.

### 2027-01-02 — Crash Panel Across Widths and Errors

- Crossing 768px with crash details open only moves the map's padding, instead of flying back and zooming again (#422)
- The error fallback for crash details tries again when another dot is pressed, and closes on Escape (#422)
- Bumped version to 0.7.78.
