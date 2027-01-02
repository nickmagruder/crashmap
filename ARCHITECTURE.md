# CrashMap — Full-Stack Architecture Guide

> **CrashMap** is a public-facing web application for visualizing crash data involving injuries and fatalities to **bicyclists and pedestrians**. The data is self-collected and stored in a single PostgreSQL table on Render.

## Summary

**CrashMap's** stack — **Next.js + React + Apollo Server + GraphQL + Prisma + PostgreSQL/PostGIS + Mapbox**, all hosted on **Render** — is well-suited for a public-facing bicyclist and pedestrian crash visualization app at your scale (thousands to tens of thousands of rows, low daily traffic). The key principles for your project:

1. **Keep it simple.** A three-tier monolithic deployment — single Next.js app serving both the React frontend and GraphQL API, backed by one PostgreSQL table. No microservices, no Redis, no DataLoader, no complex auth. Add complexity only when measurements justify it.
2. **PostGIS** for spatial queries — essential for mapping crash locations, and it handles your scale trivially.
3. **Mapbox GL JS** with severity-based color and opacity ramp (gray for no injury, then three oranges) makes crash severity instantly readable. Mode is a filter, not a visual distinction on the map.
4. **No server-side cache.** Apollo Client's InMemoryCache holds only the filter options; crash and export queries use `fetchPolicy: 'no-cache'`, because normalizing tens of thousands of records blocked the main thread.
5. **`prisma db pull`** to map your existing schema rather than migrating from scratch — work with the table you have.

## 1. Overall Architecture

### High-Level Architecture Diagram

CrashMap follows a **classic three-tier architecture** (Client → Server → Data) deployed as a single Next.js application on Render. The **client tier** handles rendering and UI state via React, Apollo Client, and Mapbox GL JS. The **server tier** is a GraphQL API (Apollo Server) embedded in a Next.js API route, keeping deployment unified and eliminating cross-origin concerns. The **data tier** is a single PostgreSQL + PostGIS database. Because the entire dataset is small (thousands to tens of thousands of rows in one table), the architecture intentionally avoids microservices, caching layers, and serverless functions in favor of a straightforward monolithic deployment where a persistent Node.js process serves both the frontend and API.

```text
┌─────────────────────────────────────────────────────────────┐
│                        CLIENT TIER                          │
│                                                             │
│   ┌─────────────────────────────────────────────────────┐   │
│   │              Next.js Frontend (React)                │   │
│   │  ┌──────────┐  ┌───────────┐  ┌──────────────────┐  │   │
│   │  │ Map View │  │ Dashboard │  │ Filters/Search   │  │   │
│   │  │(Mapbox   │  │(Recharts  │  │ (shadcn/ui +     │  │   │
│   │  │ GL JS +  │  │ / D3)     │  │  React Context)  │  │   │
│   │  │react-map-│  │ *stretch* │  │                  │  │   │
│   │  │  gl)     │  │ *goal*    │  │                  │  │   │
│   │  └──────────┘  └───────────┘  └──────────────────┘  │   │
│   │                                                      │   │
│   │  Apollo Client  ←→  In-Memory Cache                  │   │
│   └──────────────────────┬──────────────────────────────┘   │
│                          │ GraphQL Queries                   │
└──────────────────────────┼──────────────────────────────────┘
                           │
┌──────────────────────────┼──────────────────────────────────┐
│                     SERVER TIER                              │
│                          │                                   │
│   ┌──────────────────────▼──────────────────────────────┐   │
│   │       Next.js API Route: /api/graphql                │   │
│   │       (Apollo Server)                                │   │
│   │                                                      │   │
│   │  ┌────────────┐  ┌─────────────────────────────┐     │   │
│   │  │ Resolvers  │  │ Depth limit (5) + rate limit │     │   │
│   │  │            │  │ (60 requests/min per IP)     │     │   │
│   │  └──────┬─────┘  └─────────────────────────────┘     │   │
│   │         │                                             │   │
│   │  ┌──────▼──────────────────────┐                      │   │
│   │  │     Prisma ORM              │                      │   │
│   │  │  (Type-safe DB access)      │                      │   │
│   │  └──────────────┬──────────────┘                      │   │
│   └─────────────────┼───────────────────────────────────┘   │
│                     │                                        │
└─────────────────────┼────────────────────────────────────────┘
                      │
┌─────────────────────┼────────────────────────────────────────┐
│                 DATA TIER                                     │
│                     │                                         │
│   ┌─────────────────▼─────────────────┐                      │
│   │  PostgreSQL + PostGIS             │                      │
│   │  - crashdata (single table)       │                      │
│   │  - geospatial index (GIST)        │                      │
│   │  - standard B-tree indexes        │                      │
│   └───────────────────────────────────┘                      │
│                                                               │
└───────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **User Interaction →** React components capture filter selections from the toggle panel (date range, county, city, severity, mode)
2. **GraphQL Query →** Apollo Client sends a query with variables to `/api/graphql`
3. **Limits →** The route applies the rate limit and depth limit before any resolver runs
4. **Resolution →** Apollo Server resolvers call Prisma ORM to build the database query
5. **Database Query →** Prisma generates optimized SQL against the `crashdata` table, with a plain range comparison on `Latitude`/`Longitude` for viewport queries
6. **Response →** Data flows back through resolvers → Apollo Client → React components re-render
7. **Visualization →** Mapbox map renders the crashes as GeoJSON (dashboard charts too, if implemented)

### Component Interaction Details

#### Frontend (React + Next.js)

- **Next.js App Router** serves the page shell; the map and its data load in the browser
- **Apollo Client** runs the GraphQL queries (the API has no mutations)
- **shadcn/ui** provides the component library (Checkbox, Button) styled with Tailwind CSS. Components are copied into the project for full ownership and customization — critical for overlay/sidebar controls that sit on top of the Mapbox canvas.
- **Mapbox GL JS** (via `react-map-gl`) powers the map with WebGL rendering. If the dashboard stretch goal is implemented, Recharts/D3 handle charts.
- **React Context** (`FilterContext`) for filter selections and the satellite and accessible-color preferences; `AppShell` keeps panel state and map tilt in `useState`; `next-themes` handles the theme

#### API Layer (Apollo Server in Next.js)

- Single `/api/graphql` endpoint handles all data queries
- Resolvers are thin and call Prisma directly; there is no service layer
- Since you have a single table, resolvers will be straightforward with no complex joins or N+1 concerns

#### Data Layer (PostgreSQL + PostGIS on Render)

- **PostGIS** extension provides the generated `geom` column and its GIST index, ready for spatial queries (e.g., "all pedestrian crashes within 5km of downtown"); the app doesn't run any yet
- **Prisma ORM** provides type-safe database access. The schema is introspected with `prisma db pull`; Prisma Migrate isn't used
- Single `crashdata` table keeps things simple — at tens of thousands of rows, PostgreSQL handles this comfortably without any caching layer

---

## 2. API Layer Technologies

### Primary Recommendation: Apollo Server with Next.js API Routes

Given your stack (PostgreSQL, TypeScript, React, GraphQL, Next.js), **Apollo Server** integrated into **Next.js API Routes** is the strongest choice. This gives you a unified deployment, TypeScript-native development, and a mature GraphQL ecosystem.

**Why Apollo Server?**

- First-class TypeScript support with automatic type generation via `graphql-codegen`
- Seamless integration with Next.js via the `/app/api/graphql` route handler
- Built-in caching, batching, and performance tracing (Apollo Studio)
- Huge community and ecosystem (DataLoaders, federation support)
- Works naturally with the Apollo Client you'll use on the React frontend

**Alternative Options Considered:**

| Technology                      | Pros                                         | Cons                             | Best For                              |
| ------------------------------- | -------------------------------------------- | -------------------------------- | ------------------------------------- |
| **Apollo Server** (recommended) | Mature ecosystem, great DX, built-in tracing | Heavier bundle than alternatives | Production apps needing observability |
| **Yoga (by The Guild)**         | Lightweight, spec-compliant, plugin system   | Smaller community than Apollo    | Teams wanting minimal footprint       |
| **Pothos + Yoga**               | Code-first schema, excellent TS inference    | Steeper learning curve           | Teams that dislike SDL-first schemas  |
| **tRPC**                        | End-to-end type safety, zero schema          | Not GraphQL (trade-off)          | Teams willing to drop GraphQL         |
| **Hasura**                      | Instant GraphQL from Postgres, subscriptions | Less control over resolver logic | Rapid prototyping, real-time needs    |

---

## 3. Data Model

### Existing PostgreSQL Schema

```sql
CREATE TABLE public.crashdata
(
    "ColliRptNum" text NOT NULL,          -- Collision report number (primary key)
    "Jurisdiction" text,                   -- Reporting jurisdiction
    "StateOrProvinceName" text,            -- State / province
    "RegionName" text,                     -- Region
    "CountyName" text,                     -- County
    "CityName" text,                       -- City
    "FullDate" text,                       -- Date as text (consider casting to DATE for queries)
    "FullTime" text,                       -- Time as text
    "MostSevereInjuryType" text,           -- Injury severity (e.g., "Dead at Scene"); bucketed by the resolver
    "AgeGroup" text,                       -- Age group of involved person
    "InvolvedPersons" smallint,            -- Number of persons involved
    "Latitude" double precision,           -- GPS latitude (used for Mapbox)
    "Longitude" double precision,          -- GPS longitude (used for Mapbox)
    "Mode" text,                           -- "Bicyclist" or "Pedestrian"
    "CrashDate" date,                      -- Proper DATE column derived from FullDate
    geom geometry(Point, 4326)             -- Generated from Longitude/Latitude (stored)
        GENERATED ALWAYS AS (ST_SetSRID(ST_MakePoint("Longitude", "Latitude"), 4326)) STORED,
    PRIMARY KEY ("ColliRptNum")
);
```

### Indexes

These indexes exist in the database and cover the most common CrashMap query patterns — filtering by date, severity, mode, geography, and location name:

```sql
-- Spatial index on the generated geometry column (requires PostGIS)
CREATE INDEX idx_crashdata_geom ON public.crashdata USING GIST (geom);

