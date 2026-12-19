# Phase 3 — Interactive search, filters, grouping, map and URL state

Status: complete
Depends on: Phase 2
Requirements: add `WEB-PLACES-003`, `WEB-PLACES-004`, `WEB-PLACES-005`, `WEB-PLACES-006`, `WEB-PLACES-007`; change `WEB-FRAME-007` limits

## Why
The static page lists places, but the point of the page is to explore them: search and filter the list, regroup it, see the same places on a live OpenStreetMap, select a place in either direction, and share the current view in a URL. This phase adds that browser behaviour progressively without changing the no-JavaScript experience, and proves the full responsive, theme, keyboard, reduced-motion and performance contract.

## Requirements
- Add: `WEB-PLACES-003` — Searchable, filterable and groupable list — must do — `places-page` — text search matches name, notes, tags, address and area fields (not category); Category (All/Eat/Visit), Area (All or hierarchical country/city/suburb key) and Tag (All/each tag) are single-choice controls; Group by offers Area (country > city > suburb, default), Category and None; controls update list and map live, show visible/total count, show an empty state with Clear filters (resets search, category, area, tag and selection, keeps grouping), and mark the selected place.
- Add: `WEB-PLACES-004` — OpenStreetMap map, markers and list sync — must do — `places-page` — Leaflet 1.9 and `leaflet.markercluster` 2.0 are bundled from npm; the map uses the OpenStreetMap standard tile layer with visible attribution, keeps the zoom control top-right away from the sidebar, shows only filtered markers, clusters overlapping markers, reveals a clustered marker with `zoomToShowLayer` when selected from the list, fits bounds to the filtered set (single/zero-result cases handled), opens a popup with place details and Google Maps link, and keeps selected state in sync between list items and markers in both directions.
- Add: `WEB-PLACES-005` — Shareable URL query state — must do — `places-page` — search text (`q`), `category`, `area`, `tag`, grouping (`group`) and selected place (`place`) are parsed and validated from the query string on load and written back with `history.replaceState`; invalid or unknown values are ignored safely, defaults are omitted, the selected place hidden by filters is cleared, and a valid `place` selects/reveals its marker after map init.
- Add: `WEB-PLACES-006` — Responsive full-bleed layout — must do — `places-page` — at `min-width: 64rem` the full-bleed map stage fills `calc(100dvh - var(--menubar-height))` below the menubar (with CSS fallback when `--menubar-height` is unavailable), the ~20rem sidebar panel overlays the left side with its own scrolling list and the footer follows below; below `64rem` the map is a full-width ~50vh band at the top and the sidebar flows below it; layouts have no horizontal overflow from 320px to 1920px and the map fallback message is not hidden under the sidebar; the profile card is absent on `/places`.
- Add: `WEB-PLACES-007` — Progressive enhancement, accessibility and performance — how well — `places-page` — without JavaScript controls are hidden and the static list/fallback remains; with JavaScript controls have labels, the search form prevents default submission, result counts use `aria-live`, place-name controls are buttons when JS is active and fallback links without JS, group headings are real headings, selected buttons carry `aria-current="true"`, markers are keyboard operable with accessible names, visible focus is preserved, external links use `target="_blank"` with `rel="noreferrer"`, reduced-motion disables map/cluster animations and transitions, light/dark themes stay legible, and Leaflet assets/tiles are only requested on `/places`.
- Change: `WEB-FRAME-007` — limits include `WEB-PLACES-003`, `004`, `005`, `006`, `007`.
- New area, split or move: none.

## Before and after
Before: `/places` renders the static grouped list and map fallback; controls are hidden and no map, filtering, grouping, URL state or marker sync exists.
After: with JavaScript `/places` shows the interactive OSM map with clustered markers, search/filter/group controls update list and map live, list and marker selection stay in sync and open popups, the URL restores and updates the view with `replaceState`, no-JS fallback remains intact, and the full test suite covers interactions, responsive widths, themes, keyboard, reduced motion, no-JS and asset isolation.

