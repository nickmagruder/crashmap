---
name: smoke-test-by-hand
description: 'Smoke-testing crashmap.io by hand or with a browser tool: quick filter set, what to read instead of screenshots, and results that look like bugs but are not'
type: reference
---

Learned smoke-testing Phase 9.2 on 2026-11-16, checked against the code on
2026-12-30. When and where to test, and the checklist, are in `AGENTS.md` →
Working rules → Smoke testing.

**Steps**

- The count text ("N crashes") and the URL params (`mode`, `date`, `county`,
  `city`, `dateFrom`/`dateTo`) update on each filter change, so read those
  instead of taking screenshots. Defaults are omitted: picking the `1yr`
  preset removes `date`.
- The county and city selects are Radix: open one, type the name ("King",
  "Seattle") and press Enter. King → Seattle with Pedestrian and YTD gives a
  small, quick set (8 crashes on 2026-11-16).
- Choosing a county zooms the map to it. Clicking a dot opens the popup.
- The copy button's accessible name and the hidden status next to it both read
  "Report number copied" after a copy, so it can be checked without reading the
  clipboard. That happens only if the copy succeeds (otherwise an error toast
  shows) and lasts 2 seconds.
- The theme toggle is at the top right of the map. "Accessible colors" is a
  switch under Map Controls in the filter panel, and an eye button beside the
  theme toggle. Set both back afterwards.
- URL round-trip: reload a filtered URL and confirm the filters and count
  return.
- Icons: list `document.querySelectorAll('svg.lucide')` with their
  `aria-hidden` values. With lucide-react 1.x every unlabeled icon should have
  `aria-hidden="true"`.

**Traps**

- **Custom date range:** when a preset or a full range is already set, the
  calendar closes after one click and only part of the range changes. A second
  scripted click then lands on the map. Click once, look, then click again; or
  clear the date first, which makes the first click start-only.
- **`/sentry-example-page`** always sends one `POST /monitoring`
  that returns 400: `Sentry.diagnoseSdkConnectivity()` posts `{}` to check the
  tunnel is reachable. No data is lost. Judge the tunnel on map pages only.
- **Sentry envelopes:** the SDK keeps its own `fetch`, so wrapping
  `window.fetch` sees nothing. Wrap the client transport instead:
  `window.__SENTRY__[<version key>].defaultCurrentScope.getClient().getTransport().send`.
  Log to `localStorage` if the page is about to unload. Never print the DSN.