-- Filter indexes
CREATE INDEX idx_crashdata_date ON public.crashdata ("CrashDate");
CREATE INDEX idx_crashdata_severity ON public.crashdata ("MostSevereInjuryType");
CREATE INDEX idx_crashdata_mode ON public.crashdata ("Mode");
CREATE INDEX idx_crashdata_state ON public.crashdata ("StateOrProvinceName");
CREATE INDEX idx_crashdata_county ON public.crashdata ("CountyName");
CREATE INDEX idx_crashdata_city ON public.crashdata ("CityName");
```

> **Note on date columns:** `FullDate` stores the original ISO 8601 text values (`2025-02-23T00:00:00`). The `CrashDate` column is a proper `DATE` type derived from `FullDate` and should be used for all date-range queries and filtering. An index (`idx_crashdata_date`) exists on `CrashDate`.

### Prisma Model

Map the existing table using Prisma's `@@map` and `@map` to preserve the existing column names while using idiomatic TypeScript property names:

```prisma
// schema.prisma
model CrashData {
  colliRptNum          String                   @id @map("ColliRptNum")
  jurisdiction         String?                  @map("Jurisdiction")
  stateOrProvinceName  String?                  @map("StateOrProvinceName")
  regionName           String?                  @map("RegionName")
  countyName           String?                  @map("CountyName")
  cityName             String?                  @map("CityName")
  fullDate             String?                  @map("FullDate")
  fullTime             String?                  @map("FullTime")
  mostSevereInjuryType String?                  @map("MostSevereInjuryType")
  ageGroup             String?                  @map("AgeGroup")
  involvedPersons      Int?                     @map("InvolvedPersons") @db.SmallInt
  latitude             Float?                   @map("Latitude")
  longitude            Float?                   @map("Longitude")
  mode                 String?                  @map("Mode")
  crashDate            DateTime?                @map("CrashDate") @db.Date
  geom                 Unsupported("geometry")? @default(dbgenerated("st_setsrid(st_makepoint(\"Longitude\", \"Latitude\"), 4326)"))

  @@index([crashDate], map: "idx_crashdata_date")
  @@index([cityName], map: "idx_crashdata_city")
  @@index([countyName], map: "idx_crashdata_county")
  @@index([geom], map: "idx_crashdata_geom", type: Gist)
  @@index([mode], map: "idx_crashdata_mode")
  @@index([mostSevereInjuryType], map: "idx_crashdata_severity")
  @@index([stateOrProvinceName], map: "idx_crashdata_state")
  @@map("crashdata")
}
```

> **Important:** Since this table already exists, use `prisma db pull` to introspect the database rather than `prisma migrate dev` to avoid conflicts. You can then refine the generated model above.

### GraphQL Type

```graphql
type Crash {
  colliRptNum: ID!
  jurisdiction: String
  state: String
  region: String
  county: String
  city: String
  date: String # Original FullDate text
  crashDate: String # Proper DATE column (YYYY-MM-DD)
  time: String
  severity: String # Display bucket: Death | Major Injury | Minor Injury | None
  injuryType: String # Raw MostSevereInjuryType value
  ageGroup: String
  involvedPersons: Int
  latitude: Float
  longitude: Float
  mode: String # "Bicyclist" or "Pedestrian"
}

input CrashFilter {
  severity: [String] # Array for multi-select: ["Death", "Major Injury"]; [] matches nothing, omitted excludes None
  mode: String # "Bicyclist" or "Pedestrian"
  state: String
  county: String
  city: String
  dateFrom: String # e.g., "2023-01-01"
  dateTo: String # e.g., "2025-12-31"
  year: Int # Shortcut: 2024 (alternative to dateFrom/dateTo)
  bbox: BBoxInput # For map viewport queries
  includeNoInjury: Boolean # Default false — opt-in for None/Unknown
}

input BBoxInput {
  minLat: Float!
  minLng: Float!
  maxLat: Float!
  maxLng: Float!
}

type CrashResult {
  items: [Crash!]!
  totalCount: Int!
}

type CrashStats {
  totalCrashes: Int!
  totalFatal: Int!
  byMode: [ModeStat!]!
  bySeverity: [SeverityStat!]!
  byCounty: [CountyStat!]!
}

type Query {
  crashes(filter: CrashFilter, limit: Int = 1000, offset: Int = 0): CrashResult!
  crash(colliRptNum: ID!): Crash
  crashStats(filter: CrashFilter): CrashStats!
  filterOptions: FilterOptions! # See Section 4
}
```

The resolver caps `limit` at 40,000.

---

## 4. MVP Features

### Filters

CrashMap's filters (the bar from 768px, the sheet below it) allow users to narrow the displayed crash data. All filters are combinable (AND logic) and update the map in real time. If the dashboard stretch goal is implemented, filters will update charts simultaneously.

| Filter                | Control Type                          | shadcn/ui Component     | Maps To Column         | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| --------------------- | ------------------------------------- | ----------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Date Range / Year** | Preset dropdown + custom range picker | `NativeSelect`, `Input` | `CrashDate`            | A "Dates" select: Choose dates, then five presets in this order: **90 Days** (max−90d → max), **YTD** (Jan 1 of max's year → max available), **1 Year** (max−365d → max; the first-load default), **Last Year** (previous full calendar year), **3 Years** (max−36mo → max). All but Last Year (based on today's date) end at `dataBounds.maxDate`, so they never exceed available data. Then Custom, which shows Start date and End date inputs below the select (a custom range or an old `year` link reads as Custom). The selected preset survives a URL reload via the named `DatePreset` type in filter state. |
| **State**             | None (fixed)                          | —                       | `StateOrProvinceName`  | Defaults to Washington; there is no dropdown. `?state=none` in the URL shows all states.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| **County**            | Dropdown (single-select)              | `NativeSelect`          | `CountyName`           | Lists every Washington county, independent of City. Disabled while "Update search as map moves" is on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **City**              | Dropdown (single-select)              | `NativeSelect`          | `CityName`             | Lists every Washington city, independent of County. Disabled while "Update search as map moves" is on.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| **Mode**              | Dropdown (single-select)              | `NativeSelect`          | `Mode`                 | Options: Bicyclist / Pedestrian / All. Default: All.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| **Injury Severity**   | Multi-select checkboxes               | `Checkbox` + `Label`    | `MostSevereInjuryType` | Options: Death, Major Injury, Minor Injury, None. Default: Death + Major + Minor (None hidden by default but can be toggled on). UI displays 4 buckets; resolver maps each to its constituent raw DB values (see Map Icon Design below).                                                                                                                                                                                                                                                                                                                                                                             |

**County and City** are the browser's own selects, so a phone opens its own picker, and each shows a disabled "Loading…" option until its list arrives. They are independent of each other: choosing one doesn't narrow the other's list, so a pair that doesn't overlap matches nothing (a toast says so). Both lists come from the metadata view below.

### Filter Metadata View

A materialized view of distinct values populates the filter dropdowns without scanning the full `crashdata` table on every load:

```sql
CREATE MATERIALIZED VIEW filter_metadata AS
SELECT DISTINCT
    "StateOrProvinceName" AS state,
    "CountyName" AS county,
    "CityName" AS city
FROM public.crashdata
WHERE "StateOrProvinceName" IS NOT NULL
ORDER BY state, county, city;

-- Distinct years, for filterOptions.years (the UI has no year dropdown)
CREATE MATERIALIZED VIEW available_years AS
SELECT DISTINCT
    EXTRACT(YEAR FROM "CrashDate")::int AS year
FROM public.crashdata
WHERE "CrashDate" IS NOT NULL
ORDER BY year DESC;

-- Refresh after data imports
REFRESH MATERIALIZED VIEW filter_metadata;
REFRESH MATERIALIZED VIEW available_years;
```

The `filterOptions` query serves them:

```graphql
type FilterOptions {
  states: [String!]!
  counties(state: String): [String!]!
  cities(state: String, county: String): [String!]!
  years: [Int!]!
  severities: [String!]!
  modes: [String!]!
  minDate: String # earliest CrashDate in DB (YYYY-MM-DD); used for date range validation
  maxDate: String # latest CrashDate in DB (YYYY-MM-DD); used for date range validation
}

type Query {
  filterOptions: FilterOptions!
  # ... existing queries
}
```

### Map Icon Design

Crash points use a **severity-based color and opacity gradient** on the Mapbox circle layers. Bicyclist and pedestrian crashes look the same on the map.

| Severity Bucket  | Raw DB Values                                          | Light basemap | Dark and satellite | Accessible (Paul Tol Muted) | Opacity | Size (base) | Default Visibility   |
| ---------------- | ------------------------------------------------------ | ------------- | ------------------ | --------------------------- | ------- | ----------- | -------------------- |
| **Death**        | "Dead at Scene", "Died in Hospital", "Dead on Arrival" | `#7a1308`     | `#ffc2a1`          | Indigo (`#332288`)          | ~85%    | 8px         | ✅ Shown             |
| **Major Injury** | "Suspected Serious Injury"                             | `#c4471c`     | `#e2703f`          | Rose (`#CC6677`)            | ~70%    | 7px         | ✅ Shown             |
| **Minor Injury** | "Suspected Minor Injury", "Possible Injury"            | `#f08a4b`     | `#a8462a`          | Tan (`#DDCC77`)             | ~55%    | 6px         | ✅ Shown             |
| **None**         | "No Apparent Injury", "Unknown"                        | `#6b7280`     | `#9ca3af`          | Teal (`#44AA99`)            | ~50%    | 5px         | ❌ Hidden by default |

The standard fills are `--level-none` and `--level-1` to `--level-3` from `app/globals.css`, repeated in `lib/crashColors.ts` because Mapbox can't read CSS variables; a test keeps the two the same (#383). The three injury levels ramp away from the basemap, dark on light and light on dark, and no injury is a neutral gray. Satellite imagery takes the dark fills. That includes satellite in light color mode, where the panel dots on a light background run from a darkest Minor to a palest Death; their outline, size and label still tell them apart.

The accessible palette is toggled via an Eye button in the top-right controls bar (also a Switch under Map options in the filters). The Paul Tol Muted scheme is distinguishable under all forms of color vision deficiency (protanopia, deuteranopia, tritanopia). Severity colors, opacities and outlines live only in `lib/crashColors.ts` (`severityMarks(basemap, accessible)`), which `CrashLayer.tsx` reads for the map. The basemap is `light`, `dark` or `satellite`, from `useBasemap()` (`lib/useBasemap.ts`). Every dot outside the map is a `SeverityDot` (`components/map/SeverityDot.tsx`), used by `SeverityFilter.tsx`, the map key in `InfoPanelContent.tsx` and `CrashDetails.tsx`: the map's fill and opacity, following the accessible setting, a 1px outline in the page's `--foreground` (not the map's white on satellite, which would vanish on a light panel; in forced colors the dot keeps its fill and the outline is `CanvasText`, as on the popup's gray dot), and a size that grows with severity (None 10px, Minor 11px, Major 12px, Death 14px). A Switch (`components/ui/switch.tsx`) sets its own system colors in forced colors, `Highlight` when on, so on and off stay apart. The popup shows a gray dot for a severity that is none of the four. That gray (`#999`) is close to the gray for None; the severity is written beside it. The sharing card (`app/opengraph-image.tsx`) always uses the dark basemap's standard fills at full opacity.

#### Contrast (checked 2027-01-01, #199, #382, #383)