## Changes, in order
### 1. Dependencies and page CSS imports
Why: Leaflet and the ESM cluster plugin are bundled from npm as decided; styles load only on `/places`.
Sketch:
```json
"dependencies": { "leaflet": "^1.9.4", "leaflet.markercluster": "^2.0.0" }
"devDependencies": { "@types/leaflet": "^1.9.23" }
```
In `src/pages/places/index.astro` frontmatter, add `import "leaflet/dist/leaflet.css";`, `import "leaflet.markercluster/dist/MarkerCluster.Default.css";` beside the existing `places.css` import. Do not add `@types/leaflet.markercluster` (outdated; 2.0 ships own types).
Watch out: preserve the user's uncommitted `packageManager: "pnpm@12.30.1"` line and keep lockfile changes limited to the packages/transitive deps added by pnpm. Do not add Leaflet CSS to `BaseLayout.astro` or any shared stylesheet.

### 2. `src/scripts/places.ts` — hydrate controls, list, map, selection and URL
Why: All browser-only DOM/Leaflet orchestration belongs in one script bundled only for `/places`; pure rules come from `src/lib/places.ts`.
Sketch:
```ts
import * as L from "leaflet";
import { MarkerClusterGroup } from "leaflet.markercluster";
import { collectTags, countPlaces, filterPlaces, groupPlaces, parsePlacesState,
  serializePlacesState, type Place, type PlaceGroup, type PlacesState } from "../lib/places";

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const map = L.map(mapEl, { zoomControl: false, zoomAnimation: !reducedMotion,
  fadeAnimation: !reducedMotion, markerZoomAnimation: !reducedMotion });
L.control.zoom({ position: "topright" }).addTo(map);
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19,
  attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(map);
const clusterGroup = new MarkerClusterGroup({ showCoverageOnHover: false, spiderfyOnMaxZoom: true, animate: !reducedMotion });
```
Behaviour:
- Read embedded `[data-places-data]` JSON (already build-validated; do not validate again); build `Map<id, Place>` and `Map<id, HTMLLIElement>` from server items; parse URL state with `parsePlacesState(window.location.search, places)`, set control values, remove `hidden` from the form and every `[data-place-select]`, set `data-places-ready` on the explorer, and hide the fallback when map is ready. Form `submit` calls `preventDefault()`; filter/search/select events update live; Clear filters buttons reset `query`, `category`, `area`, `tag`, `selectedPlaceId` while keeping `group`.
- Render state: `visible = filterPlaces(places, state)`; `groups = groupPlaces(visible, state.group)`; clear `[data-places-list]` and rebuild only `.places-group` wrappers/headings (`section.places-group[data-group-key][data-group-depth]` with `h2`/`h3`/`h4` for non-empty labels, `ul.places-items`) using `textContent` for labels, then append the existing cached `<li>` nodes (no re-render/client item template); toggle empty state `[data-places-empty]`; update count via `countPlaces(visible.length, places.length)`; enable/disable Clear buttons; update URL via `history.replaceState` with `serializePlacesState(state)` (pathname + `?query` only when non-empty; defaults omitted). Search input and select values are synced from state on init and on Clear.
- Selection: `selectPlace(id)` replaces previous selection; list row gets `.is-selected`, its `.place-select` gets `aria-current="true"`, marker icon reflects selected state; on desktop (`matchMedia("(min-width: 64rem)")`) scroll the row into view inside the sidebar (`scrollIntoView({ block: "nearest" })`), on narrow screens do not scroll the page away from the map. For a marker hidden in a cluster (or initial `place` from URL), use `clusterGroup.zoomToShowLayer(marker, () => marker.openPopup())`; when `clusterGroup.getVisibleParent(marker) === marker` call `marker.openPopup()` directly. Marker click selects the place and highlights/scrolls the matching list row (desktop scroll only). Marker popupclose clears selection and removes `place` only when the closed popup belongs to the currently selected place; guard programmatic layer clearing so filter updates do not clear a still-visible selection accidentally.
- Map layers/markers: create one `L.marker([latitude, longitude], { icon: L.divIcon(...), title: place.name, alt: place.name, keyboard: true })` per place, keyed by id, with inline CSS/SVG marker styling by category/selected state (no Leaflet default image paths). Markers added to the map get `role="button"` and an accessible name via `aria-label` including the place name. Keep a popup DOM node per marker made by cloning the server item's `.place-card`, replacing `.place-name` content with plain text of the place name (removes JS-only button/fallback link) and stripping `id` attributes; links keep `target="_blank" rel="noreferrer"`. On filter/group changes clear/add visible markers only (`clearLayers` then `addLayers`) so stale markers never remain; fit bounds to visible markers (0: keep view; 1: `setView`/zoom 15; 2+: `fitBounds` with padding, `maxZoom` 15, `animate: !reducedMotion`), invalidate map size after initial sizing.
- Initial load: apply URL filters/grouping, fit visible markers, then if `state.selectedPlaceId` is valid/visible select and reveal it; replaceState canonicalizes invalid/default params. Filter change clearing a hidden selection also updates URL.

