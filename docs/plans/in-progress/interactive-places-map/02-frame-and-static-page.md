# Phase 2 — Shared frame, route shell and static places page

Status: complete
Depends on: Phase 1
Requirements: add `WEB-PLACES-002`; change `WEB-FRAME-002`, `WEB-FRAME-005`, `WEB-FRAME-007`, `WEB-FRAME-008`, `WEB-FRAME-010`, `WEB-FRAME-013`

## Why
Visitors need to reach `/places` from the global menubar, see the full-bleed map/list frame without the taped profile card, and read every place with its Google Maps link even before JavaScript runs. The shared frame currently assumes three tabs, a 50rem content column and a profile card on every route, so those expectations and their tests must change with the page.

## Requirements
- Add: `WEB-PLACES-002` — Places page route, shell and static list — must do — `places-page` — `/places` renders under `BaseLayout` with `page="places"` and `fullBleedMain`, an `h1` reading `Places.`, canonical/social metadata, a full-bleed map stage, a sidebar panel and one server-rendered grouped list containing every place's name, category, area, address, tags, notes (when present) and external Google Maps link; controls and select buttons are server-rendered but hidden until JavaScript runs, and the list plus a visible map fallback remain usable with JavaScript disabled.
- Change: `WEB-FRAME-002` — menubar tabs become `Home`, `Projects`, `Posts`, `Places`; `/places` activates `Places`, tag and 404 pages still have no active tab.
- Change: `WEB-FRAME-005` — retained routes, build checks and sitemap checks include `/places`; existing metadata rules apply and retired routes stay absent.
- Change: `WEB-FRAME-007` — limits include the new `WEB-PLACES-*` requirements as they are added (add `WEB-PLACES-002` here).
- Change: `WEB-FRAME-008` — `PAGE_META` adds `places: { colour: "#9c82e0", activeTab: "places" }`, `MENU_TABS` adds `Places`, four tabs fit at 320px/390px, and `src/scripts/menubar.ts` publishes the measured `--menubar-height` custom property.
- Change: `WEB-FRAME-010` — the centered 50rem column applies to every page except the `/places` map stage, which is full-bleed via `main.main--full-bleed`; menubar tabs and footer remain aligned to the centered column.
- Change: `WEB-FRAME-013` — the profile card renders on every route except `/places`, where it is absent at all widths; positioning and sizing rules are unchanged elsewhere.
- New area, split or move: none (`places-page` was created in phase 1; this phase adds `WEB-PLACES-002`).

## Before and after
Before: three menubar tabs, every page's `main` in the 50rem column, a profile card on every route, and no `/places` page; menubar CSS is tuned for three tabs and `--menubar-height` does not exist.
After: four tabs fit from 320px to 1920px, `/places` is a real route with a full-bleed map-band stage and stacked/overlay sidebar, the static list works without JavaScript, the profile card is absent on `/places`, and all frame/route tests expect the new behaviour.

## Changes, in order
### 1. `src/lib/pages.ts` — register the Places tab and page colour
Why: The menubar and page metadata are data-driven from this module.
Sketch:
```ts
type PageKey = "home" | "projects" | "posts" | "places" | "tags" | "not-found";
type TabKey = "home" | "projects" | "posts" | "places";
MENU_TABS = [...existing, { key: "places", label: "Places", href: "/places", colour: "#9c82e0" }];
PAGE_META.places = { colour: "#9c82e0", activeTab: "places" };
```
Watch out: keep tab order `Home`, `Projects`, `Posts`, `Places` and leave `tags`/`not-found` with `activeTab: null`. `MenuBar.astro` loops `MENU_TABS` and needs no structural rewrite.