WCAG 2.1 SC 1.4.11 asks for 3:1 between a meaningful graphic and what's next to it. The ratios below compare each dot's color, blended at its layer opacity, with the base map's land color (`light-v11` `hsl(220, 3%, 99%)`; `dark-v11` `hsl(0, 0%, 16%)`). The ratio at full opacity is in brackets. Satellite imagery varies too much to measure.

| Bucket       | Standard, light | Standard, dark | Accessible, light | Accessible, dark |
| ------------ | --------------- | -------------- | ----------------- | ---------------- |
| Death        | 7.54 (10.64)    | 7.18 (9.34)    | 7.82 (11.87)      | 1.15 (1.20)      |
| Major Injury | 2.95 (4.80)     | 2.97 (4.59)    | 2.37 (3.57)       | 2.65 (3.97)      |
| Minor Injury | 1.62 (2.43)     | 1.59 (2.48)    | 1.28 (1.58)       | 3.80 (8.99)      |
| None         | 1.96 (4.72)     | 2.53 (5.73)    | 1.62 (2.75)       | 2.35 (5.17)      |

**Why some fills stay below 3:1:** fill color and opacity rank severity, and the outline, not the fill, is what separates a dot from the map. Size also encodes severity, and the popup and filters name the level, so color isn't the only cue (SC 1.4.1).

