# CrashMap

> Public web map ([crashmap.io](https://crashmap.io)) of crash data involving injuries and fatalities to **bicyclists and pedestrians**, stored in a single PostgreSQL table and shown on an interactive, filterable Mapbox map.

## Shared standards (clankers)

Check clankers first. Universal standards, skills and agents come from the
**clankers** repo (<https://github.com/nickmagruder/clankers>, local:
`~/.claude/clankers`) and load globally: git, PRs, AI review, issues and docs
follow `~/.claude/clankers/standards/` here as in every repo. This file holds
only facts specific to this project and doesn't restate or override those
rules; this project's only exceptions are the ones listed for it under
"Exceptions to clankers standards" in `~/.claude/clankers/registry/PROJECTS.md`.

## Stack

- **Frontend:** Next.js (App Router) + React + TypeScript; shadcn/ui (Radix + Tailwind); Mapbox GL JS via `react-map-gl`; React Context for UI state
- **API:** Apollo Server in a Next.js route (`/app/api/graphql`); Apollo Client with InMemoryCache; `graphql-codegen` for end-to-end types
- **Data:** PostgreSQL + PostGIS on Render (Basic plan, 5GB); Prisma 7 (`provider = "prisma-client"` + `@prisma/adapter-pg`)
- **Runtime and tooling:** Node 24 (`.nvmrc`, `engines`, `render.yaml`, CI); TypeScript 6; Vitest 5 (`vitest.config.mts`)
- **Hosting/CI:** Render (Professional web service: `crashmap` production from `main`, `crashmap-staging` from `staging`, the restyle branch; Render deploys `staging` itself on every push, once the staging service is switched on and configured); GitHub Actions CI deploys `main` to production via a deploy hook; domain crashmap.io
- **Observability:** Sentry (errors + session replay), Lighthouse CI (web vitals, report-only), Better Stack (infrastructure metrics via the Render metrics stream)
- **Data ingestion:** the companion [esri-exporter](https://github.com/nickmagruder/esri-exporter) repo fetches WSDOT records and generates SQL imports; the operator runbook is `data-pipeline.md`

## Restyle freeze

CrashMap is being restyled with derailleur (nickmagruder/derailleur#15, which holds the plan). Until the release (#384):

- **`staging` is the restyle branch.** It's long-lived, every restyle task PR targets it, and its task branches are named `restyle/<task>`. The clankers registry lists this exception, including who may merge into it.
- **`main` is frozen.** Nothing merges to `main` except a fix for a broken site or a serious security hole, and the release. `main` still deploys to production, so each of those merges waits for Nick's explicit ask.
- **After a freeze fix,** merge `main` into `staging` before the next task PR: a local merge commit, pushed, never a squashed PR, which would make the release conflict. In a README version or changelog conflict, keep `staging`'s entries and add the fix's under a newer version. Freeze-fix branches aren't named `restyle/`.
- **CI picks its comparison branch from the branch name** (`GUARDS_BASE` in `ci.yml`, since CI runs on pushes and can't read a PR's base): `restyle/*` compares with `staging`, everything else with `main`. Local runs don't do this: on a `restyle/*` branch, run `npm run version-check` and `npm run guards` with `GUARDS_BASE=staging` (PowerShell: `$env:GUARDS_BASE = 'staging'`). A push to `staging` is treated like a default-branch push: the change guards only warn and `version-check` skips. The release PR's `check` is that run. CI then waits for `crashmap-staging.onrender.com` to run the commit and smoke-tests it.
- **Dependabot version updates are paused** (`open-pull-requests-limit: 0`), and the `dependabot-auto-merge` workflow is disabled in GitHub Actions. Security-update PRs still open; one that fixes a serious hole is a freeze fix, and the rest wait.

The release PR restores the Dependabot limits and this file, and the workflow is enabled again.

## Working rules

- **Memory:** clankers `global/AGENTS.md` "Memory". This project's memory goes in `memory/` (index `memory/MEMORY.md`, one file per memory; `memory/local/` is gitignored), never a tool's own memory store.
  - Don't save to or rely on Codex memories, Copilot Memory, Claude Code's auto-memory folder or any other in-app memory or sidecar. When a tool offers to remember something, write it to `memory/` instead.
  - Read both indexes at the start of a session; `CLAUDE.md` imports them.
  - Project decisions, plans and follow-ups go in the tracked docs (`AGENTS.md`, `PLAN.md`, `ARCHITECTURE.md`, `PROMPTS.md`).
  - Personal Claude notes go in `CLAUDE.local.md` (gitignored), never in `CLAUDE.md`.
- **Git, PRs and AI review:** clankers `standards/git.md`. crashmap facts: PRs squash-merge, and **merging to `main` deploys to production**, so a PR into `main` waits for Nick's explicit ask to merge; the review skill reviewers use is `.github/skills/code-review/` (synced from clankers `skills/pr-review`). Agent context (`AGENTS.md`, `CLAUDE.md`, `PROMPTS.md`) is committed; `.claude/` is gitignored.
  - **Squash messages:** the repo builds each squash commit message from the PR's commit messages, so a closing keyword (`Fixes #n`) in any commit closes that issue on merge. Write `Part of #n` (clankers `standards/git.md`) in commits for an issue that should stay open (#207).
  - **Copilot agent pushes:** when Copilot's cloud agent pushes to a PR branch (e.g. after `@copilot resolve the merge conflicts`), GitHub holds that push's workflow runs as "action required" until Nick approves them, so `check` doesn't run and the PR stays blocked (#267).
  - **Merging Dependabot PRs:** the `main` ruleset requires the branch to be up to date, so after one merges the next shows BEHIND. Comment `@dependabot rebase` (not `gh pr update-branch`, whose merge commit stops Dependabot updating the PR) and wait for `check` on the new head. A rebase can raise versions, or Dependabot may close the PR and open a replacement: re-read the diff before merging. The merge guard needs an AI review comment with `<!-- ai-review -->` on each one.
- **Tests and checks:** never weaken a test or suppress a lint or type error to get past a check; `npm run guards` (CI) fails on `.only`/`.skip`, `eslint-disable`, `@ts-ignore`-style comments and net-removed assertions unless a commit carries `Test-guard: <reason>`. Lint runs with `--max-warnings 0` and type-aware promise rules; `npm run knip` must pass (its ignores in `knip.json`: shadcn `components/ui/**` and `@prisma/client` (used by the generated client)).
- **Tracking:** clankers `standards/github.md`. crashmap facts: issues go on the [CrashMap board](https://github.com/users/nickmagruder/projects/2) (`gh project item-add 2 --owner nickmagruder --url <url>`) with a phase milestone where it fits; `PLAN.md` keeps phases, design notes and results and links to the issues.
- **Version and changelog:** the version is on line 3 of `README.md` and the changelog is at the bottom, newest last. `package.json`'s version (0.1.0) isn't used, so neither it nor `package-lock.json` changes on a bump. PRs from Nick and his agents bump it; outside contributors don't. Right before merging, and when resolving a conflict with the base branch (`main`, or `staging` during the restyle freeze), compare its version with the PR's: if another PR has taken that version, bump again and fix the entry's "Bumped version" line (#261 and #262 both claimed 0.7.6, #271 and #275 both 0.7.8). CI's `npm run version-check` (`scripts/version-check.ts`) enforces this on every push: a PR that changes line 3 or adds a new "Bumped version to X" (moving or rewording an older entry doesn't count) fails unless line 3 is X and is ahead of the base branch (`GUARDS_BASE`, else `main`). A push to `main` or `staging` skips the check.
- **Prisma:** the table already exists. Use `prisma db pull` to introspect; never run `prisma migrate dev`.
- **Smoke testing:** merges to `main` deploy to production. After each deploy, CI waits until `/api/health` reports the pushed commit (or a newer one that contains it), then runs automated Playwright smoke tests (`npm run smoke`, `smoke/site.smoke.ts`) on https://crashmap.io: page loads with no uncaught errors, map renders, crash count appears, the page itself doesn't scroll (desktop with both panels open, mobile with the About sheet and filter overlay open), the map fits its space, keyboard focus follows the panels and overlays, widening the window closes the filter overlay and keeps the About sheet as a panel, API answers, search tags are right (canonical, no `noindex`, sharing card, `robots.txt`, sitemap). For anything beyond that critical path, smoke-test by hand once the `main` CI run (check, deploy, wait-for-deploy, Lighthouse, smoke) finishes. A push to `staging` gets the same wait and smoke run against `crashmap-staging.onrender.com` (no deploy hook or Lighthouse), where the `noindex` tag is required instead. Checklist: map loads, filters and date presets, custom date range, county/city selects, crash popup + copy, URL round-trip on reload, light/dark and accessible palette, mobile filter overlay and About sheet (<768px), CSV export, the page doesn't scroll (desktop, info panel open: `document.documentElement.scrollHeight === innerHeight`), no console errors, `/api/graphql` and `/monitoring` return 200. The site sends `frame-ancestors 'none'`, so it can't be framed at a narrow width; when the browser can't resize below 768px, check mobile with a Playwright script on the `Pixel 7` device profile (the repo's `@playwright/test` dependency). Space scripted page loads: more than 60 GraphQL requests a minute from one IP returns 429 (`lib/rate-limit.ts`).

## Data model

```sql
CREATE TABLE public.crashdata
(
    "ColliRptNum" text NOT NULL,
    "Jurisdiction" text,
    "StateOrProvinceName" text,
    "RegionName" text,
    "CountyName" text,
    "CityName" text,
    "FullDate" text,
    "FullTime" text,
    "MostSevereInjuryType" text,
    "AgeGroup" text,
    "InvolvedPersons" smallint,
    "Latitude" double precision,
    "Longitude" double precision,
    "Mode" text,
    "CrashDate" date,
    PRIMARY KEY ("ColliRptNum")
);
```

- `FullDate` is ISO 8601 text (`2025-02-23T00:00:00`). Use `CrashDate` (a real `date`) for all date filtering.
- `Mode` is "Bicyclist" or "Pedestrian".
- `MostSevereInjuryType` maps to four display buckets. New values may arrive with new data sources, so always map dynamically:
  - **Death:** "Dead at Scene", "Died in Hospital", "Dead on Arrival"
  - **Major Injury:** "Suspected Serious Injury"
  - **Minor Injury:** "Suspected Minor Injury", "Possible Injury"
  - **None:** "No Apparent Injury", "Unknown"
- A generated PostGIS `geom` column exists for spatial queries (excluded from INSERTs). `CrashStatePlaneX`/`Y` were dropped in Phase 7.5.
- The Prisma model uses `@map` to map camelCase properties to the PascalCase columns.
- `filter_metadata` and `available_years` materialized views feed the filter dropdowns; refresh them after every import.

## Conventions

### Prisma 7 client

- Generated into `lib/generated/prisma/` (gitignored; regenerated by `postinstall: prisma generate`).
- Import from `@/lib/generated/prisma/client` (there is no bare `index.ts`).
- The constructor needs a driver adapter: `new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })`. The singleton in `lib/prisma.ts` uses the `globalThis` pattern.
- Local dev against Render needs `?sslmode=require` on `DATABASE_URL` in `.env`; restart the dev server after `.env` changes.

### Scale and intentional simplifications

About 38,000 rows (November 2026; see `data-pipeline.md`); low traffic; no real-time data. So: single table (no joins, no N+1), no auth on public queries, offset pagination, no Redis, no DataLoader, no server-side cache. Apollo's InMemoryCache serves only the filter options; crash and export queries are `no-cache`. The full filtered dataset loads client-side as GeoJSON (display cap: 40,000 crashes, with a warning toast).

### Filters (all AND-combined, live)

| Filter                                                                 | Component                                 | Column                                            |
| ---------------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------- |
| Date presets (90 Days, YTD, 1 Year, Last Year, 3 Years) + custom range | `NativeSelect`; Custom: two date `Input`s | `CrashDate`                                       |
| County / City (state is Washington; no selector)                       | `NativeSelect`                            | `StateOrProvinceName` / `CountyName` / `CityName` |
| Mode                                                                   | `NativeSelect`                            | `Mode`                                            |
| Injury severity (multi-select)                                         | `Checkbox` + `Label`                      | `MostSevereInjuryType`                            |

- Defaults: state Washington, 1-year preset (`DEFAULT_DATE_PRESET`; the 365 days ending at the newest crash), all modes, None/Unknown injuries hidden.
- County and city are decoupled from each other; changing state clears both.
- Filter state round-trips through the URL (`lib/filterUrlState.ts`); defaults are omitted from the URL.

### Map dots

| Bucket       | Light     | Dark, satellite | Opacity | Base size (zoom 10) |
| ------------ | --------- | --------------- | ------- | ------------------- |
| Death        | `#7a1308` | `#ffc2a1`       | 85%     | 8px                 |
| Major Injury | `#c4471c` | `#e2703f`       | 70%     | 7px                 |
| Minor Injury | `#f08a4b` | `#a8462a`       | 55%     | 6px                 |
| None         | `#6b7280` | `#9ca3af`       | 50%     | 5px                 |

- Four Mapbox layers (`crashes-none` → `crashes-minor` → `crashes-major` → `crashes-death`) so higher severity paints on top; each has a `filter` and static paint.
- Radius scales with zoom via `interpolate`: 1–2.5px at zoom 5, 9–18px at zoom 15.
- An accessible (Paul Tol Muted) palette is toggleable; both palettes live in `lib/crashColors.ts`.
- Not yet built: mode stroke color (blue `#1565C0` bicyclist, purple `#4A148C` pedestrian) which would need a second ring: the outline already grows in from zoom 8 to 10.

### Layout

- Full-viewport map (`100dvh`) on every screen size.
- Mobile (<768px): floating controls, full-screen filter overlay, About sheet, bottom summary bar with filter tags.
- Desktop (≥768px): pinnable left About panel and right filter panel as flex siblings of the map.
- `MapContainer` calls `map.resize()` whenever the map's container changes size, so panels and other layout changes need no resize call of their own.

### Gotchas

- **Mapbox telemetry** (`events.mapbox.com`) is blocked by ad blockers: harmless, won't fix.
- **Dark Reader** injects attributes on inline-colored spans and Lucide SVGs; add `suppressHydrationWarning` where hydration warnings appear.
- **Sentry noise:** `instrumentation-client.ts` `beforeSend` drops browser-extension errors (`__firefox__`, `window.ethereum`, `runtime.sendMessage`) and Mapbox GL worker noise (`CustomEvent` type; `InvalidStateError` "The object is in an invalid state."; Mapbox's worker `Can't serialize object of unregistered class "DOMException"`). Extend that list rather than adding new filters elsewhere. Browser tracing skips spans for Mapbox requests (`isMapboxRequest` in `lib/sentryConfig.ts`), since parallel tile/style GETs otherwise trigger Sentry's "N+1 API Call" detector. A Sentry "Hydration Error" with `<font dir="auto">` in its diff is Google Translate rewriting the page, not an app bug. Only Render builds report as `production`/`staging` (`resolveSentryEnvironment`, from Render's `RENDER`/`RENDER_SERVICE_NAME` at build time); `next dev` reports as `development`, and local production builds are disabled.
- **CI YAML:** Prettier single-quotes the `'on':` key (YAML 1.1 boolean). Correct; don't revert.
- **Date inputs:** a native date input reports a year like `0002` while it's being typed, so the date filter applies its two inputs on leaving the pair or on Enter, never on change (`checkRange`, `lib/dateRange.ts`). A surface that closes over them must blur the focused input first, as `FilterOverlay` does.
- **Apollo Client v4 imports:** hooks from `@apollo/client/react`, `HttpLink` from `@apollo/client/link/http`, `gql` from `@apollo/client`.
- **react-map-gl v8:** import `Map`, `MapRef`, etc. from `react-map-gl/mapbox`.
- **Skipped queries:** `previousData` isn't cleared when `skip` turns on; override the display data explicitly (see `CrashLayer.tsx`).
- **Map-anchored overlays:** render inside AppShell's `flex-1 relative` map div with `pointer-events-none` so they don't block the map. Persistent warnings are Sonner toasts, not overlays.
- **`sr-only` and other absolute elements in scroll areas:** an `overflow-y-auto` area clips absolutely positioned descendants only if it, or an ancestor of that element inside it, is positioned. Keep panel scroll areas `relative`; otherwise `sr-only` text below the fold escapes and makes the page scroll (#234).

## Key files

Per-file detail lives in `ARCHITECTURE.md` §11 "Implementation Notes".

- `README.md`: overview, version (line 3), changelog (bottom)
- `CLAUDE.md`: `@AGENTS.md` and the memory indexes, for Claude Code
- `memory/MEMORY.md`: this project's memory index (`memory/local/` is gitignored)
- `PROMPTS.md`: project prompts; the close-out pointer to the clankers skill.
- `PLAN.md`: phases, design notes and bugs list; open items link to GitHub issues
- `CONTRIBUTING.md`: coding standards and how changes are made (also read by PR reviewers)
- `SECURITY.md`: vulnerability reporting and scope
- `ARCHITECTURE.md`: data model, GraphQL schema, indexes, security, detailed file notes
- `tutorial.md`: blog-post draft of the build
- `data-pipeline.md`: monthly ingestion runbook and Data Ingestion Log
- `prisma/schema.prisma`: introspected Prisma model
- `lib/prisma.ts`: PrismaClient singleton
- `lib/graphql/typeDefs.ts`: GraphQL SDL
- `lib/graphql/resolvers.ts`: resolvers, severity bucket mapping, `buildWhere`
- `lib/graphql/queries.ts`: client-side GraphQL documents
- `lib/graphql/__generated__/types.ts`: codegen output (committed; `npm run codegen`; CI drift check)
- `lib/graphql/__tests__/`: helper unit tests and resolver integration tests (Vitest); `lib/__tests__/`: other `lib/` unit tests (e.g. `sentryConfig.test.ts`, `filterUrlState.test.ts`); `context/__tests__/`: `presetToDateRange`, `getActiveFilterLabels` and `filterReducer` tests; `components/summary/__tests__/`: `SummaryBar` render tests (`renderToStaticMarkup`, no DOM); `components/filters/__tests__/` and `components/info/__tests__/`: filter group and info panel render tests, plus filter interaction and axe tests in `filters.test.tsx` (jsdom, through `renderWithFilters` in `components/__tests__/render.tsx`); `components/__tests__/`: `ThemeToggle` and `Toaster` render tests; `components/export/__tests__/`: export filter, filename and disabled-state tests; `components/layout/__tests__/`: date range message tests and `AppShell` error containment, focus, panel and dialog, and axe tests (jsdom); `components/map/__tests__/` and `app/api/health/__tests__/`: map component and health route tests; `app/api/graphql/__tests__/`: GraphQL route field-selection tests
- `app/api/graphql/route.ts`: Apollo route handler, CORS, depth limit (5), token and expanded-selection limits (1,000 each)
- `lib/graphql/oneNamePerField.ts`: validation rule, one response name per field in an operation
- `app/api/health/route.ts`: `GET /api/health` for Render health checks; returns the deployed commit (`RENDER_GIT_COMMIT`), which CI's `wait-for-deploy` polls
- `lib/rate-limit.ts`: in-memory 60 req/min per-IP limiter
- `app/apollo-provider.tsx`, `lib/apollo-cache.ts`: Apollo Client and cache type policies
- `context/FilterContext.tsx`: filter reducer, presets, `toCrashFilter`, `skipsCrashQuery`, badge labels
- `lib/filterUrlState.ts`: URL encode/decode of filter state
- `components/FilterUrlSync.tsx`: syncs filter state with the URL
- `components/layout/AppShell.tsx`: layout orchestrator, panels, map controls, warning toasts
- `components/layout/DateRangeErrorToast.tsx`: message for when the dataset's date range fails to load
- `components/map/MapContainer.tsx`: Mapbox map, styles, popup camera behavior
- `components/map/CrashLayer.tsx`: crash query, GeoJSON layers, auto-zoom, display cap
- `components/map/CrashPopup.tsx`: the Mapbox popup for a crash, its focus and Escape handling
- `components/map/CrashDetails.tsx`: what the popup shows about a crash; exports `SelectedCrash`
- `components/map/MapControlButton.tsx`: the icon button floating over the map
- `components/map/MapLoadingOverlay.tsx`: centered, delayed loading overlay over the map
- `components/filters/`: date, geographic, mode and severity filters, the map options, and `FilterControls`, which both filter panels render
- `components/sidebar/Sidebar.tsx`, `components/overlay/FilterOverlay.tsx`: desktop and mobile filter panels
- `components/overlay/MobileOverlay.tsx`: full-screen modal (Radix Dialog) used by the mobile filter overlay
- `lib/usePanelFocus.ts`: focus on open and close for the desktop side panels
- `components/info/`: info and support panels (one About panel: beside the map, or a sheet below 768px)
- `components/summary/SummaryBar.tsx`: active filter tags and export action
- `components/export/ExportButton.tsx`, `lib/csv-export.ts`: CSV export
- `lib/clipboard.ts`: `copyText`, a clipboard write that resolves `false` instead of rejecting (used by `CrashDetails`)
- `lib/zeroResultsToast.ts`: show/dismiss logic for the "No crashes match your filters" toast (used by `CrashLayer`)
- `lib/dateRange.ts`: checks the two typed dates
- `lib/crashColors.ts`: standard and accessible severity palettes, opacities and outlines
- `lib/useBasemap.ts`: which basemap the map and dots are drawn for
- `components/map/SeverityDot.tsx`: the severity dot used outside the map
- `components/ErrorBoundary.tsx`, `app/error.tsx`, `app/global-error.tsx`: error boundaries
- `instrumentation.ts`, `instrumentation-client.ts`, `sentry.*.config.ts`, `lib/sentryConfig.ts`: Sentry setup (shared tunnel path, `dataCollection` and environment in `lib/sentryConfig.ts`)
- `next.config.ts`: CSP and other security headers, standalone output, Sentry build options
- `prisma.config.ts`, `codegen.ts`: Prisma CLI (loads `.env`) and GraphQL codegen config
- `lib/useIsDesktop.ts`: desktop/mobile breakpoint hook
- `render.yaml`: Render services (production + staging)
- `.github/workflows/ci.yml`: lint, knip, change guards, version check, format, typecheck, test with coverage thresholds, codegen drift, build (the required `check` job), then on `main` deploy hook, `wait-for-deploy`, Lighthouse and post-deploy `smoke`, or on `staging` `wait-for-staging` and `smoke-staging`; actions pinned by SHA
- `playwright.config.ts`, `smoke/site.smoke.ts`: post-deploy smoke tests against crashmap.io and staging (`SMOKE_URL` overrides the target; files are `*.smoke.ts` so Vitest skips them)
- `lib/siteMetadata.ts`: title, description, canonical address and JSON-LD for search engines; also feeds `app/robots.ts`, `app/sitemap.ts` and `app/opengraph-image.tsx`
- `scripts/wait-for-deploy.ts` (rules in `scripts/wait-for-deploy-rules.ts`, tests in `scripts/__tests__/`): CI wait until crashmap.io (or `SMOKE_URL`) runs the pushed commit or a newer one that contains it; fails after 20 minutes. Runs without `npm ci`, so Node built-ins only
- `scripts/version-check.ts` (rules in `scripts/version-check-rules.ts`, tests in `scripts/__tests__/`): CI check that a claimed version bump matches the README version line and is ahead of the base branch (`GUARDS_BASE`, else `main`)
- `scripts/change-guards.ts` (rules in `scripts/change-guards-rules.ts`, tests in `scripts/__tests__/`): CI check for weakened tests, suppressions and PR size. Verbatim copies of clankers `templates/change-guards/`: change the rules there and re-sync; this repo's generated paths and test folders live in `scripts/change-guards.config.ts`
- `knip.json`: unused files, exports and dependencies, with the ignores listed under Working rules
- `.github/workflows/codeql.yml`, `scorecard.yml`, `.github/dependabot.yml`: code scanning, OpenSSF Scorecard, weekly grouped updates (3-day cooldown; majors deferred in #202 ignored); version updates paused during the restyle freeze
- `.github/workflows/dependency-review.yml`: fails a PR that adds a dependency with a high or critical advisory
- `.github/workflows/dependabot-auto-merge.yml`: auto-merges Dependabot devDependency patch PRs once its own dependency review and `check` pass; nothing else auto-merges. Disabled during the restyle freeze. Auto-merged commits get no CI run on main until the next push
- `.github/copilot-instructions.md`, `.github/instructions/security.instructions.md`, `.github/skills/code-review/`: PR reviewers' instructions (the skill is synced from clankers `skills/pr-review`)
- `.github/ISSUE_TEMPLATE/`, `.github/pull_request_template.md`: issue forms and PR template
- `.husky/`: pre-commit (lint-staged, then `scripts/gitleaks-staged.sh`) and commit-msg (`scripts/commit-msg.ts`, rules in `scripts/commit-msg-rules.ts`) hooks
- `.lighthouserc.json`: Lighthouse CI config

## Close-out

"Close out session" runs the clankers
[`close-out-session` skill](https://github.com/nickmagruder/clankers/blob/main/skills/close-out-session/SKILL.md)
with these CrashMap-specific additions.

- **Memory:** use the tracked `memory/` instructions under Working rules;
  never use tool-managed or sidecar memory for CrashMap.
- **Docs and data imports:**
  - Append a `### YYYY-MM-DD — Title` entry to the bottom of `README.md`
    using the Pacific date. Bump the README version on line 3 for fixes and
    docs, following Working rules → Version and changelog.
  - Update `ARCHITECTURE.md` §11 for changed source behavior; update
    `tutorial.md` only for significant feature or architecture milestones.
  - After a data import, update the Data Ingestion Log, the data range in
    `InfoPanelContent.tsx`, and the corresponding steps in `data-pipeline.md`.
- **Plan:** keep phase status and verification notes in `PLAN.md`; track
  loose ends as GitHub follow-up issues on the CrashMap board, following
  Working rules → Tracking.
- **Verify:** Node 24 is pinned in `.nvmrc`. Run
  `npm run format:check` every session; it formats Markdown with Prettier,
  and there is no markdownlint here. This project's Prettier-only Markdown rule overrides the skill's markdownlint fallback; don't add or run markdownlint. For code changes, run `npm run lint`,
  `npm run typecheck`, `npm test`, and `npm run build`. GraphQL changes
  also run `npm run codegen` and verify generated types are unchanged.
  Follow the skill's Step 6 for the checks that fit the changes.
- **CrashMap post-deploy checks:** run these only when work from this
  session deployed to production; otherwise skip them. Check the merge commit's `check`, `deploy`, `wait-for-deploy`, `lighthouse`, and `smoke`
  jobs. Run the Working rules → Smoke testing checklist for anything beyond
  the CI smoke path. To confirm `/api/graphql` and `/monitoring` status,
  inspect `performance.getEntriesByType('resource')` and each entry's
  `responseStatus`; Chrome's network capture can miss requests after a
  reload. A Chrome 5xx alone is not proof: confirm it in Render request logs
  before reporting it.
- **Render and Sentry:** check errors and warnings from the new `crashmap`
  instance since deploy (Render service `crashmap`); use the Render MCP tools
  when available, otherwise the dashboard. If the dashboard shows a sign-in
  page, report the check as unverified rather than signing in. A "Server
  Reference ID did not match the expected format" error beside POSTs to `/`
  and probes of `/.env` or `/.git/config` from one IP is scanner traffic,
  not an app error. Check Sentry for new unresolved issues
  (`is:unresolved`, org `magruderinfo`, project `4510937620873216`). Use
  Sentry tools when available, otherwise the project issues page.
- **Production changes:** don't change Render or Sentry settings, or resolve
  or archive Sentry issues, without Nick's yes. Record production results in
  `PLAN.md` beside the item they verify.
- **Ship:** offer to ship. On Nick's yes, branch from current `main` (during
  the restyle freeze, from `staging` and into it, except a freeze fix), stage
  only this session's files, commit and open a PR. Never push to `main`,
  merge, or enable auto-merge; merging deploys to production, so Nick must
  explicitly ask for it in chat.

## Docs kept in this repo

- `README.md`, `PLAN.md`, `ARCHITECTURE.md`, `tutorial.md` (update after significant steps), `data-pipeline.md`, `PROMPTS.md`, `CONTRIBUTING.md`, `SECURITY.md`

## Stretch goals

Dashboard charts (Recharts/D3), mobile bottom sheet (`vaul` or
`react-modal-sheet`), tour modes, screen-reader map navigation. See `PLAN.md`
and `ARCHITECTURE.md` §10.