Watch out: use event delegation so moving `<li>` nodes does not lose handlers; never use `innerHTML` for data or headings; `form` submission must not reload; `popupclose` firing while removing layers must not clear a newly selected place; cluster plugin 2.0 exposes named `MarkerClusterGroup` and needs `skipLibCheck` (already true in `tsconfig.json`).

### 3. `src/styles/places.css` — interactive and map styles
Why: Leaflet controls, popups, markers and cluster bubbles must match the site's flat token system in light/dark themes and stay responsive.
Also changes:
- Add marker/cluster styles (palette purple/orange, selected marker ring, contrast-safe cluster text), Leaflet control/zoom/attribution token overrides, popup surface/ink/link styles, selected row accent/background, hover/focus-visible states, and touch target sizing.
- Keep desktop sidebar overlay z-index above Leaflet panes/controls and attribution visible; keep map fallback percentage clear of sidebar; keep `[hidden]` rules; ensure controls/list/popup do not overflow at 320–1920px.
- Global reduced-motion rule in `main.css` covers CSS transitions; script also disables map/cluster animations.

### 4. `src/components/PlacesExplorer.astro` — load the bundled script
Why: The script must run only where the explorer markup exists.
Also changes: add a bundled module script import for `../scripts/places` (e.g. `<script>import "../scripts/places";</script>`) to the component; no `is:inline` data logic. Ensure server markup already provides all selectors/attributes the script expects.

### 5. Tests — prove interactions, URL, accessibility and quality
Why: The user-facing contract spans DOM, map library, URL and responsive layout; TDD tests must cover each requirement and avoid external tile network flakiness.
Also changes:
- `tests/places/places.e2e.ts` (expand the phase 2 file). Intercept `https://tile.openstreetmap.org/**` with a 1x1 PNG stub in relevant tests so no external network is needed. Add tests titled with each id:
  - `WEB-PLACES-003: searches, filters and groups the static list live with counts and empty state` — search matching name/notes/tags/address/area and not category, category/area/tag filters, grouping Area/Category/None headings, visible/total count, empty state, Clear filters (resets q/category/area/tag/selection, keeps group; top and empty-state buttons), form Enter prevents reload.
  - `WEB-PLACES-004: initialises the OSM map with clustered markers, popups, bounds and list sync` — map/attribution/zoom control top-right, OSM tile requests only on places, clustered markers, only filtered markers shown, bounds fit (single/zero), selecting a place reveals clustered marker and opens popup with details/Google Maps link, list button opens marker popup and selected classes/`aria-current`, marker click selects/highlights/scrolls list, popup close clears selection only for current place, switching selection does not clear new selection.
  - `WEB-PLACES-005: restores and updates URL query state with replaceState` — direct load of valid `q`/`category`/`area`/`tag`/`group`/`place` restores controls/list/popup/selection; invalid/tampered values ignored; defaults omitted on initial and updated URLs; hidden selected place cleared; history length not increased by repeated changes.
  - `WEB-PLACES-006: keeps the full-bleed layout usable from 320px to 1920px` — no horizontal overflow at 320/390/768/1024/1440/1920; desktop ≥64rem map stage fills viewport below menubar (with `--menubar-height`), sidebar overlays left with internal scroll, footer below; <64rem map ~50vh top band and sidebar flows below; fallback clear of sidebar at desktop; profile card absent.
  - `WEB-PLACES-007: remains accessible, themeable, reduced-motion friendly and lightweight outside /places` — labels/aria-live/buttons/real headings/`aria-current`, marker keyboard/role/accessibility names, visible focus, external links `target="_blank"` `rel="noreferrer"`, reduced-motion transition/map animation checks and CSS global rule, light/dark theme legibility, no-JS fallback unchanged, and no OSM tiles/Leaflet resources requested on `/projects` (assets isolation).