### 2. `src/layouts/BaseLayout.astro` + `src/styles/main.css` — full-bleed main and no card on Places
Why: `/places` needs the map canvas to reach the viewport edges while keeping the rest of the page frame and menubar shadow intact.
Sketch:
```astro
type Props = { ...; flushMain?: boolean; fullBleedMain?: boolean };
<main id="main" class:list={{ "main--flush": flushMain, "main--full-bleed": fullBleedMain }}>
{page !== "places" && <ProfileCard showInFlow={page === "home"} />}
```
```css
main.main--full-bleed { width: 100%; padding: 0; }
```
Watch out: keep base `main` unpositioned (`position` stays static so the menubar's drop shadow is not clipped), keep `main.main--flush`, and keep `ProfileCard` in the same position between `MenuBar` and `main` for every other page.

### 3. `src/scripts/menubar.ts` — publish `--menubar-height`
Why: The places layout needs the live menubar height (which changes with fonts and viewport) without measuring the header a second time in the places script.
Sketch:
```ts
const hr = header.getBoundingClientRect();
document.documentElement.style.setProperty("--menubar-height", `${hr.height}px`);
```
Watch out: set it inside the existing `buildMenubar` run (initial, resize, `document.fonts.ready`) after confirming non-zero width/height; no new listeners or duplicate measurement.

### 4. `src/styles/site-chrome.css` — fit four tabs on narrow screens
Why: The existing tab sizing assumes three tabs and would overflow at 320px/390px.
Sketch:
```css
@media (max-width: 30rem) {
  .menubar-tabs { gap: 0.375rem; }
  .menubar-tab { font-size: 0.9rem; } /* horizontal padding stays 0.9375rem (15px) */
}
@media (max-width: 24rem) {
  .menubar-tabs { gap: 0.2rem; }
  .menubar-tab { padding-inline: 0.45rem; font-size: 0.85rem; }
}
```
Watch out: keep the base `.menubar-tabs` gap/padding and `.menubar-tab` padding/min-height declarations unchanged so existing desktop/390px checks pass; keep equal heights, touch-friendly min-height `2.75rem` and the 15px horizontal tab padding at 390px. Verify real font metrics in e2e at 320px/390px.

### 5. `src/pages/places/index.astro` + `src/components/PlacesExplorer.astro` + `src/styles/places.css` — server-rendered page shell and static list
Why: `/places` must be readable, navigable and testable before the map script exists; the later map script reuses these server-rendered item nodes.
Sketch:
```astro
// src/pages/places/index.astro
const places = validatePlaces(placesData); // build fails on bad data
<BaseLayout page="places" fullBleedMain title={`Places | ${SITE.name}`}
  description="Places to visit and eat at, plotted on a map." pathname="/places">
  <PlacesExplorer places={places} />
</BaseLayout>
```
`PlacesExplorer.astro` structure and stable hooks:
- `section.places-explorer[data-places-explorer]` with `div.places-map-stage` then `aside.places-sidebar`.
- Sidebar: `h1.places-title` `Places.`; intro line; `form.places-controls[role="search"][data-places-controls][hidden]` with labelled fields: search `input[type="search"][name="q"]`, selects `name="category"` (`""` All categories / `eat` Eat / `visit` Visit), `name="area"` (All areas + `buildAreaOptions(places)` options with hierarchical labels and dot keys), `name="tag"` (All tags + `collectTags(places)`), `name="group"` (`area` Area default / `category` Category / `none` None); `p.places-count[data-places-count][aria-live="polite"]`; `button[type="button"][data-places-clear]` Clear filters disabled by default.
- Server-rendered list `div[data-places-list]`: nested `section.places-group[data-group-key][data-group-depth]` for country → city → suburb (headings `h2`/`h3`/`h4`), each suburb ending in `ul.places-items`. Items: `li.place-item[data-place-id]` → `article.place-card` with `.place-name` containing hidden `button.place-select[type="button"][data-place-select][hidden]` and fallback `a.place-name-link[href][target="_blank"][rel="noreferrer"]`, plus `.place-details` (category label, area line, address, tags list when non-empty, notes only when non-empty, optional website link, and a separate always-present Google Maps link with `target="_blank" rel="noreferrer"`). Item names are not headings.
- Empty state `div.places-empty[data-places-empty][hidden]` with message and a second `button[type="button"][data-places-clear]` Clear filters.
- Map stage: `div.places-map[data-places-map][role="region"][aria-label="Map of places"]` visible empty container, plus sibling `p.places-map-fallback[data-places-map-fallback]` containing “The interactive map needs JavaScript. All places are listed alongside.”
- Non-executed inline JSON: `<script is:inline type="application/json" data-places-data>` with validated places and `<`, `>`, `&` escaped as `\u003c`, `\u003e`, `\u0026`.

`src/styles/places.css` layout rules:
- Explicit `[hidden]` rules: `.places-controls[hidden], .place-select[hidden], .places-empty[hidden], .places-map-fallback[hidden] { display: none; }`.
- Desktop `min-width: 64rem`: `.places-map-stage { position: relative; height: calc(100dvh - var(--menubar-height, 5.5rem)); min-height: 24rem; }`; `.places-sidebar { position: absolute; left: 1rem; top: 1rem; bottom: 1rem; width: min(20rem, calc(100% - 2rem)); overflow-y: auto; z-index: 1100; }` (above Leaflet controls); paper surface, rule border/shadow; footer follows below. Fallback is centred in the map area clear of the sidebar.
- Below `64rem`: stacked flow; map stage appears visually first (e.g. flex order/grid), `width: 100%; height: 50vh; min-height: 20rem;`, sidebar flows below with `var(--gutter)` padding and no fixed height.
- Base list/card/control styles use site tokens (`--paper`, `--ink`, `--muted`, `--rule`, `--palette-purple`, `--palette-orange`), visible focus, ≥44px touch targets and no horizontal overflow.

Watch out: `src/styles/places.css` is imported from the places page frontmatter only. Keep the map fallback outside `[data-places-map]` so Leaflet cannot wipe it. Server controls must carry `hidden` now; phase 3 removes it only when the script is ready. With JavaScript disabled, fallback name links, all list items and the map fallback message are visible. `src/pages/places/index.astro` calls `validatePlaces` at module top so invalid JSON fails the build.

### 6. Tests — update shared expectations and add Places route/static tests
Why: Existing tests hardcode three tabs, centered `main` on every page and a profile card on every route; the new page contract needs its own proof.
Also changes:
- `tests/requirements/site-frame.test.ts`:
  - `WEB-FRAME-002`: include `Places` tab snippets and `src/pages/places/index.astro` `page="places"`.
  - `WEB-FRAME-008`: include `places` in page colours and `PageKey` union, assert `TAB`/colour `#9c82e0`, and assert `src/scripts/menubar.ts` sets `--menubar-height`.
  - `WEB-FRAME-010`: keep centered column checks; add `main.main--full-bleed` rule (full width, zero padding) and assert base `main` remains centered/unpositioned.
  - `WEB-FRAME-013`: assert `ProfileCard` is conditional and hidden/skipped on `page === "places"`, while still rendered between menubar and main on other pages; keep card/tape/positioning checks.
- `tests/site-chrome.e2e.ts`:
  - `WEB-FRAME-002`: four nav links/tabs including `Places` → `/places`; add `["/places", "Places"]`; tab count 4.
  - `WEB-FRAME-005`-relevant path lists add `/places` where route pages are enumerated.
  - `WEB-FRAME-007`: narrow no-overflow paths include `/places` at 320/390.
  - `WEB-FRAME-008`: geometry counts for four tabs: active stitches 3, inactive stitches 9 (active page) or 12 (no active tab), inactive dyes 3 or 4; `/projects` inactive dyes include `places: rgb(156, 130, 224)`; `/projects` 390px active padding-left still ≥15px; gap checks keep `≤14` at 390px; 320px no-overflow loop includes `/places`; check `document.documentElement` `--menubar-height` matches the measured header height after load/resize.
  - `WEB-FRAME-010`: add a `/places` desktop check: `main` is full width (`left 0`, `width 1440`) while `menubar-tabs`/footer stay 800px centered; mobile checks still apply.
  - `WEB-FRAME-013`: remove `/places` from card-visible path expectations and assert no `[data-profile-card]` exists on `/places` at desktop and narrow widths; keep other pages unchanged.
- `tests/integration/build-and-routes.test.ts`: add `dist/places/index.html`, assert canonical `/places`, metadata and sitemap includes `/places`; keep retired routes absent.
- `tests/integration/build-and-routes.e2e.ts`: add `/places` to retained routes; keep 404 checks.
- `tests/places/places.test.ts`: add `WEB-PLACES-002: renders the static places page contract` source assertions for `BaseLayout` props, `fullBleedMain`, server list markup, hidden controls, data payload escaping and CSS hooks.
- `tests/places/places.e2e.ts` (new, grows in phase 3): add `WEB-PLACES-002: renders /places with menubar, h1, metadata and the server-rendered grouped list` and a no-JS test proving controls/select buttons are hidden while every place name, details and Google Maps link (with `target="_blank"` and `rel="noreferrer"`) stay visible, grouped by area, with the map fallback message visible; test profile card absent.

### 7. Requirements docs — update frame promises and add `WEB-PLACES-002`
Why: The promises must match the four-tab, full-bleed, hidden-card behaviour and the new route.
Also changes:
- `docs/requirements/places-page.md`: add `WEB-PLACES-002` record (status `implemented` once tests pass) with Code paths for the page, component, layout/styles/data/lib/test files that exist now and Tests `tests/places/places.test.ts`, `tests/places/places.e2e.ts`; keep `WEB-PLACES-001`.
- `docs/requirements/index.md`: add `WEB-PLACES-002` bullet and links; update `places-page` area row code folders to include `src/pages/places/`, `src/components/PlacesExplorer.astro`, `src/styles/places.css`.
- `docs/requirements/site-frame.md`: update statements why/code/tests/links for `WEB-FRAME-002`, `WEB-FRAME-005`, `WEB-FRAME-007` (limits add `WEB-PLACES-002`), `WEB-FRAME-008`, `WEB-FRAME-010`, `WEB-FRAME-013`; keep all statuses `implemented` and ensure every Code path exists.

## Decisions already made
- Narrow menubar tab sizing breakpoints `30rem` and `24rem` with the values above — why: four tabs fit while keeping 15px active-tab padding at 390px and no overflow at 320px — rests on: analysis measurement and existing e2e constraints — reconsider if: real Miranda Sans metrics overflow at 320/390px.
- Publish `--menubar-height` from `src/scripts/menubar.ts` on `document.documentElement` — why: one live measurement shared by all pages, updated with resize/fonts — rests on: existing `buildMenubar` run — reconsider if: the menubar is absent or height stops matching the header.
- `fullBleedMain` prop adds `main--full-bleed` alongside `flushMain` — why: generic layout modifier keeps page-specific styles out of the shared layout — rests on: existing `main--flush` pattern — reconsider if: more pages need different full-bleed rules.
- Skip `ProfileCard` in `BaseLayout` when `page === "places"` — why: user asked for no card at any width on `/places`, and omitting it prevents overlap and keeps other routes unchanged — rests on: analysis decision — reconsider if: user wants card on narrow places view.
- Server DOM order is map stage then sidebar — why: narrow-screen keyboard/reading order matches the map-first visual layout — rests on: as-built implementation — desktop sidebar remains an absolutely positioned overlay on the left; no CSS `order` reordering — tradeoff: on desktop, focus/reading order reaches the map before the sidebar heading and filters — reconsider if: desktop reading order becomes a priority (would require separate heading placement or a DOM restructure).
- Requirements docs are updated incrementally with implemented requirements — why: registry rejects planned records/missing Code paths — rests on: `tests/requirements/registry.test.ts` — reconsider if: registry policy changes.

## Risks
- Four tabs still overflow at 390px/320px with the real font — handled by verifying actual `scrollWidth <= clientWidth` and active tab bounds in e2e, adjusting the `30rem`/`24rem` rules if needed within the plan before finishing.
- Menubar SVG tests hardcode counts/colours — handled by updating expected counts to 9/12 inactive stitches and 3/4 inactive dyes including purple, plus active tab joins.
- Existing `WEB-FRAME-013` regex expects `<ProfileCard>` immediately after `<MenuBar>` — handled by updating the test to the conditional expression and explicit `/places` absence checks.
- `--menubar-height` missing before JS or during layout — handled by CSS fallback `var(--menubar-height, 5.5rem)` and publishing on initial/resize/font-ready runs.
- Map fallback hidden behind the desktop sidebar — handled by placing fallback in the area right of the sidebar and testing bounding boxes with no JS and at 1024px.
- `main` positioning regression — handled by keeping base `main` unpositioned and asserting it in the requirements test.

## Exit checks
- [x] The tests above pass.
- [x] The project's type check, lint, format check, tests and build pass.
- [x] Requirements updated and checked.
- [x] Review is clean.