**Outline (#382):** from zoom 10 every dot has a 1px opaque outline, `#101617` on light, `#dfe6e6` on dark and white on satellite. Computed from the style colors it is 17.8:1 against light land (13.2:1 on water) and 11.5:1 against dark land (13.0:1 on water). A 1px line is anti-aliased, so sampled from the rendered map the lowest ratios were 5.96 (light) and 5.77 (dark), apart from one overlapping pair of dots on the flat background at zoom 10.25 (1.91 and 2.26). It grows from nothing at zoom 8, so below zoom 10 a dot may not reach 3:1. On satellite imagery the sampled minimum was 1.81, over pale ground; [crashmap#404](https://github.com/nickmagruder/crashmap/pull/404#issuecomment-8298906172) has the full results.

#### Telling the levels apart (sampled 2027-01-01, #383)

The standard fills as they rendered on the light and dark basemaps, opacity included, then run through protanopia, deuteranopia and tritanopia simulation (Machado 2009, full severity):

| Basemap | None      | Minor     | Major     | Death     |
| ------- | --------- | --------- | --------- | --------- |
| Light   | `#b4b8bf` | `#f7bf9c` | `#d67f61` | `#8c342b` |
| Dark    | `#6c6f75` | `#784233` | `#b0603e` | `#e1ad91` |

The dots sampled on the dark map sat on streets (`road-simple`, `hsl(0, 0%, 24%)`, about `#3d3d3d`), where crashes are, not on the land color the contrast table uses, so the dark samples are a little lighter than a blend over land. Against that road color the dark fills are 5.54:1 (Death), 2.40:1 (Major), 1.36:1 (Minor) and 2.18:1 (None), and the outline is 8.6:1.

![The four level colors on the light and dark basemaps, as seen with typical vision, protanopia, deuteranopia and tritanopia](docs/color-checks/level-colors.svg)

CIEDE2000 difference for every pair (higher is easier to tell apart; the lowest is 13.6):

| Basemap, vision     | None / Minor | None / Major | None / Death | Minor / Major | Minor / Death | Major / Death |
| ------------------- | ------------ | ------------ | ------------ | ------------- | ------------- | ------------- |
| Light, normal       | 22.8         | 27.9         | 46.5         | 17.0          | 44.5          | 27.8          |
| Light, protanopia   | 19.7         | 24.9         | 48.1         | 17.1          | 47.9          | 26.4          |
| Light, deuteranopia | 22.8         | 25.6         | 41.4         | 14.0          | 40.2          | 27.3          |
| Light, tritanopia   | 22.8         | 24.6         | 45.0         | 16.3          | 43.1          | 27.1          |
| Dark, normal        | 24.8         | 25.9         | 32.1         | 15.2          | 39.0          | 22.9          |
| Dark, protanopia    | 20.6         | 21.6         | 28.7         | 13.6          | 40.8          | 24.9          |
| Dark, deuteranopia  | 21.5         | 25.4         | 32.6         | 16.0          | 37.3          | 20.9          |
| Dark, tritanopia    | 24.7         | 23.0         | 32.9         | 14.4          | 38.7          | 22.8          |

**Mapbox implementation:** `CrashLayer.tsx` renders one GeoJSON source with four circle layers, one per bucket, stacked so the most severe is painted on top: `crashes-none`, `crashes-minor`, `crashes-major`, `crashes-death`. Each layer has the same shape:

```tsx
<Layer
  id="crashes-death"
  type="circle"
  filter={['==', ['get', 'severity'], 'Death']}
  paint={{
    'circle-color': fill['Death'], // from lib/crashColors.ts
    'circle-opacity': 0.85, // 0.15 higher on satellite imagery
    'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 2.5, 10, 8, 15, 18],
    'circle-stroke-color': outline, // always fully opaque
    'circle-stroke-opacity': 1,
    'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 8, 0, 10, 1],
  }}
/>
```

| Layer          | Radius at zoom 5 / 10 / 15 | Opacity |
| -------------- | -------------------------- | ------- |
| Death          | 2.5 / 8 / 18 px            | 0.85    |
| Major Injury   | 2 / 7 / 15 px              | 0.7     |
| Minor Injury   | 1.5 / 6 / 12 px            | 0.55    |
| None / Unknown | 1 / 5 / 9 px               | 0.5     |

The map's query lists the checked severities, so None/Unknown crashes aren't fetched unless that box is checked; there is no layer filter for it.

> **Zoom-level scaling:** The `interpolate` expression smoothly scales circle radius between zoom stops, so icons grow continuously as the user zooms in, not in abrupt jumps.
>
> **Severity sizing rationale:** Larger circles for more severe crashes ensures that fatalities remain visually prominent even in dense clusters, while minor injuries recede. Combined with the color/opacity gradient, this creates a clear visual hierarchy: deaths are large, opaque, and furthest from the basemap's tone; minor injuries are small, closer to it, and semi-transparent.

### Map Auto-Zoom on Geographic Filter Change

When the County or City filter changes, or the URL sets a state, the map animates to frame all crashes matching that selection. The first load counts as a change too, because the state starts as Washington, and clearing County or City zooms back out to all matching crashes. This is off while "Update search as map moves" is on. Non-geographic filter changes (severity, mode, date) do not trigger auto-zoom — the user may have manually panned and their viewport should be respected.

**Implementation:** Entirely client-side in `CrashLayer.tsx` using existing crash coordinate data. No new GraphQL query needed.

**Trigger logic — two-ref pattern:**

- `prevGeoRef` tracks previous values of `filterState.state/county/city`
- `zoomPendingRef` is a boolean flag set when a geo filter change is detected

Effect 1 watches `filterState.state/county/city`. If any value changed, it updates `prevGeoRef` and sets `zoomPendingRef = true` (or `false` if all three were cleared).

Effect 2 watches `data` and `loading`. When a query completes (`loading = false`), if `zoomPendingRef` is true, it calculates bounds from the new crash data and calls `map.fitBounds()`.

This two-effect split is necessary because the geo filter change and the data arrival happen at different React render cycles. Setting the flag in Effect 1 ensures Effect 2 can distinguish a geo-triggered refetch from a non-geo-triggered one.

**Mapbox calls:**

```ts
// Multiple crashes: animate to bounds with padding
map.fitBounds(
  [
    [minLng, minLat],
    [maxLng, maxLat],
  ],
  { padding: 80, duration: 800, maxZoom: 14 }
)

// Single crash: fly to point at fixed zoom
map.flyTo({ center: [lng, lat], zoom: 13, duration: 800 })
```

**Edge cases:**

| Situation                                         | Behavior                                         |
| ------------------------------------------------- | ------------------------------------------------ |
| 0 crashes match filter                            | No zoom (guard exits early)                      |
| 1 crash matches                                   | `flyTo` at zoom 13                               |
| Many crashes across a wide area                   | `fitBounds` with 80px padding, capped at zoom 14 |
| State, county and city all null (`?state=none`)   | Pending flag set false; no zoom                  |
| Severity/mode/date change while geo filter active | No re-zoom                                       |

### UI Layout — Mobile-First, Full-Viewport Map

CrashMap uses a **mobile-first** design where the map is always the primary element, filling the entire viewport. Filters and controls are secondary and toggle in/out to maximize map real estate.

**Mobile (< 768px):**

```text
┌──────────────────────────┐
│ (i) (♥)    (eye) (◐) (☰) │  ← Info and Support left; palette,
│                          │    theme and filters right
│                          │
│      Full-Viewport Map   │
│                          │
│ (tilt)                   │
│ (+) (−)                  │  ← Map controls, bottom left
│  ┌────────────────────┐  │
│  │ Summary Bar        │  │  ← Active filter badges
│  └────────────────────┘  │
└──────────────────────────┘
```

The filter button opens a sheet from the bottom (`FilterSheet`). The about and support buttons open a sheet from the bottom (`InfoPanel`).

**Desktop (≥ 768px):** the filters are in a bar above the map, and the About panel is open by default, on the right.

```text
┌──────────────────────────────────────┬──────────────┐
│ Filter bar: count, filters, export   │ About panel  │
├──────────────────────────────────────┤              │
│ (ℹ) (♥)               Map controls   │              │
│                                      │              │
│              Map (resized)           │              │
│                                      │              │
│ (tilt) (+) (−)       [Summary Bar]   │              │
└──────────────────────────────────────┴──────────────┘
```

One panel is open at a time at every width: opening another replaces it.

**Implementation notes:**

- The page is one viewport tall and never scrolls; the panels scroll internally. The desktop panels are flex siblings of the map, so one opening, closing or finishing loading resizes it; a `ResizeObserver` in `MapContainer` then calls `map.resize()`.
- **Desktop:** `FiltersBar` (derailleur's `FilterBar`) sits above the map and wraps; it is capped at half the height and scrolls past that. `InfoPanel` is derailleur's `DetailPanel`: a flex column from 768px and a modal sheet below it. The sheet never opens by itself.
- **Mobile sheets:** the filters and About are derailleur's `DetailPanel`, a Radix dialog below 768px. Focus moves to the close button on open, stays inside while open and returns to the trigger on close; Escape closes them.
- Filters apply as soon as they change; there is no Apply button.
- The **summary bar** shows the active filters as derailleur's `Tag`s. The crash count is in the filter bar, or at the top of the filter sheet.
- Zoom and tilt are custom `Button`s in place of Mapbox's `NavigationControl`.

**Responsive breakpoints:**

| Breakpoint               | Layout                                       | Filter Panel          |
| ------------------------ | -------------------------------------------- | --------------------- |
| < 768px (mobile)         | Full-viewport map, floating overlay controls | Sheet from the bottom |
| ≥ 768px (tablet/desktop) | Full-viewport map under a filter bar         | Bar above the map     |

---

## 5. Scalability & Performance

> **Context:** The dataset is about 38,000 rows (November 2026) in a single table. Daily active users will be low. This is a comfortable scale for PostgreSQL — the focus should be on clean indexes and efficient queries, not heavy caching infrastructure.

### Query Efficiency

- **PostGIS GIST Indexes:** The generated `geom` column has a GIST index for spatial queries, but the app doesn't use it yet: the viewport filter compares `Latitude` and `Longitude` directly. See Section 3 for all indexes.

- **Single Table = Simple Queries:** With one table and no joins, you avoid N+1 problems entirely. No DataLoader needed. Prisma's generated SQL will be straightforward `SELECT ... WHERE` with filters.

- **Offset-Based Pagination is Fine:** At tens of thousands of rows, simple `LIMIT`/`OFFSET` pagination works well. Cursor-based pagination is an optimization you can add later if the dataset grows significantly.

  ```graphql
  type Query {
    crashes(filter: CrashFilter, limit: Int = 1000, offset: Int = 0): CrashResult!
  }

  type CrashResult {
    items: [Crash!]!
    totalCount: Int!
  }
  ```

- **Query limits:** `limit` is capped at 40,000, and the route enforces a query depth of 5, one response name per field in an operation, documents of at most 1,000 tokens, operations of at most 1,000 selections with fragments expanded, and 60 requests per minute per IP. There is no query-complexity analysis.

### Caching Strategy

At your scale, you don't need Redis or a multi-tier caching setup. Keep it simple:

| Layer        | Technology                      | What to Cache      | Notes                                   |
| ------------ | ------------------------------- | ------------------ | --------------------------------------- |
| **Client**   | Apollo Client InMemoryCache     | Filter options     | Crash and export queries are `no-cache` |
| **CDN/Edge** | Render's built-in CDN           | Static assets      | Provided by Render                      |
| **Database** | Standard PostgreSQL query cache | Recent query plans | Built-in, no configuration needed       |

**When to add more caching:** If you notice specific aggregation queries (e.g., dashboard summary stats) taking >500ms, create a PostgreSQL **materialized view** for those aggregations:

```sql
-- Only add this if/when dashboard queries become slow
CREATE MATERIALIZED VIEW crash_monthly_summary AS
SELECT
  TO_CHAR("CrashDate", 'YYYY-MM') AS month,
  "MostSevereInjuryType" AS severity,
  "Mode" AS mode,
  "CountyName" AS county,
  COUNT(*) AS total_crashes
FROM public.crashdata
GROUP BY 1, 2, 3, 4;

-- Refresh after data imports
REFRESH MATERIALIZED VIEW crash_monthly_summary;
```

**You do NOT need Redis, CDN query caching, or connection pooling (PgBouncer) at this scale.** These are optimizations for high-traffic apps with millions of rows. Add them only if concrete performance measurements justify it.

### Mapbox Performance Optimization

Even with tens of thousands of points, Mapbox GL JS handles rendering well thanks to WebGL. Key optimizations:

- **Full dataset as GeoJSON:** every matching crash (up to the 40,000 cap) loads at once and Mapbox draws it client-side. There is no clustering, heatmap or zoom-based layer switching.
- **Viewport queries (optional):** "Update search as map moves" adds `bbox` to the `crashes` filter and refetches as the map moves, with a 5% buffer around the viewport.
- **Vector Tiles: Not Needed Yet.** Tools like `tippecanoe` and Mapbox Tiling Service are for datasets with hundreds of thousands to millions of points. You won't need them at your current scale.

---

## 6. Security Best Practices

### Authentication & Authorization

The app has no accounts, admin interface or API keys:

- **Public read access:** All crash data queries are open — no login required to view the map
- **No writes:** The API has no mutations; data is imported directly into the database (see `data-pipeline.md`)

### Data Protection

- **Input Validation:** The GraphQL schema checks argument types; there is no separate validation library
- **Rate Limiting:** `lib/rate-limit.ts`, an in-memory limiter of 60 requests per minute per IP
- **SQL Injection Prevention:** Prisma parameterizes all queries. The few raw queries (`filterOptions`) use `$queryRaw` tagged templates, which are parameterized too; never build SQL from strings
- **Query Depth Limiting:** 5 levels, set in `app/api/graphql/route.ts`

### Compliance Considerations

Since this is your own collected data (not sourced from a third-party API with usage restrictions):

- **PII Handling:** Your current schema does not include victim names or addresses, which is good for a public-facing app. The `AgeGroup` field (rather than exact age) is already appropriately anonymized. If you later add fields with PII, exclude them from the public GraphQL schema.
- **Data Accuracy Disclaimer:** Public-facing crash data apps should include a disclaimer about data accuracy, completeness, and intended use — especially important when the data represents injuries and fatalities.
- **Sensitive Content:** Since this data involves injuries and deaths to vulnerable road users (bicyclists and pedestrians), consider adding contextual resources (e.g., links to pedestrian/bicycle safety organizations) alongside the data.
- **Accessibility:** As a public app, aim for WCAG 2.1 AA compliance — this is especially important for safety-related data tools.

### Mapbox-Specific Security

- **Token Scoping:** Create a separate Mapbox access token for your frontend with restricted scopes (only `styles:read`, `fonts:read`, `datasets:read`). Never use your secret admin token client-side.
- **URL Restrictions:** In the Mapbox dashboard, restrict your public token to `crashmap.io` (and your Render subdomain for staging) to prevent unauthorized usage.
- **Usage Monitoring:** Set up Mapbox usage alerts to detect token abuse or unexpected spikes that could inflate costs.
- **Token Rotation:** Store the token as `NEXT_PUBLIC_MAPBOX_TOKEN` in environment variables. Rotate periodically and after any suspected leak.

### Infrastructure Security

- Store secrets in environment variables managed by Render, and GitHub secrets for CI
- Enable PostgreSQL SSL connections (`sslmode=require`)
- `next.config.ts` sets the Content Security Policy (see Section 11), `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` and `Permissions-Policy` on every route, and `Strict-Transport-Security` outside development
- Dependabot, dependency review, CodeQL and OpenSSF Scorecard run on GitHub; a pre-commit hook runs gitleaks

---

## 7. Potential Challenges

### Development Challenges

| Challenge                                        | Mitigation                                                                                                                       |
| ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| **GraphQL schema design for geospatial data**    | Coordinates are plain `Float` fields; the client builds the GeoJSON.                                                             |
| **N+1 query problems**                           | Not a concern with a single table. If you later add related tables (vehicles, injuries), adopt DataLoader at that point.         |
| **Rendering tens of thousands of points on map** | Mapbox GL JS handles this natively with WebGL. Clustering, vector tiles and server-side clustering are not needed at this scale. |
| **TypeScript type synchronization**              | `graphql-codegen` generates types from the schema; CI fails if they drift.                                                       |
| **Schema evolution without breaking clients**    | Follow GraphQL deprecation patterns; never remove fields — deprecate then remove after migration window.                         |

### Deployment Challenges

| Challenge                             | Mitigation                                                                                                                   |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **PostGIS on managed hosting**        | Render's PostgreSQL supports it once `CREATE EXTENSION postgis;` has been run.                                               |
| **Cold starts**                       | Not an issue — paid web service instance types don't spin down (the free type does).                                         |
| **Database migrations in production** | No Prisma Migrate: apply the SQL by hand, then run `prisma db pull` and `prisma generate`.                                   |
| **CORS and API security**             | The route allows `https://crashmap.io`, `https://crashmap.onrender.com` and `http://localhost:3000`. There are no mutations. |

### Render-Specific Considerations

The web service runs on a **paid instance type**, with the **Basic PostgreSQL plan** (5GB storage). Here are platform-specific notes:

**Advantages of all-on-Render:**

- **No spin-down:** The web service's paid instance type keeps it running 24/7 — no cold starts, no UptimeRobot hacks needed. This comes from the instance type, not the workspace plan. It eliminates the biggest UX problem low-traffic apps face on Render.
- **Persistent database:** Basic plan with 5GB storage has no expiration. At your data scale (tens of thousands of rows with text and coordinate fields), 5GB is more than sufficient — you'd need hundreds of thousands of rows before storage becomes a concern. Back up regularly with `pg_dump` as standard practice.
- **Internal networking:** Render services in the same region can communicate over a private network, meaning your Next.js app connects to PostgreSQL with minimal latency and no public internet exposure. Use the internal database URL, whose hostname is the bare database ID (`postgresql://...@dpg-xxx-a/...`), rather than the external one (`dpg-xxx-a.oregon-postgres.render.com`). Private network traffic also doesn't count against bandwidth.
- **Simplified deployment:** One platform for all services, one dashboard to monitor, one billing account. Render's own auto-deploy is off (`autoDeploy: false`); see Deployment pipeline below.
- **Environment variable management:** Render's environment groups let you share variables (like `DATABASE_URL`) across services.

**Potential issues to watch for:**

| Issue                            | Details                                                                                                                                                                                               | Mitigation                                                                                                                                 |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| **PostGIS availability**         | Render's managed PostgreSQL supports PostGIS, but you need to manually enable it: `CREATE EXTENSION postgis;` via a direct connection. Verify this works early in Phase 1.                            | Test PostGIS immediately after provisioning the database.                                                                                  |
| **No edge/serverless functions** | Unlike Vercel, Render runs your Next.js app as a standard Node.js server, not serverless. This actually _helps_ you — persistent database connections, no Prisma serverless overhead, no cold starts. | `next.config.ts` sets `output: 'standalone'`, run by Render's native Node runtime (`runtime: node`, no Docker).                            |
| **Build times**                  | Next.js + Prisma generate + codegen can be slow.                                                                                                                                                      | Cache `node_modules` and Prisma client in Render's build settings. Use `npm ci` instead of `npm install`.                                  |
| **No built-in analytics**        | Render doesn't include web analytics like Vercel Analytics.                                                                                                                                           | Add Plausible, Fathom, or a self-hosted analytics solution. Or just rely on Lighthouse CI in your CI/CD pipeline for performance tracking. |

### Deployment pipeline

Every push, on any branch, runs the `check` job: lint, knip, change guards, version check, format check, typecheck, tests with coverage thresholds, codegen drift and build. The change guards and version check compare with `GUARDS_BASE`: `staging` on `restyle/*` branches and on `staging` itself, otherwise `main`. A push to either of those two long-lived branches only warns from the guards and skips the version check. A push to `main` runs `check` again, then:

1. `deploy` calls Render's deploy hook.
2. `wait-for-deploy` polls `/api/health` until it reports the pushed commit or a newer one.
3. `lighthouse` audits the live site.
4. `smoke` runs the Playwright tests in `smoke/` against it, even if Lighthouse failed.

`render.yaml` also defines a staging service for the `staging` branch (the restyle branch, see "Restyle freeze" in `AGENTS.md`), which Render deploys by itself on every push. A push to `staging` runs `check`, then:

1. `wait-for-staging` polls `https://crashmap-staging.onrender.com/api/health` as `wait-for-deploy` does.
2. `smoke-staging` runs the smoke tests with `SMOKE_URL` set to staging, where they require the `noindex` tag that production must not have.

No staging job calls a deploy hook or reads a secret.

### Testing Challenges

| Challenge                          | Mitigation                                                                                           |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------- |
| **Testing GraphQL resolvers**      | Vitest runs them through Apollo Server's `executeOperation` with a mocked Prisma client.             |
| **Geospatial query testing**       | None yet; the app runs no PostGIS queries.                                                           |
| **Performance regression testing** | Lighthouse CI after each deploy; no load testing.                                                    |
| **Visual regression testing**      | None. The post-deploy Playwright smoke tests check that the map renders and the page doesn't scroll. |

## 8. Recommended Tools & Resources

### Core Stack Libraries

| Purpose         | Library                           | Why                                                                                         |
| --------------- | --------------------------------- | ------------------------------------------------------------------------------------------- |
| GraphQL Server  | `@apollo/server`                  | Mature, well-documented, great tracing                                                      |
| ORM             | `prisma`                          | Type-safe, introspects the existing table                                                   |
| GraphQL Client  | `@apollo/client`                  | React hooks, Next.js integration                                                            |
| Type Generation | `@graphql-codegen/cli`            | Keeps types in sync                                                                         |
| UI Components   | `shadcn/ui` (Radix UI + Tailwind) | Copy-paste ownership, fully customizable, built-in dark mode theming, same author as `vaul` |
| CSS Framework   | `tailwindcss`                     | Utility-first, pairs with shadcn/ui, built into Next.js scaffolding                         |

### Visualization Libraries

| Purpose                        | Library                               | Why                                                     |
| ------------------------------ | ------------------------------------- | ------------------------------------------------------- |
| Maps                           | `react-map-gl` (Mapbox GL JS wrapper) | Your chosen map platform; React-friendly, WebGL-powered |
| Charts (stretch goal)          | `recharts` or `@visx/visx`            | React-native, composable                                |
| Advanced Charts (stretch goal) | `d3`                                  | Maximum flexibility for custom viz                      |

### Development & DevOps

| Purpose        | Tool                                                                                 |
| -------------- | ------------------------------------------------------------------------------------ |
| Local DB       | Docker + `postgis/postgis` image                                                     |
| API Playground | Apollo Sandbox (built into Apollo Server)                                            |
| Error Tracking | Sentry                                                                               |
| CI/CD          | GitHub Actions                                                                       |
| Hosting        | Render (app + database — all on one platform)                                        |
| Monitoring     | Sentry (errors) + Lighthouse CI (web vitals) + Better Stack (infrastructure metrics) |

### Documentation & Learning

- [shadcn/ui Docs](https://ui.shadcn.com/) — component catalog, theming, and dark mode setup
- [Mapbox GL JS Docs](https://docs.mapbox.com/mapbox-gl-js/)
- [react-map-gl Docs](https://visgl.github.io/react-map-gl/)
- [Mapbox Examples Gallery](https://docs.mapbox.com/mapbox-gl-js/examples/) — especially clustering, heatmaps, and data-driven styling
- [Apollo Server Docs](https://www.apollographql.com/docs/apollo-server/)
- [Prisma Docs](https://www.prisma.io/docs)
- [PostGIS Docs](https://postgis.net/documentation/)
- [Next.js App Router Docs](https://nextjs.org/docs/app)
- [GraphQL Best Practices](https://graphql.org/learn/best-practices/)

---

## 9. Evaluating Architecture Effectiveness

### Key Metrics to Track

| Metric                                | Target                                                      | Tool                      |
| ------------------------------------- | ----------------------------------------------------------- | ------------------------- |
| **GraphQL query response time (p95)** | < 200ms for filtered queries, < 500ms for full aggregations | Sentry traces             |
| **Time to Interactive (TTI)**         | < 3s on 3G                                                  | Lighthouse CI             |
| **Largest Contentful Paint (LCP)**    | < 2.5s                                                      | Web Vitals                |
| **Map initial render**                | < 2s with full dataset loaded                               | Browser performance marks |
| **Error rate**                        | < 0.1%                                                      | Sentry                    |
| **CPU / memory / uptime**             | CPU < 80% sustained; uptime > 99.9%                         | Better Stack              |

### Evaluation Cadence

Given low daily traffic, a lightweight evaluation approach is appropriate:

- **After deployment:** Run Lighthouse, test all filters, verify map rendering with full dataset
- **Monthly:** Check Sentry for errors, review Better Stack metrics dashboard for CPU/memory trends, run Lighthouse for any performance regressions
- **After data imports:** Verify query performance hasn't degraded as the dataset grows; check Better Stack for memory spikes during import

### User Feedback Loop

- Embed a lightweight feedback widget (e.g., "Was this data helpful?" with thumbs up/down)
- Track feature usage with analytics (which filters are most used, which views are popular)
- Conduct usability testing with target users after Phase 3
- Monitor search/filter patterns to inform data model and index optimization

---

## 10. Stretch Goals

### Dashboard Charts

Add a data dashboard alongside the map (accessible via a tab or toggle in the sidebar) with summary visualizations built in Recharts or D3:

- Crashes over time (line chart, grouped by mode)
- Severity distribution (bar chart)
- Bicyclist vs. pedestrian breakdown (donut/pie chart)
- Crashes by county or city (horizontal bar)
- Age group distribution (bar chart)

All charts should respond to the same active filters as the map, powered by the `crashStats` GraphQL query. On desktop, charts can live in the sidebar below the filters or in a dedicated tab. On mobile, charts would display in a scrollable section within the filter sheet.

**Libraries:** Use `recharts` for standard chart types (bar, line, pie) — it's React-native and composable. Reach for `d3` only if you need highly custom visualizations. Both are listed in the tools section (Section 8).

### Mobile Bottom Sheet

The MVP uses a full-screen overlay for the mobile filter panel (~1 day to implement). A **bottom sheet** (like Google Maps or Uber) is a significant UX upgrade for a map-centric app — users can peek at filters without losing map context — but adds meaningful complexity (~3–5 days).

**What makes it harder than a full-screen overlay:**

- Drag gesture handling with momentum and velocity-based snap decisions
- Multiple snap points (peek/summary → half-open → fully expanded)
- Scroll locking: the sheet content needs to scroll internally when fully expanded, but drag-to-dismiss when at scroll top
- Touch event coordination with Mapbox — preventing sheet drags from accidentally panning the map
- Tuning the snap-point thresholds so the interaction feels natural

**Library options:**

| Approach                                            | Bundle Size                      | Effort   | Notes                                                                                                                                                                                                                 |
| --------------------------------------------------- | -------------------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`vaul`** or **`react-modal-sheet`** (recommended) | ~5–10KB (built on framer-motion) | 1–2 days | Purpose-built bottom sheet components. Handle snap points, drag gestures, scroll locking, and accessibility out of the box. `vaul` is by the shadcn/ui author. Best path to ship fast.                                |
| **framer-motion**                                   | ~30–40KB gzipped                 | 3–4 days | Built-in `useDragControls` and `dragConstraints` get you 80% of the way. Declarative, React-idiomatic API. Larger bundle but your app already loads Mapbox (~200KB+), so the relative impact is small.                |
| **react-spring + @use-gesture/react**               | ~15KB gzipped                    | 4–5 days | Lighter bundle, more imperative. Spring physics can feel more polished for gesture-driven interactions, but you wire up snap-point logic and drag handling manually. Better fine-grained control, more code to write. |

**Recommendation:** Use **`vaul`** or **`react-modal-sheet`** — they're literally built for this use case and eliminate the gesture plumbing. If you need custom behavior beyond what they offer, drop down to framer-motion. Only reach for react-spring if bundle size is a hard constraint or you want maximum control over the physics feel.

### Screen Reader Navigation

#### Concept

- To be able to navigate the map using a screen reader using directional commands.
- Broadly, the user will give an address, city, or city and neighborhood. Using an AI tool, a description of the location will be read. They will then will be able to navigate the map with arrow keys or "move north, move east, move west, move south" commands. With each movement, the next closest crash/neighborhood/city will be selected, the movement to the new location is described (how far, direction), an AI description of the streetscape is read, and the full details of that crash/neighborhood/city will be read. Further directional commands can be given, or an options menu can be opened. If options selected, the user can change mode (crash/neighborhood/city) or adjust filters, etc. Streetscape description can be turned on or off, or switched between detailed and brief descriptions.

- Example Detailed prompt: For the purposes of describing a streetscape for a blind person, using online searches and street view tools: describe in a few sentences: the corner of Pine St and Boren St, Capitol Hill, Seattle, WA.
- Example Brief prompt: For the purposes of describing a streetscape for a blind person, using online searches and street view tools: very quickly describe in one or two sentences: the corner of Pine St and Boren St, Capitol Hill, Seattle, WA.
- Possible travel prompt:For the purposes of describing in-detail a hypothetical journey on foot for a blind person, using online searches and street view tools: describe in a few sentences: travel from Location 1 to Location 2. Include the distance of journey. Include whether the journey would be plausible or safe.
- Location 1: Broadway and E Jefferson St, Seattle, WA, coordinates: 47.60619663739793, -122.32079494873855
- Location 2: Broadway and E Fir St, Seattle, WA, coordinates of 47.602701919984966, -122.32077733634235

---

## 11. Implementation Notes

Detailed per-file notes moved here from the agent context (`AGENTS.md` keeps a one-line key-files list). Keep these in sync when the files change.

### Key Files in Detail

- `ARCHITECTURE.md` — Full architecture document with data model, GraphQL schema, Prisma model, SQL indexes, and all technical details
- `tutorial.md` — Step-by-step tutorial draft for blog post
- `README.md` — Project readme with changelog at the bottom
- `data-pipeline.md` — Operator guide for routine monthly data ingestion: fetch → generate → import → refresh → validate; includes Data Ingestion Log and Full Import Checklist
- `prisma/schema.prisma` — Prisma schema (introspected via `prisma db pull`; do NOT run `prisma migrate dev`)
- `lib/prisma.ts` — PrismaClient singleton (with `@prisma/adapter-pg`)
- `lib/graphql/typeDefs.ts` — Full GraphQL schema (SDL string)
- `lib/graphql/resolvers.ts` — All resolvers with severity bucket mapping and `buildWhere` helper
- `app/api/graphql/route.ts` — Apollo Server route handler; also contains the inline `depthLimitRule` validation rule (max depth: 5) and the parser's token limit (1,000) and `maxRecursiveSelections` (1,000 selections per operation with fragments expanded). POST bodies are capped (32 kB), and unexpected errors are reported to Sentry and answered with a fixed message
- `lib/graphql/oneNamePerField.ts` — validation rule: an operation selects each field under one response name, so a client can't repeat a field under aliases
- `app/api/health/route.ts` — Health check endpoint; `GET /api/health` returns `200 {"status":"ok","commit":"<SHA>"}` (`commit` from `RENDER_GIT_COMMIT`, `null` outside Render); `force-dynamic` prevents static caching and `no-store` any other; polled by CI's `wait-for-deploy` job (`scripts/wait-for-deploy.ts`) before Lighthouse and the smoke test, and by `wait-for-staging` before `smoke-staging`; referenced by `healthCheckPath` in `render.yaml` and Render dashboard Health & Alerts
- `lib/graphql/__generated__/types.ts` — Generated GraphQL types (committed; regenerated via `npm run codegen`, which runs codegen then pipes prettier to ensure output matches project style before commit)
- `lib/rate-limit.ts` — In-memory sliding window rate limiter (60 req/min per IP); `getClientIp()` reads Cloudflare's `cf-connecting-ip`, else the last `x-forwarded-for` entry; the store holds a bounded number of clients; periodic `setInterval` sweep evicts idle IPs
- `app/api/graphql/__tests__/route.test.ts` — Posts queries to the route's `POST` handler with Prisma mocked: repeated fields under aliases, the app's own queries and introspection, and the selection and token limits
- `lib/graphql/__tests__/helpers.test.ts` — Unit tests for `rawToBucket`, `bucketsToRawValues`, `buildWhere`
- `lib/graphql/__tests__/queries.test.ts` — Integration tests for all GraphQL queries via `executeOperation` with mocked Prisma
- `lib/__tests__/filterUrlState.test.ts` — Unit tests for the 1-year default (absent date param decodes to `1y`; `1y` is omitted from the URL; unknown presets fall back to it; the former defaults `90d` and `ytd` are written explicitly) and the date-filter encode/decode round-trip for every preset, `none`, year and custom range; a custom range with an impossible date falls back to the default
- `context/__tests__/presetToDateRange.test.ts` — Unit tests for preset ranges with fake timers, including YTD in early January before new-year data is imported and `1y` ending at the newest crash
- `lib/__tests__/sentryConfig.test.ts` — Unit tests for `isMapboxRequest` (Mapbox hosts and subdomains match; same-origin, look-alike and unparseable URLs don't), `isHealthCheckTarget` (the health check with or without a query; other paths don't) and `resolveSentryEnvironment` (Render production/staging, dev server, local production build)
- `lib/apollo-cache.ts` — Shared `makeApolloCache()` factory used by `app/apollo-provider.tsx`; configures `Crash` `keyFields`, `keyFields: false` on unnormalized wrapper/stat types, and `Query.fields.filterOptions: { merge: true }` so `GetFilterOptions`, `GetCounties`, and `GetCities` merge cleanly
- `lib/__tests__/apollo-cache.test.ts` — Unit test verifying `Query.filterOptions` merges across `GetFilterOptions`, `GetCounties`, and `GetCities` with zero cache-loss warnings
- `vitest.config.mts` — Vitest configuration (ESM) with `@` path alias; tests run in Node, and a file that needs a DOM opts in with `// @vitest-environment jsdom` on its first line (e.g. `components/map/__tests__/crashPopupFocus.test.tsx`)
- `app/globals.css` — derailleur's theme (installed from its `theme` registry item, v0.3.0): color, radius and type-size tokens for both color modes, including `--level-none` to `--level-3` (not used yet), a 2px `--ring` focus outline and reduced-motion rules; `app/layout.tsx` loads IBM Plex Sans (400, 500, 600) and Mono (400, 500) through `next/font` as `--font-sans` and `--font-mono`, not the `@fontsource` packages derailleur uses elsewhere; focus rings in `components/ui/` are full strength, since half strength falls under 3:1 in light; `lib/__tests__/theme.test.ts` checks the tokens and rings
- `components/theme-provider.tsx` — thin `NextThemesProvider` wrapper (`attribute="class"`, `defaultTheme="system"`, `enableSystem`)
- `components/theme-toggle.tsx` — derailleur's `color-mode-toggle` (`components/ui/color-mode-toggle.tsx`, v0.3.0) driven by `next-themes`: one button that cycles system, light and dark, named "Color mode: …", showing the chosen mode's icon and name for two seconds after a click; `mode` is `null` on the server and while hydrating; `components/__tests__/theme-toggle.test.tsx` and `app-toaster.test.tsx` are render tests for it and the toaster
- `context/FilterContext.tsx` — React `useReducer` filter state; `FilterProvider`, `useFilterContext()`, `toCrashFilter()` (the one place the crash query filter is built, for the map and the CSV export: `viewport` as `bbox` when `updateWithMovement` is on, otherwise state, county and city), `skipsCrashQuery()` (true when no dates are selected, a preset is waiting for `dataBounds`, or every severity is unchecked; the map skips its query and the export button is disabled), `getActiveFilterLabels()` (returns `FilterBadgeLabel[]`: `icon` is decorative emoji, hidden from screen readers; `text` is shown; `srText` is read but not shown, for icon-only badges such as the mode badge); exports `UrlFilterState` type, `CrashFilterInput` type (includes `bbox`), `DatePreset` type (`'90d' | 'ytd' | '1y' | 'last-year' | '3y'`), `DEFAULT_DATE_PRESET` (`'1y'`), `PRESET_LABELS` record, `presetToDateRange(preset, dataBounds)` utility, and `INIT_FROM_URL` / `SET_UPDATE_WITH_MOVEMENT` / `SET_DATE_BOUNDS` / `SET_DATE_PRESET` actions; default `initialState` (exported for tests): `state: 'Washington'`, `dateFilter: { type: 'preset', preset: DEFAULT_DATE_PRESET }` (1 year), `mode: null`, `updateWithMovement: false`; county and city are decoupled (neither resets the other); `dataBounds: { minDate: string; maxDate: string } | null` holds the DB min/max CrashDate fetched on app load; `viewport: BBox | null` holds the visible map area plus its 5% buffer, set by `CrashLayer` (`SET_VIEWPORT`) while `updateWithMovement` is on and not saved in the URL; preset ranges anchored to `dataBounds.maxDate` (YTD starts Jan 1 of maxDate's year, not today's, so early January before new data arrives never yields start > end; 90d, 1y = maxDate−365d, 3y) or previous full calendar year (last-year)
- `lib/filterUrlState.ts` — Pure encode/decode utilities: `encodeFilterParams(FilterState) → URLSearchParams` (omits defaults) and `decodeFilterParams(URLSearchParams) → UrlFilterState` (falls back to defaults for absent/invalid params); URL schema: `?mode`, `?severity` (CSV, `None` doubles as `includeNoInjury`), `?date=90d|ytd|last-year|3y|none` (preset; `DEFAULT_DATE_PRESET` (`1y`) omitted), `?year` (legacy — still decoded for backward compat), `?dateFrom`/`?dateTo` (custom range; ignored unless both are real calendar dates), `?state` (`none` = all states), `?county`, `?city`, `?movement=1` (updateWithMovement); county/city are decoupled in both encode and decode
- `components/filters/GeographicFilter.tsx` — Location filter UI; county and city native selects (both load all Washington options, decoupled from each other; one disabled "Loading…" option until a list arrives, and an extra option for a selected value the list lacks); selectors disabled when `updateWithMovement` is on
- `components/filters/MapOptions.tsx` — The "Map options" fieldset: "Update search as map moves", "Satellite view" and "Accessible colors" Switch toggles; the map-movement hint describes its switch
- `components/FilterUrlSync.tsx` — Invisible `'use client'` bridge rendered inside `<Suspense>` within `FilterProvider`; Effect 1 (mount): reads URL → `INIT_FROM_URL`; Effect 2 (filterState dep): encodes state → `router.replace` using `usePathname()` so sub-routes are preserved; `skipFirstSyncRef` prevents initial state from overwriting incoming shared URL; early-return guard (`if (search === searchParams.toString()) return`) prevents spurious same-URL navigations that would trigger redundant RSC fetches and downstream Mapbox worker errors
- `components/ErrorBoundary.tsx` — Reusable React class-based error boundary; `fallback` prop accepts any ReactNode; logs caught errors and reports them with `Sentry.captureException` in `componentDidCatch`
- `components/layout/PanelErrorFallback.tsx` — What the filter sheet, or the About panel at any width, shows when it throws: a named `aside` and close button, with a short `role="alert"` message
- `components/layout/__tests__/AppShell.test.tsx` — Renders `AppShell` with the map mocked and a stylesheet standing in for the Tailwind breakpoint: checks where focus goes when the filter and about panels and dialogs open and close on both sides of 768px, including widening and narrowing, and runs axe on the about and support views
- `components/layout/__tests__/appShellErrors.test.tsx` — Makes the About panel, the filter bar, the filter sheet, the summary bar and the map throw in jsdom, checks that the map fallback's `Refresh` reloads the page, and checks that the map and the other parts still render, the error reaches Sentry, and a panel fallback can be closed and reopened, and the crash count is still announced
- `app/error.tsx` — Next.js route-level error page (client component); calls `Sentry.captureException`; shows "Something went wrong" in an `error` `StatusMessage` with a `reset()` button
- `app/global-error.tsx` — Root-level error boundary (catches errors in layout); calls `Sentry.captureException`; created by Sentry wizard
- `lib/siteMetadata.ts` — Site name, address, title, description, staging `noindex` rule and JSON-LD; used by the metadata in `app/layout.tsx` and `app/page.tsx` (canonical URL), `app/opengraph-image.tsx` (sharing card, built at build time), `app/robots.ts` and `app/sitemap.ts`. A new public page needs its own canonical, its own `openGraph` (it replaces the layout's whole object, which describes the home page) and a sitemap entry
- `instrumentation.ts` — Next.js instrumentation hook; imports `sentry.server.config.ts` (nodejs runtime) or `sentry.edge.config.ts` (edge runtime); exports `onRequestError = Sentry.captureRequestError`
- `instrumentation-client.ts` — Client-side Sentry init; `environment: SENTRY_ENVIRONMENT`, `enabled: SENTRY_ENABLED`; enables Session Replay, console logs, and performance tracing; sends events through the `/monitoring` tunnel (`tunnel: SENTRY_TUNNEL_PATH`) with `dataCollection: SENTRY_DATA_COLLECTION`; exports `onRouterTransitionStart`; `beforeSend` hook filters known noise by checking `hint.originalException`, `event.exception.values[0].value`, and `event.exception.values[0].type`: (1) browser extension strings `__firefox__`, `window.ethereum`, `runtime.sendMessage`; (2) `exceptionType === 'CustomEvent'` (Mapbox GL tile/worker rejections); (3) `InvalidStateError` + `"The object is in an invalid state."` (Mapbox GL worker terminated while callbacks were queued); (4) `MAPBOX_WORKER_SERIALIZE_ERROR` (Mapbox's worker can't post a `DOMException` between threads). Configures `browserTracingIntegration({ shouldCreateSpanForRequest })` to skip spans for Mapbox requests (`isMapboxRequest`), avoiding false "N+1 API Call" performance issues and keeping token-bearing URLs out of traces
- `sentry.server.config.ts` — Server-side `Sentry.init`; DSN from `NEXT_PUBLIC_SENTRY_DSN`; `environment: SENTRY_ENVIRONMENT`, `enabled: SENTRY_ENABLED`; `consoleLoggingIntegration` (logs) and `serveTunnelIntegration({ path: '/monitoring' })`, which answers the browser's tunnel requests and forwards them to Sentry; `dataCollection: SENTRY_DATA_COLLECTION`; `tracesSampler` traces every request except `/api/health`, matched on the `url.path` or `http.target` attribute (Render's health check calls it every few seconds, and each trace was uploaded and then discarded by Sentry's health-check filter, using Render bandwidth) (`intercept: false`: `app/monitoring/route.ts` receives the requests, rate limits and size caps them, then calls `Sentry.handleTunnelRequest`)
- `sentry.edge.config.ts` — Edge-runtime `Sentry.init`; same environment, `enabled`, integrations and `dataCollection` as the server config
- `lib/sentryConfig.ts` — Shared Sentry settings: `SENTRY_TUNNEL_PATH` (`/monitoring`), `SENTRY_DATA_COLLECTION` (no user info/IPs, cookies, HTTP headers or bodies, or DB query data; URL query params kept), `isHealthCheckTarget(target)` (true for `/api/health`, with or without a query), `isMapboxRequest(url)` (true for `mapbox.com` and its subdomains; tested in `lib/__tests__/sentryConfig.test.ts`), `MAPBOX_WORKER_SERIALIZE_ERROR`, and the environment settings: `resolveSentryEnvironment(env)` (`production`/`staging` only when Render's `RENDER` variable is set, by `RENDER_SERVICE_NAME`; `development` for `next dev`; otherwise `local`), which `next.config.ts` runs at build time and inlines as `NEXT_PUBLIC_SENTRY_ENVIRONMENT`; `SENTRY_ENVIRONMENT` reads it back; `SENTRY_ENABLED` is false for `local`, so local production builds (`next build` + `next start`) send nothing
- `.lighthouserc.json` — Lighthouse CI config; targets `https://crashmap.io`; uploads to temporary public storage (report-only, never fails CI)
- `lib/crashColors.ts` — The only home of the severity colors: `severityMarks(basemap, accessible)` returns the outline, the standard (per basemap) or Paul Tol Muted fills as `Record<SeverityBucket, string>` and each level's opacity (0.15 higher on satellite); `UNKNOWN_SEVERITY_COLOR` is the popup's gray for any other value
- `lib/useBasemap.ts` — `useBasemap()`: `light`, `dark` or `satellite`, from the color mode and the satellite setting; `light` during server rendering and hydration
- `components/map/SeverityDot.tsx` — Decorative (`aria-hidden`) dot for a severity level, in the map's fill and opacity, the map key's size and a `--foreground` outline (`CanvasText` in forced colors); follows `accessibleColors` and the basemap, so it needs `FilterProvider`
- `lib/body-limit.ts` — `readLimitedBody(request, maxBytes)`: reads a request body up to a size, else returns null
- `lib/csv-export.ts` — `generateCsv(CrashRow[]) → string` (with BOM for Excel) and `downloadCsv(content, filename)` (Blob + anchor click); no external dependencies; text cells that a spreadsheet would read as a formula get a leading apostrophe
- `lib/clipboard.ts` — `copyText(text, clipboard?) → Promise<boolean>`: awaits `navigator.clipboard.writeText` and resolves `false` instead of rejecting when the clipboard is missing or the write is denied
- `lib/useIsDesktop.ts` — `useIsDesktop()` hook (`useSyncExternalStore` on `DESKTOP_MEDIA_QUERY = '(min-width: 48rem)'`, returning `false` during SSR) so mobile first load skips mounting desktop-only panels; tested in `lib/__tests__/useIsDesktop.test.ts`
- `lib/usePanelFocus.ts` — `usePanelFocus()` hook for the About fallback: focuses its close button when the user opens it (it may mount later, being lazy-loaded) but not on page load, and returns focus to the button pressed last on close (`InfoPanel` moves focus to its own content). When narrowing below 768px removes something that held focus, `useFocusOnPanelRemoval()` moves it from the filter bar to "Open filters", and from the About panel to "Open about"
- `lib/zeroResultsToast.ts` — Zero-results toast (#255): `zeroResultsToastAction({ loading, hasError, skipped, followsMap, totalCount })` returns show/dismiss/keep; it shows only for a successful empty result (`totalCount === 0`), never in "Update search as map moves" mode (`followsMap`, where an empty viewport is the cause), keeps its state while a query loads (no flicker), and dismisses on errors and skipped queries so it never stacks with the no-dates or no-severity toasts. `applyZeroResultsToast` calls Sonner with the fixed id `no-crashes-match` and `duration: Infinity`; `CrashLayer` runs it on every query state change and on unmount. Tested in `lib/__tests__/zeroResultsToast.test.ts` (Sonner mocked)
- `components/layout/DateRangeErrorToast.tsx` — Persistent Sonner `toast.error` shown when the `GET_FILTER_OPTIONS` request fails (#342); `AppShell` passes `failed`. It shows only while a preset is selected and `dataBounds` is null, since that's when the failure leaves the map empty: a custom range loads crashes without the bounds, and no dates has its own toast. Dismissed once `dataBounds` is set
- `components/export/ExportButton.tsx` — Self-contained export button; uses `useLazyQuery(GET_CRASHES_EXPORT, { fetchPolicy: 'no-cache' })` with current filter state; used by `FiltersBar` and `FilterSheet`; builds descriptive filename from active geo/date filters. With `updateWithMovement` on it exports the visible area like the map, leaves the geo filters out of the filename, and is disabled until `viewport` is set. Also disabled when `skipsCrashQuery()` is true; `components/export/__tests__/ExportButton.test.tsx` checks that it sends the same filter as `CrashLayer`, and is disabled when `CrashLayer` skips its query; `aria-disabled` while exporting (keeps focus), `disabled` when there is nothing to export
- `components/layout/AppShell.tsx` — `'use client'` layout orchestrator; fetches `GET_FILTER_OPTIONS` date bounds on mount so `CrashLayer` does not wait for `DateFilter`; uses `useIsDesktop()` to mount `FiltersBar` only at `>=768px`, and lazy-loads `FiltersBar`, `InfoPanel` and `FilterSheet` via `next/dynamic` (`ssr: false`); flex container (a `role="main"` column holding the bar and the map, then the one open panel) managing `openPanel: 'about' | 'support' | 'filters' | 'crash' | null` and `aboutClosed` state; holds the pressed crash, which is selected only while `openPanel` is `'crash'`, so opening another panel drops it; selecting one sets `aboutClosed`, closing its panel hands focus back to the map canvas, and crossing 768px keeps it open; so that no width shows two panels, with `openPanel` null the About panel shows from 768px unless the visitor closed it, and crossing 768px clears any other panel that only exists on the other side; Info (ℹ) and Heart (❤) buttons top-left open the About panel in the respective view; the About panel defaults open on desktop; wraps `MapContainer`, the About panel (`PanelErrorFallback`), the filter bar (a "Filters" group with no close button), `SummaryBar` (`SummaryBarErrorFallback`) and the filter sheet (`PanelErrorFallback` at the bottom) in an `ErrorBoundary` each, so one failing leaves the rest working; a panel's boundary mounts with the panel, so reopening it renders it again (after a failed code download, only a page refresh helps); the filter fallbacks announce the crash count, as the bar and sheet do; the two top button groups share one `pointer-events-none` row and wrap when the About panel leaves the map narrow; top-right buttons: Eye (accessible colors toggle), ThemeToggle, SlidersHorizontal (below 768px only); all but ThemeToggle are `MapControlButton`s, and ThemeToggle takes its `MAP_CONTROL_SURFACE` classes; shows a persistent Sonner `toast.warning`, "No dates selected", when `filterState.dateFilter.type === 'none'`, and a "No severities selected" one when `hasNoSeverity(filterState)` (every severity box unchecked; `CrashLayer` then skips the query and reports 0 crashes, #208); bottom-left controls: Box (tilt toggle, pressed when pitch > 0, calls `map.easeTo({ pitch: 0|45 })`), Plus (`map.zoomIn()`), Minus (`map.zoomOut()`), positioned at `absolute bottom-14 left-4 md:bottom-6`; `tilted` local state drives the button's pressed state, set by its click and by `MapContainer`'s `onTiltChange`, so clicking a crash, closing its panel and tilt gestures update it too (#392); center map div has `id="map-region"` (skip-link target) and holds `MapLoadingOverlay`; the filter-toggle button swaps its icon for a small spinner while loading; widening to the desktop width closes the filter sheet and focuses `#map-region`, since its trigger is hidden there, but keeps an open About sheet as the panel on the right; `DetailPanel` returns focus when the About panel closes, and AppShell moves it to the panel's button when there was no opener; `usePanelFocus()` handles focus for the About fallback, and `useFocusOnPanelRemoval()` (with a `display: contents` wrapper around the bar and around the About panel) covers narrowing
- `components/map/MapContainer.tsx` — `'use client'` Mapbox map filling parent container; a `ResizeObserver` on the map's container, attached with the map ref, calls `map.resize()` whenever its size changes, since Mapbox itself only watches the window and the desktop panels load after the map measures its space (#339); the canvas is named "Crash data map" through Mapbox's `locale`; camera moves are not `essential`, so they jump instead of animating under `prefers-reduced-motion`; map style driven by `filterState.satellite` (satellite-streets-v12) and `resolvedTheme` (dark/light); takes `selectedCrash` and `onSelectCrash`: pressing a dot or the map reports it, and an effect on `selectedCrash` zooms + tilts the map to it and restores the original viewport once nothing is selected (saved in `savedViewportRef`; `useImperativeHandle` forwards the internal map ref externally); click zoom is metered: `newZoom = (savedViewport.zoom + TARGET_ZOOM) / 2` so the map always flies halfway to 15.5 rather than jumping there directly; each flight starts a tick after the selection changes, after a `map.resize()`, since a flight keeps the centre point it started with and the panel has just narrowed or widened the map; below 768px Mapbox `padding.bottom` is half the window height, which the sheet covers, and zero from 768px and on the way back; `flyingRef` prevents `onMoveEnd` from recording programmatic `flyTo` positions; `handleMoveEnd` updates `savedViewportRef` (center, zoom, bearing, pitch) on user-initiated camera moves so closing the panel returns to wherever the user navigated; it ignores the `moveend` Mapbox fires after a resize, which it recognises by `originalEvent.type` (#345); before any of those checks it reports `viewState.pitch > 0` through `onTiltChange` (#392)
- `components/map/CrashLayer.tsx` — Queries `GET_CRASHES` with `fetchPolicy: 'no-cache'` (using `lastData` state alongside `previousData` to avoid flashing empty on refetch) and skips `InMemoryCache` normalization for thousands of read-only crash rows; memoizes `queryFilter`, four severity layers (`noneLayer`, `minorLayer`, `majorLayer`, `deathLayer`), and `buildCrashGeoJson(items)` (exported and unit-tested in `components/map/__tests__/CrashLayer.test.ts`); manages auto-zoom on geo-filter changes, `updateWithMovement` bbox queries, display-limit toast, and zero-results toast
- `components/map/MapLoadingOverlay.tsx` — Centered loading overlay rendered by `AppShell` inside `#map-region` (absolute, `z-[1]` so the z-10 controls stay above it, `pointer-events-none` so the map stays pannable); driven by `filterState.isLoading` (set by `CrashLayer`); `useDelayedFlag` shows it only after 300ms so fast or cached responses don't flash it (its timer logic is the exported, fake-timer-tested `scheduleDelayedFlag`); when shown, a `bg-black/25` (dark: `/45`) scrim with a 48px `Loader2` (`motion-safe:animate-spin`) on a solid `bg-background/90` disc, so it keeps contrast over any basemap, and no visible text (Nick's call) but an sr-only "Loading crashes…"; the outer `role="status"` region always renders so screen readers announce the sr-only text when it appears (#253). `MapLoadingOverlayView` is the stateless markup, tested with `renderToStaticMarkup`
- `components/map/MapControlButton.tsx` — The square icon button floating over the map: `label` is its accessible name and tooltip; `pressed`, given only to a toggle (accessible colors, tilt), sets `aria-pressed` and the filled style, and the name stays the same; the click event is passed on, since the panels remember which button opened them; in forced colors a pressed button uses `Highlight`/`HighlightText`; an unpressed button is the `ghost` variant, so `MAP_CONTROL_SURFACE` gives it a solid `bg-card` surface, also used by `ThemeToggle` on the map
- `components/map/CrashPanel.tsx` — `CrashPanel({ crash, onClose })`, `CrashDetails` in a `DetailPanel` labelled "Crash details": a column on the right from 768px, a sheet no taller than half the window below; opening it (and choosing another crash) focuses the details, a group of the same name; Escape closes it at every width, listening on the document from 768px, since focus may be on the map, and skipping an event something on top has handled
- `components/map/CrashDetails.tsx` — `CrashDetails({ crash })`, what is known about one crash, with no wrapper of its own: date, time, injury type (`SeverityDot`), mode, city/county, jurisdiction, involved persons, report number (with copy-to-clipboard), Apple Maps link, and Google Street View link; missing values are left out; owns `copied` state; copies with `copyText` (`lib/clipboard.ts`) and sets `copied` only when the write succeeds, otherwise shows an 8-second `toast.error` with the number; the 2s "copied" reset timer lives in a ref, restarts on each click and is cleared on unmount; for those 2s the copy button's name changes from "Copy report number" to "Report number copied", and an sr-only status announces the same text; both icon variants have `aria-hidden="true"`; exports `SelectedCrash` type
- `components/filters/FilterControls.tsx` — The Mode, Date, Severity and Location filters and the map options, in that order, as a fragment; `FiltersBar` (with `inBar`, which gives each a width) and `FilterSheet` render it
- `components/filters/FiltersBar.tsx` — The filters from 768px: derailleur's `FilterBar` (`components/ui/filter-bar.tsx`), labelled "Filters", above the map, with `FilterControls`, the crash count as a status and the export button
- `components/filters/FilterSheet.tsx` — The filters below 768px: a `DetailPanel` titled "Filters" with the crash count (a status, since the open sheet hides the rest of the page), `FilterControls` and the export button; closing it blurs a focused input first
- `components/info/InfoPanelBody.tsx` — The About panel's content (its scroll area from 768px); shows `InfoPanelContent` or `SupportPanelContent`, and moves focus to itself (a named group) when the view changes; exports the `InfoPanelView` type
- `components/info/InfoPanelContent.tsx` — Info panel content: dedication, data description + WSDOT link + GitHub link, map key, data disclaimer, Get Involved links, "❤️ Support this App" nav button; accepts `onSwitchView` callback
- `components/info/InfoPanel.tsx` — The About panel, on derailleur's `DetailPanel` (`components/ui/detail-panel.tsx`): titled "About CrashMap" or "Support CrashMap", a column beside the map from 768px and a bottom sheet below it. Beside the map it focuses its content when the visitor opens it and closes on Escape, which the sheet does by itself; content comes from `InfoPanelBody`; the scroll area is `relative` so absolutely positioned `sr-only` text inside it is clipped (the same applies to the scroll area in `FiltersBar`; see #234)
- `components/info/SupportPanelContent.tsx` — Support panel content: "Support this App" heading, hosting blurb, PayPal/CashApp/Venmo links, contact link, "← Back to Info" nav button; accepts `onSwitchView` callback
- `components/info/PanelCredit.tsx` — Shared author credit block rendered at the top of both info and support panel contents; "Created by Nick Magruder" (linked) + tagline
- `components/summary/SummaryBar.tsx` — Mobile: fixed full-width strip flush against viewport bottom with the active filters as tags (`components/ui/tag.tsx`, from derailleur) (an sr-only "Active filters:" intro, then a `<ul role="list">` with one tag per `FilterBadgeLabel`, with emoji `aria-hidden` and any `srText` as sr-only text; index keys, since county and city can share a name); Desktop: floating centered `rounded-md` bar near the bottom edge. The visible crash count is in the filter bar and sheet; below 768px with the sheet closed, an sr-only status here announces it (`announcedCount`); no loading spinner (moved to `MapLoadingOverlay`, #253)
- `components/filters/DateFilter.tsx` — Date filter UI; reads `dataBounds` populated by `AppShell`; a "Dates" `NativeSelect` in a `Field` with Choose dates (`CLEAR_DATE`), the five `PRESET_LABELS` and Custom; choosing Custom is kept in local state and leaves the filter unchanged, and shows Start date and End date (`Input type="date"`) filled with the dates in use. Typed values are a local draft, checked by `checkRange` and dispatched as `SET_DATE_RANGE` when focus leaves the pair or on Enter; an unchanged or unfinished pair sends nothing and an invalid one shows its reason in `Field`. `FilterSheet` blurs the focused input before closing; crossing 768px loses unapplied dates. `dateFilter.type === 'none'` skips the GraphQL query in `CrashLayer` and `AppShell` shows a persistent warning toast
- `lib/dateRange.ts` — `checkRange(start, end, bounds)`: `'incomplete'` (an empty value or a year before 1900), `{ error }` (start after end, or outside the data's dates) or `{ startDate, endDate }`
- `components/app-toaster.tsx` — CrashMap's Sonner toast wrapper (from the shadcn one); `<Toaster />` rendered in `app/layout.tsx`; `position="top-center"`, `offset={32}` (desktop), `mobileOffset={{ top: 80, right: 16, left: 16, bottom: 16 }}` (mobile ≤600px, full-width, below top buttons); `toast.warning(..., { id, duration: Infinity })` used in `CrashLayer` for the 40,000-crash display-limit warning and, via `lib/zeroResultsToast.ts`, the "No crashes match your filters" warning
- `lib/generated/prisma/` — Generated Prisma client (gitignored; regenerated via `postinstall: prisma generate`)

### Code Patterns

#### Inline Query Depth Limiting (Apollo Server v5)

Lives in `app/api/graphql/route.ts`; avoids a dependency for a ~30-line rule.

```ts
const MAX_DEPTH = 5

// How deeply fields nest below a selection set. A fragment's fields count at the
// level where it is spread. Fragment cycles never reach this: see MAX_SELECTIONS.
function queryDepth(context: ValidationContext, { selections }: SelectionSetNode): number {
  const depths = selections.map((selection) => {
    if (selection.kind === Kind.FRAGMENT_SPREAD) {
      const fragment = context.getFragment(selection.name.value)
      return fragment ? queryDepth(context, fragment.selectionSet) : 0
    }
    if (selection.kind === Kind.INLINE_FRAGMENT) {
      return queryDepth(context, selection.selectionSet)
    }
    return selection.selectionSet ? 1 + queryDepth(context, selection.selectionSet) : 1
  })
  return Math.max(0, ...depths)
}

const depthLimitRule: ValidationRule = (context: ValidationContext) => ({
  OperationDefinition(operation) {
    if (queryDepth(context, operation.selectionSet) > MAX_DEPTH) {
      context.reportError(new GraphQLError(`Query depth limit exceeded (max: ${MAX_DEPTH}).`))
    }
  },
})
```

#### CSP Headers for Next.js + Mapbox GL

Set via `headers()` in `next.config.ts`.

- `'unsafe-inline'` in `script-src`/`style-src`: Next.js hydration scripts plus Tailwind/Mapbox inline styles
- `'unsafe-eval'` in development only (Next.js HMR)
- `default-src 'self'` and `font-src 'self'`: `next/font` self-hosts IBM Plex Sans and Mono at build time
- `worker-src blob:`: Mapbox GL spawns workers from blob URLs; `img-src` also allows `data:` and `blob:`
- `connect-src` and `img-src` allow `https://*.mapbox.com`; `connect-src` also allows `events.mapbox.com` (telemetry) and Sentry's ingest hosts, `https://*.ingest.sentry.io` and `https://*.ingest.us.sentry.io`
- `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`

#### CORS on the GraphQL Route Handler

Copy the response headers into a fresh `Headers` instance rather than mutating a possibly immutable one, and always export `OPTIONS` for browser preflight:

```ts
async function withCors(response: Response, request: NextRequest): Promise<NextResponse> {
  const headers = new Headers(response.headers)
  headers.set('Access-Control-Allow-Origin', getCorsOrigin(request))
  for (const [key, value] of Object.entries(CORS_HEADERS)) {
    headers.set(key, value)
  }
  return new NextResponse(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}
```