- `tests/places/places.test.ts`: ensure pure helper tests from phase 1 remain and add any source/contract assertions for Leaflet-only-on-places imports / script reduced-motion options if not covered by e2e; update seed tests only if data changes (data is now final).
- Update existing tests only if Phase 3 changes affect them (e.g. new dependency lockfile doesn't affect builds); rerun full suite to catch regressions.

### 6. Requirements docs — complete `places-page` and `site-frame` links
Why: Every delivered requirement must be registered as implemented with matching tests/links.
Also changes:
- `docs/requirements/places-page.md`: add `WEB-PLACES-003`–`007` records (status `implemented` after their tests pass), each with Code paths that exist (including `src/scripts/places.ts`), Tests paths (`tests/places/places.test.ts`, `tests/places/places.e2e.ts`), Why/links; area Code updated.
- `docs/requirements/index.md`: add bullets for `WEB-PLACES-003`–`007`, add requirements to links, update `places-page` area row to include `src/scripts/places.ts`.
- `docs/requirements/site-frame.md`: `WEB-FRAME-007` limits add `WEB-PLACES-003`, `004`, `005`, `006`, `007`; ensure registry check passes (no planned/partial, all Code paths exist, test titles present).

## Decisions already made
- Leaflet 1.9 + `leaflet.markercluster` 2.0 + `@types/leaflet` 1.9.23, no outdated cluster types — why: 2.0 is ESM with own types and accessible keyboard clusters; analysis verified `skipLibCheck` compiles — rests on: analysis dependency findings — reconsider if: plugin import/types fail `astro check` or runtime.
- Map setup, tile URL, attribution and cluster/zoom options exactly as sketched — why: meets OSM attribution, keeps controls away from the sidebar and disables motion when requested — rests on: analysis client behaviour — reconsider if: OSM tile/zoom/attribution details prove insufficient in e2e.
- Rebuild grouping wrappers only and move existing server-rendered `<li>` nodes — why: DRY, no client item template, preserves server content/event delegation — rests on: analysis architecture decision — reconsider if: server markup cannot express a required group shape (then update server markup, not duplicate it).
- Cluster reveal uses `getVisibleParent(marker) === marker` direct `openPopup`, else `zoomToShowLayer` — why: avoids unnecessary zoom animation when already visible and reveals clustered markers reliably — rests on: markercluster 2.0 API in analysis — reconsider if: plugin version exposes a different visibility method.
- Popupclose clears selection only when the closed popup belongs to the current selected place — why: switching markers closes the previous popup and must not clear the new selection — rests on: analysis risk note — reconsider if: plugin event ordering differs in tests.
- URL sync uses `history.replaceState` only, omits defaults, preserves grouping on Clear filters — why: shareable without history spam and matches user choice/analysis — rests on: analysis decisions — reconsider if: user asks for back/forward history entries.
- No client validation/duplicate markup — why: build already validated JSON and server markup is reused — rests on: phase 1/2 contract — reconsider if: JSON becomes runtime-loaded instead of embedded.
- Implementation deviation: `fitMap` always uses non-animated `setView`/`fitBounds` and fits the visible map before syncing marker layers — why: avoids a markercluster race where rapid filter changes after an animated fit left a single marker unrendered; map and cluster animation options still disable animations under reduced motion — rests on: Phase 3 e2e `WEB-PLACES-004` regression test — reconsider if: animated bounds fitting is later wanted with an animation-safe marker sync.

## Risks
- Leaflet default marker raster URLs break under Astro/Vite — handled with inline CSS/SVG `L.divIcon` markers and no image assets.
- Cluster plugin 2.0 ESM import/type mismatch — handled by narrow imports, existing `skipLibCheck`, `astro check` + build in verification; fallback if needed is to adjust only the import/shim, not swap libraries without user approval.
- External OSM tile network flakes tests — handled by Playwright route stubs for tiles and assertions on request isolation.
- Sidebar z-index covers zoom/attribution or vice versa — handled by `z-index: 1100` overlay above Leaflet controls and tests checking zoom control top-right/attribution visible; adjust stacking if desktop screenshots/e2e show cover.
- Popupclose/layer-clearing event order bugs — handled by programmatic sync guard, checking selected id ownership, and explicit switching/clearing e2e tests.
- Responsive widths 320/390/768/1024/1440/1920 and dark theme contrast — handled by CSS tests/e2e overflow/geometry/theme checks and review loop.
- Requirements registry drift — handled by adding records only when tests/code exist and running `pnpm test` (includes registry) after each doc update.

## Exit checks
- [x] The tests above pass.
- [x] The project's type check, lint, format check, tests and build pass.
- [x] Requirements updated and checked.
- [x] Review is clean.
