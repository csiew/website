# Sticky `/places` menubar and mobile paper bottom sheet — Analysis

Date: 2026-12-20

Plain words for the why and the what. Exact names for technical things.

## The ask

On `/places` only, keep the global menubar stuck to the top of the viewport while the page scrolls. On narrow viewports (below `64rem`), turn the Places sidebar into a floating paper card over the map that can be pulled up or down like an iOS bottom sheet. The sheet has snap points, starts half open, and collapses when a place is selected so the map and popup are visible. Hide the site footer in that mobile `/places` view. Desktop `/places` keeps its current layout.

Expected result:

- `/places` at every width has a sticky menubar; every other page keeps the current normal-flow menubar.
- At `min-width: 64rem`, `/places` looks and behaves as it does today: full-bleed map stage, full-height flush sidebar on the left, footer below, internal sidebar scrolling.
- Below `64rem` with JavaScript:
  - The map fills the viewport area below the sticky menubar.
  - The sidebar is a floating paper card inset from the left, right and bottom edges, with rounded paper corners, paper grain, a border and an upward shadow.
  - The sheet has three snap states: `peek` (only the pull handle, `3.5rem` visible), `half` (default open) and `full` (stops `0.75rem` below the menubar).
  - The handle can be dragged up and down on touch and mouse, or activated with click, Enter or Space to cycle through the snap states.
  - Selecting a place (from the list, from a marker, or from a `?place=` URL parameter) moves the sheet to `peek` and opens its popup on the visible map.
  - The page does not scroll; only the sheet body scrolls when open.
  - The footer is hidden while this sheet mode is active.
- Below `64rem` without JavaScript, or before the Places script activates the sheet, the current map-above-list layout stays usable, including the footer, map fallback message and list links.

What must not change:

- `/`, `/projects`, `/posts`, `/tags/...`, `/404` and their layouts, navbar behaviour and footers.
- The desktop `/places` layout and its existing behaviour: map stage height, flush left sidebar, right divider, internal scrolling, footer, popup geometry and zoom/attribution placement.
- Place data, validation, search, filters, grouping, area picker, URL query state, map clustering and list/marker selection sync.
- Light and dark theme tokens and AA contrast.
- No-JavaScript fallback for `/places`.
- No horizontal overflow from `320px` to `1920px`.
- Leaflet assets and map tiles load only on `/places`.

## Why it is needed

On a phone, the current `/places` layout puts the map in a `50vh` band and the list below it. Once a visitor scrolls into the list, the map is out of sight. Pulling the map back into view means scrolling back to the top. On the other side, the navbar scrolls away with the page, so returning to another section also needs a scroll to the top.

Making the `/places` menubar sticky keeps navigation available. Turning the sidebar into a paper bottom sheet keeps the map visible while the list is open, lets the visitor pull the list out of the way to see the map and popup, and lets them pull the list back up without leaving the map. The floating paper card keeps the travel-journal look already used by the note cards, controls and popups.

This reverses the earlier `interactive-places-map` decision to stack the mobile map and list; that plan and the current requirements/tests describe the stacked layout.

## Decisions from the interview

- Sticky menubar scope — `/places` only; other pages keep the normal-flow menubar — the user wants the anchored bar only on the map page.
- Mobile snap points — use snap points; start at `half` — the user confirmed snap states and the initial position.
- Selecting a place — collapse the sheet so the map and popup are visible — the user confirmed; resolved here as collapsing to `peek`, because that leaves the whole map above the small handle area and gives the popup room.
- Footer on mobile `/places` — hide it — the user chose this. Resolved here as hiding it only while the JavaScript sheet mode is active below `64rem`; the footer stays on desktop and in the no-JavaScript fallback, and remains in the DOM (hidden with CSS) while the sheet is active.
- Mobile sheet appearance — a floating paper card with visible margins, not an edge-to-edge sheet — the user chose the inset card option.
- Resolved here without further questions:
  - Exact snap states: `peek`, `half`, `full`; handle click/Enter/Space cycles `peek → half → full → peek`.
  - Drag happens on the handle only, so list scrolling and form controls keep their normal touch behaviour.
  - Selecting a place always sets `peek`; a URL-selected place on load starts at `peek` without an opening animation.
  - Footer hiding and page-scroll locking apply only when the sheet mode is active, so there is no loss of content without JavaScript.
  - The theme button lives in the footer, so it is not reachable on mobile `/places` while the sheet mode hides the footer. The saved or system theme still applies; this is an accepted result of hiding the footer.
  - Sheet geometry constants, snap rules and breakpoint query live once in `src/lib/places-sheet.ts`; the controller publishes the values CSS needs as custom properties. This avoids two copies of the same numbers drifting apart.

## What the project promises today

Read from `docs/requirements/index.md`, `docs/requirements/places-page.md` and the relevant sections of `docs/requirements/site-frame.md`:

- `WEB-FRAME-002` — every page renders the global `MenuBar` with `Home`, `Projects`, `Posts` and `Places` tabs and the active tab marked; no positioning/sticky rule is specified.
- `WEB-FRAME-003` — every page renders `SiteFooter` with copyright, RSS and one theme button; contact links are not duplicated; footer content shares the centered column.
- `WEB-FRAME-004` — the footer theme button cycles Auto → Light → Dark → Auto, stores `theme` and applies before paint.
- `WEB-FRAME-007` — visible focus outlines, selectable body text and reduced-motion removal of transitions/animations across every area.
- `WEB-FRAME-010` — shared centered column; `/places` is the full-bleed exception for `main.main--full-bleed`; `/places` footer remains in the centered column.
- `WEB-FRAME-013` — the taped profile card is absent on `/places`.
- `WEB-PLACES-002` — `/places` renders the shell, paper surfaces, handwriting, addresses, nested grouped list, search always visible, filters hidden until JavaScript; the list and map fallback are usable without JavaScript.
- `WEB-PLACES-003` — search matches place fields and “remains visible”, while Category/Area/Tag/Group/Clear live in the collapsed Filters disclosure; controls update list and map live.
- `WEB-PLACES-004` — Leaflet/OSM map, clustered markers, popups and selection sync; zoom control stays clear of the desktop sidebar; paper popups.
- `WEB-PLACES-005` — search, filters, grouping and selected place survive in the URL; a valid `place` selects and reveals its marker.
- `WEB-PLACES-006` — at `min-width: 64rem`, the map stage is `calc(100dvh - var(--menubar-height))`, the sidebar is flush left/top/bottom with no shadow, right divider and internal scrolling, and the footer follows below. Below `64rem`, the map is a `50vh` band and the sidebar flows below it. No horizontal overflow `320px`–`1920px`.
- `WEB-PLACES-007` — no-JavaScript fallback, keyboard accessibility, visible focus, `aria-current`, reduced motion, light/dark AA contrast, deterministic paper textures under 80 KB, assets only on `/places`.

Gaps and conflicts:

- There is no requirement for a sticky menubar on `/places`.
- There is no requirement for a mobile bottom sheet, its snap states, drag/keyboard interaction, hidden footer or page scroll lock.
- `WEB-PLACES-006` explicitly promises the stacked mobile layout and `50vh` map below `64rem`; this must change for the JavaScript sheet mode while keeping the no-JavaScript fallback.
- `WEB-PLACES-002`/`WEB-PLACES-003` say search “stays visible”; with the sheet at `peek`, the sheet body is hidden and inert. The requirement must say the search stays visible inside the open sheet body and is not hidden behind the Filters disclosure.
- `WEB-FRAME-003` says every page shows the footer. It needs the mobile `/places` sheet exception; `WEB-FRAME-004` needs to state that the footer theme control is therefore unavailable in that one view.
- `WEB-PLACES-004` has no rule for map padding or popups around a mobile sheet, and `WEB-PLACES-005` has no rule for the sheet starting at `peek` when a URL selects a place.
- `WEB-PLACES-007` does not mention sheet handle semantics, collapsing focus into an inert body or the sheet transition under reduced motion.

## What exists today

- `src/components/MenuBar.astro` receives `page` and renders `<header class="menubar">` with an absolutely positioned `.menubar-sheet` SVG, `.menubar-tabs` and `.menubar-band`. `src/styles/site-chrome.css` sets `.menubar { position: relative; }`; nothing is sticky. `src/scripts/menubar.ts` measures the tabs, draws the SVG, publishes `--menubar-height` on `document.documentElement` on load, resize and `document.fonts.ready`, and sets `data-menubar-ready`.
- `src/layouts/BaseLayout.astro` renders `MenuBar`, skips `ProfileCard` when `page === "places"`, renders `main#main.main--full-bleed` and renders `SiteFooter`. `SiteFooter` includes its theme-cycle inline script and has no visibility logic.
- Place markup lives in `src/components/PlacesExplorer.astro`: a `<section class="places-explorer">` containing `.places-map-stage` (with `.places-map` and fallback note) and `<aside class="places-sidebar paper-piece paper-piece--sheet">` containing `.places-intro`, the hidden-until-JS `form.places-controls`, `.places-list` and `.places-empty`. There is no sheet handle, no content wrapper and no `id` on the sidebar content.
- `src/styles/places.css` owns the Places tokens in three blocks (light, `:root[data-theme="dark"]`, and `prefers-color-scheme: dark`) and the paper recipes (`--paper-base`, `--paper-image`, `--paper-border`, `--paper-radius`, `--paper-shadow`, etc.) consumed by `src/styles/surfaces.css`. `.paper-piece--sheet` uses page paper, a right-side stitched seam and paper grain.
  - Base mobile layout: `.places-map-stage { height: 50vh; min-height: 20rem; }` and `.places-sidebar { width: 100%; padding: 0.9rem 0.75rem 1.5rem; }` in normal flow.
  - Desktop layout in `@media (min-width: 64rem)`: map stage `calc(100dvh - var(--menubar-height, 5.5rem))`; sidebar `position: absolute; top/left/bottom: 0; z-index: 1100; width: min(20rem, 100%); overflow-y: auto; border-right: 1px solid var(--rule); box-shadow: none;`.
  - Leaflet controls/popups use z-indexes up to `1000`; `.place-marker--selected` uses `900`; `.places-area-popover` uses `1300` inside the sidebar.
  - The page stylesheet is loaded by `src/pages/places/index.astro` and global BaseLayout styles load after it, so equal-specificity overrides in `places.css` lose; use root-state-scoped selectors with higher specificity, without `!important`.
- `src/scripts/places.ts` does everything in `initPlaces()`:
  - Reads DOM references, parses `script[data-places-data]`, initializes Leaflet, tile layer, marker cluster group, markers and popups.
  - `mapPadding()` uses `left = 16` except `window.matchMedia("(min-width: 64rem)")` with desktop sidebar width; `top` reserves zoom/attribution; `bottom = 53 + 8` plus attribution if it is at the bottom. `fitPadding()` adds extra padding to `mapPadding()`.
  - `fitMap()` fits filtered markers; `refresh()` re-renders the list, syncs popups, fits and syncs markers; `selectPlace()` changes selection, syncs URL, reveals the marker/opens the popup, and only scrolls a card into view on desktop.
  - `window.addEventListener("resize", ...)` calls `syncPopupPadding()` and `map.invalidateSize()`.
  - The desktop breakpoint string `"(min-width: 64rem)"` is repeated in `mapPadding()` and `selectPlace()` (and is also used by tests/CSS); the sheet controller needs the same breakpoint.
  - At the end it reveals controls, hides the fallback, calls `map.invalidateSize()`, `refresh()`, `selectPlace(initialSelectedPlaceId)` when the URL selects a place, and sets `root.dataset.placesReady = "true"`.
- Tests that lock today's behaviour:
  - `tests/places/places.e2e.ts` `WEB-PLACES-006` asserts at `<1024px`: stage height about `50vh`, sidebar below the stage, sidebar `position` not `absolute`, padding at most `12.5px`, stage visually above sidebar, and stage first in focus order. `WEB-PLACES-002` no-JS test at `390px` asserts the static list, fallback and no profile card. `WEB-PLACES-004` checks marker/popup boxes against the stage, attribution, zoom and desktop sidebar. `WEB-PLACES-007` checks reduced motion and light/dark colors at `1440px`.
  - `tests/places/places.test.ts` checks static source contracts, including the presence of `50vh`, `min-height: 20rem`, `min-width: 64rem`, `calc(100dvh - var(--menubar-height, 5.5rem))`, `position: absolute`, `overflow-y: auto` in `places.css`, the base `.places-sidebar` `0.75rem` horizontal padding, and desktop sidebar selectors.
  - `tests/site-chrome.e2e.ts` `WEB-FRAME-003` visits `/places` at `390px` and expects `footer.site-footer` visible with its RSS and theme button. `WEB-FRAME-004` tests the footer theme button at `390px` on `/projects`. `WEB-FRAME-007` checks no horizontal overflow on `/places` at `320px` and `390px`. `WEB-FRAME-010` checks `/places` footer alignment at `1440px`.
  - `tests/requirements/site-frame.test.ts` checks menubar markup, `--menubar-height`, footer markup, centered column CSS and reduced-motion rules.
  - `tests/requirements/registry.test.ts` requires every implemented requirement id to appear at the start of a test title, every `Code:` path to exist on disk, and **no** requirement to remain `planned` or `partial`. New requirements must therefore arrive with their files and tests in the same phase.
- Recent commits: `3d8dad2 Add interactive places map and location authoring skill`, `a542a04 Restyle Places page as a paper travel journal`, `dbce919 Add street addresses and Google Maps share links to places`. The earlier plan `docs/plans/in-progress/interactive-places-map/analysis.md` chose the stacked mobile layout over a bottom sheet; this analysis supersedes that choice for mobile.

## Reference findings

No external repo, design file or specification was used. The reference is the user's description of an iOS bottom sheet: a grabber/handle at the top, snap detents, the sheet overlaying the page below it, and dragging up/down to change how much is visible. Internal reference is the existing paper system: `.paper-piece` custom properties, `.paper-piece--sheet`, paper-grain textures, hand-cut radii and light/dark shadows, plus the existing sidebar/popup z-indexes and geometry.

## Everything else that must change

- `src/components/MenuBar.astro` — add the sticky modifier class only when `page === "places"` (for example `class:list={["menubar", { "menubar--sticky": page === "places" }]}`); keep the existing SVG attributes, tab markup and page prop.
- `src/styles/site-chrome.css` — add the `.menubar--sticky` rule (`position: sticky; top: 0; z-index: 2000;`); leave `.menubar` relative for every other page.
- `src/components/PlacesExplorer.astro` — add the sheet handle button (`type="button"`, `data-places-sheet-handle`, `aria-controls="places-sidebar-body"`, initial `aria-expanded="true"`, initial `aria-label="Expand places list"`, and a decorative grip span) and wrap the existing intro, form, list and empty state in `<div class="places-sheet-body" id="places-sidebar-body" data-places-sheet-body>`; keep all existing server-rendered markup and classes intact.
- New `src/lib/places-sheet.ts` — pure, browser-safe sheet model: breakpoint query constant, layout constants, visual-viewport adjustment, geometry, snap cycling, offset clamping and drag/fling resolution. Consumed by the browser controller, `places.ts` and unit tests; no DOM or Node side effects.
- New `src/scripts/places-sheet.ts` — browser sheet controller: root active state, snap state, geometry application, CSS custom-property publishing, media-query activation/deactivation, resize/font/visual-viewport handling, handle pointer drag and click/keyboard cycling, `aria-*`, `inert`, focus return, body scroll/footer root state and callbacks to Places.
- `src/scripts/places.ts` — use `DESKTOP_MEDIA_QUERY` from `places-sheet.ts` instead of repeating the desktop query string; create and activate the sheet controller before map construction and the first `refresh()`; call `sheet.setSnap("peek")` in `selectPlace()` before revealing a marker; include the sheet's visible height in `mapPadding()`/`fitPadding()`; call `syncPopupPadding()` when a snap settles; close the area popover when collapsing to `peek` or when geometry makes the sheet body inert; guard the callback wiring so initial sheet activation does not call map functions before the map and marker maps exist.
- `src/styles/places.css` — add the `--places-sheet-shadow` token in all three theme token blocks; add sticky-menu `scroll-padding-top` for the page; add the mobile active-sheet layout, floating paper card styling, handle/body layout, hidden footer and scroll lock scoped under `@media (max-width: 63.999rem)` and `:root[data-places-sheet="active"]`; use the controller-published `--places-sheet-edge` and `--places-sheet-peek` custom properties instead of repeating `0.5rem`/`3.5rem`; keep every existing base and desktop rule intact. The handle is `display: none` outside the active mobile sheet.
- `docs/requirements/site-frame.md` — update `WEB-FRAME-002`, `WEB-FRAME-003` and `WEB-FRAME-004`; keep code lists accurate.
- `docs/requirements/places-page.md` — update `WEB-PLACES-002`, `WEB-PLACES-003`, `WEB-PLACES-004`, `WEB-PLACES-005`, `WEB-PLACES-006`, `WEB-PLACES-007`; add `WEB-PLACES-008` and `WEB-PLACES-009`; add new code paths to the `Code:` lines.
- `docs/requirements/index.md` — add `WEB-PLACES-008` and `WEB-PLACES-009` to the places list, add their link lines, and add `src/lib/places-sheet.ts` and `src/scripts/places-sheet.ts` to the places area code list.
- `tests/requirements/site-frame.test.ts` — check the `menubar--sticky` class/render condition and `.menubar--sticky` CSS; keep existing height/footer tests valid.
- `tests/site-chrome.e2e.ts` — `WEB-FRAME-003`: for `/places` at `390px` expect the footer hidden while the sheet is active, keep footer visible on every other path and on `/places` at desktop; verify a non-`/places` header scrolls out of the viewport while the `/places` header stays at `top: 0` when scrolling to the footer.
- `tests/places/places.test.ts` — add `WEB-PLACES-008` unit tests for geometry/viewport/snap cycling and `WEB-PLACES-009` unit tests for clamping/fling resolution in `src/lib/places-sheet.ts`; extend static shell tests for the handle/body markup and new CSS hooks (existing `50vh`/desktop assertions stay).
- `tests/places/places.e2e.ts` — replace the JavaScript `<1024px` expectations in `WEB-PLACES-006` with the active sheet layout (aside padding `0`, `.places-sheet-body` `0.75rem` horizontal padding, floating-card geometry) and keep no-JS stacked-layout/footer coverage in `WEB-PLACES-002`; update popup/marker assertions in `WEB-PLACES-004` for the sheet; extend `WEB-PLACES-005` for a restored `place` starting at `peek`; add `WEB-PLACES-008` behaviour/a11y/layout tests and `WEB-PLACES-009` drag/fling tests; extend `WEB-PLACES-007` reduced-motion and mobile contrast checks; take fresh desktop/mobile light/dark screenshots.
- Not changed: `src/data/places.json`, `src/lib/places.ts`, place validation/data logic, `src/components/SiteFooter.astro`, `src/components/ProfileCard.astro`, `src/layouts/BaseLayout.astro`, `src/scripts/menubar.ts`, `src/styles/main.css`, `src/styles/surfaces.css`, `src/pages/places/index.astro`, other pages and the add-location skill.

## What is missing

- No `menubar--sticky` markup/CSS or places-only sticky behaviour.
- No sheet handle, body wrapper, sheet controller, pure geometry/snap/drag module or active-sheet CSS.
- No `data-places-sheet` root state, hidden-footer rule, page scroll lock or body-only scroll area.
- No map padding reservation for a mobile sheet, no selection-to-peek behaviour and no desktop breakpoint re-entry handling.
- No sheet requirements (`WEB-PLACES-008`, `WEB-PLACES-009`) or tests; `tests/site-chrome.e2e.ts` currently asserts the opposite footer behaviour on mobile `/places`, and `tests/places/places.e2e.ts` asserts the old stacked mobile layout.
- No shared desktop breakpoint constant; `places.ts` repeats the query string.

## Requirement changes

- Change: `WEB-FRAME-002` — Global tab menubar — add: on `/places` only, the menubar is sticky to the top of the viewport (`menubar--sticky`) and sits above the map stage and mobile sheet; every other page keeps the relative menubar — must do — site-frame — implements the places-only sticky decision.
- Change: `WEB-FRAME-003` — Shared footer — add: the footer is hidden by CSS inside `<64rem` while the `/places` mobile sheet mode is active, stays in the DOM, and remains visible on desktop `/places`, in the no-JavaScript fallback and on every other page — must do — site-frame — records the footer decision and its scope.
- Change: `WEB-FRAME-004` — Theme cycle and persistence — add: because the theme button lives in the footer, it is not reachable in the mobile `/places` sheet view while the footer is hidden; saved preference and system theme still apply on load and on all other views — must do — site-frame — makes the hiding consequence explicit.
- Change: `WEB-PLACES-002` — Places page shell — add the sheet handle button and `.places-sheet-body` wrapper around the existing intro/controls/list; state that without JavaScript the stacked map, list, footer and map fallback remain and controls stay hidden — must do — places-page — new markup must be documented without changing fallback promises.
- Change: `WEB-PLACES-003` — Searchable, filterable and groupable list — clarify that search stays outside the collapsible Filters disclosure at the top of the sheet body, scrolls with the sheet body above the list, and is hidden along with the inert body at `peek` — must do — places-page — removes the conflict with the peek state.
- Change: `WEB-PLACES-004` — Map, markers and popups — add: with the mobile sheet active, map padding/fit reserves the sheet height (`peek`/`half`, capped at `half` for `full`) plus the edge/safe-area gap and any keyboard shift, and popups stay clear of the sheet handle, zoom control and attribution — must do — places-page — map sync must account for the sheet.
- Change: `WEB-PLACES-005` — Shareable URL query state — add: on mobile in sheet mode, a restored `place` selects and reveals its marker with the sheet at `peek` — must do — places-page — URL selection must match list/marker selection behaviour.
- Change: `WEB-PLACES-006` — Responsive full-bleed layout — rewrite the below-`64rem` clause: without JavaScript, or before activation, the `50vh` map and flowing sidebar remain; with JavaScript and `<64rem`, the explorer fills `calc(100dvh - var(--menubar-height))`, the map fills it, the sidebar is a floating paper card inset `0.5rem` from the sides and `0.5rem` plus safe-area from the bottom, with paper corners/grain/border/shadow, hidden footer (per `WEB-FRAME-003`) and no page scroll; desktop `min-width: 64rem` rules stay unchanged; no horizontal overflow `320px`–`1920px` — must do — places-page — layout contract.
- Change: `WEB-PLACES-007` — Progressive enhancement, accessibility and performance — add the handle button's accessible names (`Show places list` / `Expand places list` / `Collapse places list`), `aria-controls`, `aria-expanded`, body `inert` + `aria-hidden` at `peek`, focus returning to the handle when the sheet collapses from inside it, keyboard cycling, visible handle focus outline, `44px` minimum handle target, and reduced-motion removal of the sheet transition — how well — places-page — accessibility and motion contract.
- Add: `WEB-PLACES-008` — Mobile paper bottom-sheet layout and snap controls — must do — places-page — active sheet mode below `64rem` with JS: floating paper card, three snaps `peek`/`half`/`full`, initial `half` (`peek` for a URL-selected place), selecting a place from the list, a marker or the URL moves the sheet to `peek` before the marker/popup reveal, handle click/Enter/Space cycle `peek → half → full → peek`, body-only scrolling, hidden footer, page scroll lock, inert/focus behaviour, breakpoint crossing resets desktop and restores the saved mobile snap, resize/orientation/visual-viewport geometry recomputation.
- Add: `WEB-PLACES-009` — Sheet handle drag and fling — must do — places-page — dragging the handle moves the sheet between `peek` and `full` clamped to the bounds, release snaps to the nearest state or one state in the fling direction when velocity reaches the threshold, pointer cancellation snaps without fling, a drag suppresses the following click, and click/Enter/Space still cycle snaps.
- New area, split or move: None. Sticky menubar/footer exception belong to `site-frame`; sheet layout/controls and drag belong to `places-page`. Two new requirement ids (`008`, `009`) keep the layout/control phase and the drag phase separately testable without leaving an unimplemented requirement in the registry.

## Solution

### Sticky menubar only on `/places`

`MenuBar.astro` already receives `page`. Add `menubar--sticky` when `page === "places"` and style it in `src/styles/site-chrome.css`:

```css
.menubar--sticky {
  position: sticky;
  top: 0;
  z-index: 2000;
}
```

Sticky keeps the header in normal flow, so existing layout and `--menubar-height` measurement in `src/scripts/menubar.ts` continue to work; the SVG sheet, tabs and band are unchanged. `z-index: 2000` puts it above the mobile sheet (`1500`), the desktop sidebar (`1100`) and Leaflet controls/popups (`≤1000`). Because only `/places` emits the modifier, no other page changes. Add `scroll-padding-top: calc(var(--menubar-height, 5.5rem) + 0.5rem)` to `html` from `places.css` (places-only stylesheet) so keyboard focus and scrolling on `/places` do not land under the fixed bar.

Rejected options:

- Fixed positioning on every page or on `/places`: removes the bar from flow, needs a spacer and changes layout math; sticky preserves the existing `--menubar-height` flow.
- Sticky globally: rejected because the user limited it to `/places`.

### Shared sheet constants and pure model

`src/lib/places-sheet.ts` is the single source for sheet behaviour and geometry. It exports:

- `DESKTOP_MEDIA_QUERY = "(min-width: 64rem)"` — imported by `places.ts` and the sheet controller so the breakpoint is written once in TS; CSS keeps its own media queries as today.
- `SHEET_SNAPS = ["peek", "half", "full"] as const` and `PlaceSheetSnap`.
- Layout constants in pixels: `SHEET_EDGE_PX = 8`, `SHEET_TOP_GAP_PX = 12`, `SHEET_PEEK_PX = 56`, `SHEET_HALF_FRACTION = 0.55`, `SHEET_HALF_MIN_EXTRA_PX = 192`, `SHEET_HALF_MIN_MAP_BAND_PX = 200`.
- Gesture constants: `SHEET_FLING_VELOCITY_PX_PER_MS = 0.5`, `SHEET_DRAG_CLICK_THRESHOLD_PX = 6`, `SHEET_SNAP_EPSILON_PX = 0.5`.
- `isPlaceSheetSnapExpanded(snap, geometry)` — true when the snap offset is at least `SHEET_SNAP_EPSILON_PX` below the `peek` offset; used for expanded/collapsed ARIA and inert state.
- `computePlaceSheetViewport({ layoutHeight, visualHeight, visualOffsetTop, headerBottom })` → `{ viewportHeight, headerBottom, layoutShift }`, where `layoutShift = max(0, layoutHeight - visualOffsetTop - visualHeight)`, `viewportHeight = visualHeight`, and `headerBottom` is clamped to `0…visualHeight` after subtracting `visualOffsetTop`. With no `visualViewport` (or keyboard closed), callers pass `visualHeight = layoutHeight`, `visualOffsetTop = 0`, giving `layoutShift = 0`.
- `computePlaceSheetGeometry({ viewportHeight, headerBottom, topGap, bottomInset, peekHeight })` → `{ fullHeight, visibleHeight: Record<PlaceSheetSnap, number>, offset: Record<PlaceSheetSnap, number> }`:
  - `availableHeight = max(0, viewportHeight - headerBottom)`.
  - `fullHeight = max(peekHeight, availableHeight - topGap - bottomInset)`.
  - `visibleHeight.peek = min(peekHeight, fullHeight)`.
  - `visibleHeight.half = min(fullHeight, max(peekHeight + SHEET_HALF_MIN_EXTRA_PX, availableHeight * SHEET_HALF_FRACTION), max(peekHeight, availableHeight - bottomInset - SHEET_HALF_MIN_MAP_BAND_PX))` (`192px` minimum extra beyond `peek`; `55%` of the available map height below the menubar; capped to leave at least `200px` of map between menubar and sheet top after the bottom inset on short or keyboard-shrunk viewports). When the cap makes `half` equal `peek`, `distinctPlaceSheetSnaps` omits the no-op state: the controller treats it as collapsed for aria/inert and click/keyboard/drag cycling skips it (`peek` ↔ `full`), becoming expanded again if the viewport grows.
  - `visibleHeight.full = fullHeight`.
  - `offset[snap] = fullHeight - visibleHeight[snap]` (0 at `full`, largest at `peek`).
- `nextPlaceSheetSnap(snap)` — `peek → half → full → peek`; `distinctPlaceSheetSnaps(geometry)` and `nextDistinctPlaceSheetSnap(snap, geometry)` skip snaps whose offset matches a previous snap so short viewports cycle `peek` ↔ `full` when `half` collapses to `peek`.
- `clampPlaceSheetOffset(offset, geometry)` — clamps between `0` (`full`) and `offset.peek`.
- `resolvePlaceSheetSnap({ offset, velocityY, geometry })`:
  - Nearest snap = the snap with the smallest `|offset - geometry.offset[snap]|`.
  - If `|velocityY| >= 0.5 px/ms`, step one snap from the nearest snap in the fling direction (`velocityY < 0`, dragging up, moves toward `full`; `velocityY > 0` moves toward `peek`), clamped at the ends.
  - Otherwise return the nearest snap.

The module is pure and browser-safe like `src/lib/places.ts`; it has no DOM, Node or global state and is unit-tested directly.

### Mobile sheet layout and geometry

Sheet mode exists only when JavaScript is active and matches below `64rem` (the inverse of `DESKTOP_MEDIA_QUERY`). The controller sets `document.documentElement.dataset.placesSheet = "active"` as a root-level marker. All sheet CSS is under that marker and `@media (max-width: 63.999rem)`, so desktop and no-JS fallback are untouched.

The controller publishes the constants CSS needs as inline custom properties on the sidebar before adding the active root attribute (and removes them on deactivation, alongside the inline geometry):

- `--places-sheet-edge: 8px` (from `SHEET_EDGE_PX`)
- `--places-sheet-peek: 56px` (from `SHEET_PEEK_PX`)
- `--places-sheet-layout-shift: <layoutShift>px` (from `computePlaceSheetViewport`)
- `--places-sheet-visible-height: <visibleHeight>px`

CSS layout when active:

- `.places-explorer` becomes `height: calc(100dvh - var(--menubar-height, 5.5rem)); min-height: 0; overflow: hidden;` with the existing `position: relative`.
- `.places-map-stage` becomes `height: 100%; min-height: 0; border-bottom: 0;` so the map fills the space below the sticky menubar.
- `html, body` get `overflow: hidden; overscroll-behavior: none;`; `#root` content is exactly the viewport height because the footer is hidden.
- `:root[data-places-sheet="active"] .site-footer { display: none; }` inside the narrow media query; specificity beats the later-loaded `.site-footer` rule.
- `.places-sidebar` becomes `position: fixed; left: var(--places-sheet-edge); right: var(--places-sheet-edge); bottom: calc(var(--places-sheet-edge) + env(safe-area-inset-bottom, 0px) + var(--places-sheet-layout-shift, 0px)); top: auto; z-index: 1500; display: flex; flex-direction: column; width: auto; padding: 0; overflow: hidden; height: var(--places-sheet-visible-height, 3.5rem); transition: height 280ms cubic-bezier(0.32, 0.72, 0, 1);` so the card height equals the current snap's visible height and the card bottom (with its 0.5rem gap and rounded corners) stays inside the viewport at every snap.
  Under the active rule set the paper custom properties: `--paper-border: 0` with an inset edge ring in `--paper-shadow` (`inset 0 0 0 1px var(--places-paper-edge), var(--places-sheet-shadow)`), a rounded hand-cut paper radius around `1.05rem 1.05rem 0.9rem 0.9rem / 0.95rem 0.95rem 0.85rem 0.85rem`, and the upward shadow token defined in the light, dark and system-dark Places token blocks. Keeping the edge ring out of layout keeps the 56px handle and body height exact. The existing `.paper-piece--sheet` grain and right-side stitched seam stay; `overflow: hidden` clips the card corners.
- `.places-sheet-handle`: `display: none` by default; in active sheet mode `display: flex`, `flex: 0 0 var(--places-sheet-peek)`, full width, centred horizontal grip (`2.75rem` × `0.28rem`, muted ink, rounded), `touch-action: none; user-select: none; cursor: grab;` and `cursor: grabbing` while dragging. It sits at the top of the card and does not scroll with the body. Focus outline is `2px solid var(--ink)` with negative offset inside the card.
- `.places-sheet-body`: in active sheet mode `flex: 1 1 auto; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; padding: 0 0.75rem;` with bottom spacing moved onto `.places-list` and `.places-empty` so the body box is exactly zero at `peek`. This replaces the aside's outer padding while the handle is outside the scroll area. Outside active mode the wrapper is a plain block and the existing base/desktop sidebar padding and `overflow-y: auto` on the aside remain as today.

How the geometry numbers reach the layout:

- On activation the controller sets the base custom properties, adds the root active attribute, and composes the fixed layout with `--places-sheet-layout-shift: 0px` and no offset to measure the bottom gap: `baseBottomGap = parseFloat(getComputedStyle(sidebar).bottom)`, which resolves `--places-sheet-edge + env(safe-area-inset-bottom)` in pixels. It then computes the viewport adjustment, `geometry = computePlaceSheetGeometry({ viewportHeight, headerBottom, topGap: SHEET_TOP_GAP_PX, bottomInset: baseBottomGap, peekHeight: SHEET_PEEK_PX })`, writes `--places-sheet-layout-shift` and `--places-sheet-visible-height` for the current snap. Because the sheet's fixed bottom is shifted by `layoutShift` and `visibleHeight` is the card's height, the `full` top lands at `headerBottom + SHEET_TOP_GAP_PX` and the `peek` card is exactly `SHEET_PEEK_PX` tall with its bottom still inset by `baseBottomGap`.
- At `peek` the card is only the `3.5rem` handle (body height `0`); at `half` it shows the upper half of the paper card with both bottom corners and the bottom gap visible; at `full` the card top sits `12px` below the menubar and its bottom inset stays visible. The body flexes to `visibleHeight - handle`, so only the sheet body scrolls and its viewport matches the visible card.
- CSS transition is enabled only after the first placement (`data-sheet-animated="true"` added on the next animation frame), so the initial layout and a URL-selected place do not animate from the wrong position. Dragging sets `data-sheet-dragging="true"`, which disables the transition; on release the controller clears that attribute before writing the final offset so the snap animates from the drag position.
- Existing `@media (prefers-reduced-motion: reduce)` in `main.css` already forces all transitions to `none !important`; tests also verify the sheet transition is `0s`.

Rejected options:

- Translating a full-height card with `translate3d`: rejected after review because the translated box pushes the card's bottom edge and bottom rounded corners below the viewport at `peek` and `half`, leaving no bottom inset. Animating the card's visible height with a fixed bottom keeps the paper card inset and rounded at every snap; the body flexes with it and writes only one CSS custom property per drag move.
- Edge-to-edge sheet: rejected by the user's choice of a floating card; the `0.5rem` side/bottom gaps and rounded corners make it read as a paper sheet over the map.
- CSS-only checkbox or `scroll-snap`: cannot express selection-to-`peek`, inertia/velocity snapping, `inert` focus handling, aria state and map padding sync cleanly.
- Separate copies of gap/peek values in CSS and TS: the controller-published custom properties keep one source of truth.

### Controller behaviour

`src/scripts/places-sheet.ts` exposes a small controller with `start()`, `setSnap(snap, options)`, `isActive()`, `mapPaddingBottom()`, `setCallbacks()`, and internal `recomputeGeometry()`. `places.ts` integrates it in this exact order so nothing reads the map before it exists:

1. Resolve DOM references and parse places data.
2. Build the sheet controller with callbacks held in a mutable setter or guarded wrapper, set the sheet constants/custom properties, and activate it for the current media query at the initial snap (`half`, or `peek` when `parsePlacesState` found a selectable initial place). Initial placement is silent: it sets layout attributes and inline geometry but does not call `onSnapChange`/`onLayoutChange` because the map and marker map do not exist yet.
3. Construct the Leaflet map, controls, tile layer and cluster group; because the sheet root attribute and explorer/map heights are already applied, the map measures the final viewport-sized stage.
4. Create markers/popups, wire callbacks (`onSnapChange` → `syncPopupPadding()` + close the area popover on `peek`; `onLayoutChange` → close the area popover when the sheet body is inert + `syncPopupPadding()`; `onSheetModeChange` → `map.invalidateSize()` and `refresh()` to refit after a breakpoint crossing), then run `refresh()` and `selectPlace(initialSelectedPlaceId)`.
5. Set `root.dataset.placesReady = "true"`.

Behaviour details:

- **Activation/deactivation:** Listen to `matchMedia(DESKTOP_MEDIA_QUERY)`. When it does not match (mobile) and the controller is started, set the root `data-places-sheet="active"` attribute, show the handle, apply the stored snap (default `half`), set `aria-expanded`/label and `inert`, and enable transitions after first frame. When it starts matching, remove the root attribute and the inline height/offset/constants/animation/dragging attributes, clear `aria-hidden`/`inert`, keep the snap in memory, and leave desktop styles untouched. Re-entering mobile restores that stored snap. If map initialisation fails before the controller starts, the attribute is never added and the fallback layout stays.
- **Geometry updates:** `recomputeGeometry({ notify: true })` reads the layout height (`window.innerHeight`), the visual viewport when present (`visualViewport.height`, `visualViewport.offsetTop`), the `header.menubar` bottom and `baseBottomGap` (with layout shift temporarily 0), calls `computePlaceSheetViewport` and `computePlaceSheetGeometry`, and reapplies the current snap without animation. With no keyboard, `layoutShift` is 0. With an on-screen keyboard, `keyboardInset = max(0, window.innerHeight - visualViewport.height - visualViewport.offsetTop)` becomes `layoutShift`, `viewportHeight` shrinks to the visible height, and `headerBottom` is converted to visible coordinates; the sheet moves above the keyboard and keeps its current snap. On blur/resize back, `recomputeGeometry` restores the full height. Listen to `window.resize`, orientation changes, `visualViewport.resize`/`scroll` when available, `document.fonts.ready`, and the media-query change listener.
- **Snap state:** `setSnap(snap, { animate })` updates `data-sheet-snap` on the sidebar, writes `--places-sheet-visible-height`, updates handle `aria-expanded` and `aria-label`, sets or clears body `inert` and `aria-hidden`, and invokes `onSnapChange` only after start. Expanded state is derived from the real offset (`offset < offset.peek - 0.5`), so a degenerate `half` with the same offset as `peek` gets `aria-expanded="false"`, label `Show places list`, inert and `aria-hidden`; `recomputeGeometry` re-runs `updateAria` so resizing between normal and degenerate geometry updates those states. Labels: `peek` or collapsed → `aria-expanded="false"`, `"Show places list"`; `half` expanded → `aria-expanded="true"`, `"Expand places list"`; `full` → `aria-expanded="true"`, `"Collapse places list"`. Click/keyboard cycling uses `nextDistinctPlaceSheetSnap(currentSnap, geometry)` and drag resolution uses `distinctPlaceSheetSnaps`.
- **Click/keyboard cycle:** The handle is a native `<button>`. Its click handler (when not suppressed by a drag) calls `setSnap(nextPlaceSheetSnap(current))`. Enter and Space work through native button activation; no extra key handling is needed.
- **Drag (WEB-PLACES-009):** `pointerdown` on the handle only (active mobile sheet, primary pointer, primary mouse button): capture the current visual height (so grabbing mid-transition freezes the card where it is), derive the start offset from it, call `setPointerCapture`, set `data-sheet-dragging="true"`, remove the transition, and start tracking recent move samples. `pointermove`: `offset = clampPlaceSheetOffset(startOffset + (clientY - startY), geometry)`, write `--places-sheet-visible-height` directly. Track velocity in `px/ms` over the last `100ms` (negative when dragging up). `pointerup`/`pointercancel`: release capture, compute final velocity (0 when no recent move or on cancel), clear `data-sheet-dragging`, resolve `resolvePlaceSheetSnap({ offset, velocityY, geometry })`, and call `setSnap(target)`; a drag moving more than `6px` suppresses only a following non-keyboard compatibility click (`event.detail !== 0`) for up to `500ms`, cleared on the next pointerdown, so Enter/Space still work immediately. A tap or sub-threshold move restores the current snap without firing snap callbacks and lets the click cycle. `pointercancel` resolves with `velocityY = 0`.
- **Callbacks and motion:** Drag movement does not call `onSnapChange`; only the settled snap does, so the map is not refitted or panned during dragging. Geometry updates (`resize`/keyboard) use `animate: false` and then call `onLayoutChange`; breakpoint crossings also call `onSheetModeChange`, which refits the map for the new layout. `mapPaddingBottom()` returns `baseBottomGap + layoutShift + reservedVisibleHeight`, where `reservedVisibleHeight` is `visibleHeight.peek` in `peek`, `visibleHeight.half` in `half` and also `visibleHeight.half` in `full` (the full sheet covers the map; capping at `half` keeps `fitBounds` usable and frames markers for when the sheet comes back down). The sheet handles `data-sheet-animated` itself so tests and reduced-motion rules can see no transition before the first frame or during drag.
- **Inert/focus:** At `peek`, the body gets `inert = true` and `aria-hidden="true"`; at `half`/`full`, both are removed. Before making the body inert, if `document.activeElement` is inside the body, focus the handle so focus is not lost into an inert subtree. Opening keeps focus on the handle; pointer/touch clicks on a place button therefore move focus to the handle only when the sheet collapses. The map remains outside the sheet and is not inert.
- **Root state and theme:** Hidden footer is CSS-only; `SiteFooter`'s theme script still exists and responds to `themechange`/storage changes but is not reachable while hidden. Desktop and no-JS still expose the theme button.

Rejected options:

- Dragging anywhere on the sheet: conflicts with list scrolling, text selection and form controls; handle-only drag is predictable and gives a large 56px target.
- Making the sheet a modal dialog: the map and page are not modal, and at `half` the map above the sheet remains visible and interactive; the sheet is a complementary `<aside>` controlled by a labelled button.
- Persisting the sheet state in the URL/localStorage: not requested; a fresh page load starts at `half` (or `peek` for a URL-selected place), while breakpoint changes preserve the in-memory snap.
- Wiring map callbacks before the map exists: the explicit five-step init order and silent initial placement avoid reading an uninitialised map or marker map.

### Map integration

In `src/scripts/places.ts`:

- `mapPadding()` keeps the existing left/top rules and desktop sidebar offset, and uses `DESKTOP_MEDIA_QUERY` instead of the repeated `"(min-width: 64rem)"` literal. On mobile when the sheet is active, replace the fixed bottom `61px` with `Math.max(61, placesSheet.mapPaddingBottom() + SHEET_TOP_GAP_PX + MAP_MARKER_CLEARANCE_PX)` (the `12px` gap plus `44px` marker clearance); this reserves the base edge/safe-area gap, any keyboard layout shift, the current reserved sheet height (`peek` for `peek`; `half` for `half` and `full`), the gap and marker clearance above the sheet. Vertical padding is then clamped to leave a positive map band. `fitPadding()` builds on `mapPadding()` and clamps its own vertical padding to keep `min(96px, 25% of map height)`.
- Initial `refresh()`/`fitMap()` runs with the sheet at `half`, so initial markers are framed in the visible map area above the half sheet; `full` does not cause zero-height fit math.
- `selectPlace(id)` sets the sheet to `peek` before `revealMarker()` on mobile. `syncPopupPadding()` uses the target snap height and is called before opening the popup; Leaflet's existing non-animated pan reveals the popup above the handle and controls. `popupclose` still clears selection as today.
- When the sheet settles on a new snap, update popup padding; do not refit bounds on snap changes (avoids moving the map while the user is browsing). Vertical map and fit padding is clamped so `topLeft.y + bottomRight.y` leaves a positive map band on short/landscape viewports and with a visual-viewport keyboard shift; `mapPadding()` keeps at least 64px and `fitPadding()` keeps `min(96px, 25% of map height)`; the clamp is a last resort that can reduce sheet clearance on very short maps so the map band never becomes negative. The mobile popup content max-height is `min(11.5rem, calc(100dvh - var(--menubar-height, 5.5rem) - 13rem))` and marker clearance is 44px so selected markers/popups fit above the peek sheet on short screens.
- Closing the area picker popover when the body becomes inert prevents a hidden popover remaining open on the next expansion. This happens in both `onSnapChange` (collapse to `peek`) and `onLayoutChange` (geometry-driven collapse such as a resize to a degenerate `half`), because `updateAria()` can make the body inert without changing the snap state.

### Reuse and code quality (DRY, SOLID, KISS, Boy Scout)

- **DRY:** one pure module owns geometry, viewport adjustment, snap cycling, clamping, drag/fling decisions and layout constants; the controller and CSS read the same constants through published custom properties. `DESKTOP_MEDIA_QUERY` replaces the repeated breakpoint literal in `places.ts`. Existing paper recipes (`.paper-piece--sheet`, tokens, grain, stitched seam) and existing map helpers (`mapPadding`, `fitPadding`, `syncPopupPadding`, `revealMarker`) are reused rather than copied.
- **SOLID:** `src/lib/places-sheet.ts` has one job (pure sheet math); `src/scripts/places-sheet.ts` binds that job to DOM events, focus and CSS; `places.ts` keeps map/list state and calls the sheet for padding and selection. The sheet does not know about Leaflet places, and `places.ts` does not know sheet geometry formulas.
- **KISS:** three snaps, one drag handle, one native button for click/keyboard, one visible-height property for motion, CSS-only footer hiding inside the active state, and no gesture library or new dependency.
- **Boy Scout:** touched files are left cleaner where the work already passes through them — the repeated desktop media query is shared, the sheet constants have one home, comments around `mapPadding()`/`selectPlace()` describe the sheet offset, and new selectors follow existing Places naming and paper custom-property conventions. No unrelated refactors are included.

### No-JS and desktop guarantees

- Base rules remain: no root `data-places-sheet` attribute means no fixed sheet, no hidden footer, no scroll lock, handle `display: none`, sidebar in normal flow below the `50vh` map, footer visible. The no-JS test stays at `390px`.
- At `min-width: 64rem`, the new mobile rules do not match, the controller removes the root attribute/constants/inline geometry and `.places-sheet-body` has no layout effect. The sticky menubar is the only desktop change and does not change initial geometry. Existing desktop tests and footer/theme tests continue to pass.

## Phases and order

### Phase 1 — Sticky `/places` menubar

- Goal: `/places` menubar stays at the top of the viewport while scrolling; all other pages and all initial layouts are unchanged.
- Work: `MenuBar.astro` modifier, `site-chrome.css` sticky rule, `places.css` `scroll-padding-top`, update `WEB-FRAME-002`, adjust unit and e2e assertions (`tests/requirements/site-frame.test.ts`, `tests/site-chrome.e2e.ts`, places sticky check).
- Leaves working: full site with sticky `/places` navbar; no sheet yet; all tests and registry passing.
- Needs: nothing from earlier phases.
- Shares: `--menubar-height` and header measurement from `menubar.ts`; `places.css` later extended by Phase 2.

### Phase 2 — Mobile paper sheet layout, snap controls and map integration

- Goal: Below `64rem` with JavaScript, `/places` presents the floating paper bottom sheet at `half`, hides the footer, locks page scroll, cycles snaps from the handle with correct aria/inert/focus state, recomputes on resize/orientation/keyboard viewport, and collapses to `peek` when selecting a place; map padding and popups account for the sheet. Without JavaScript and at desktop, current layouts remain. No drag gesture yet.
- Work: new `src/lib/places-sheet.ts` geometry/viewport/snap-cycle constants and helpers; new `src/scripts/places-sheet.ts` controller without pointer drag; `PlacesExplorer.astro` handle/body markup; `places.css` active-sheet layout, floating card tokens/styles, handle/body scroll, hidden footer, scroll lock, published custom properties; `places.ts` ordering, `DESKTOP_MEDIA_QUERY`, `mapPadding`/`fitPadding`, `selectPlace`, snap callback, popover close. Update requirements `WEB-FRAME-003`, `WEB-FRAME-004`, `WEB-PLACES-002/003/004/005/006/007` and add `WEB-PLACES-008` as implemented with unit and e2e tests titled `WEB-PLACES-008:`. Update `site-chrome.e2e.ts` footer/sticky expectations and the places mobile layout tests; add no-JS/desktop regression assertions.
- Leaves working: sheet usable with button click/Enter/Space and selection-to-peek; no drag yet; requirement `008` is implemented and tested; all tests and registry passing. `WEB-PLACES-009` is not added to the requirements docs yet, because the registry forbids unimplemented entries.
- Needs: Phase 1 for sticky header/z-index/height assumptions.
- Shares: sheet constants, snap model, DOM attributes and controller with Phase 3.

### Phase 3 — Handle drag, fling snapping and final verification

- Goal: The handle supports mouse/touch drag with clamping and fling/nearest snapping, drag suppresses click, and all accessibility/theme/layout/popup checks and docs are complete.
- Work: add `clampPlaceSheetOffset`/`resolvePlaceSheetSnap`/gesture constants to `src/lib/places-sheet.ts` with unit tests under `WEB-PLACES-009:`; add pointer handlers, velocity tracking, click suppression and `pointercancel` handling to `src/scripts/places-sheet.ts`; add drag/fling e2e tests under `WEB-PLACES-009:`; extend `WEB-PLACES-007` reduced-motion/contrast and `WEB-PLACES-004` sheet clearance tests; add `WEB-PLACES-009` to `docs/requirements/places-page.md` and `docs/requirements/index.md` as implemented with its tests; take desktop/mobile light/dark screenshots; run lint, unit tests, build, Playwright; fresh review.
- Needs: Phase 2 controller/state machine/CSS and callback wiring.
- Leaves working: complete feature and documented requirements; all tests and registry passing.

Order reason: the sticky navbar is independent and low risk; the sheet geometry, layout and snap-control contract is the foundation for the interaction; drag/fling is the riskiest gesture work and goes on top of a working, tested sheet. Splitting the new requirements into `008` (layout/snap controls) and `009` (drag) keeps every phase's requirement docs truthful under the registry test. All phases share the `/places` build, `--menubar-height`, the `placesReady` initialisation path and the places e2e helpers.

## Risks and edge cases

- **Footer hides the theme toggle on mobile `/places` while the sheet is active** — accepted per the user's decision; footer remains on desktop and no-JS; theme still follows saved/system preference. Documented in `WEB-FRAME-003`/`WEB-FRAME-004`; tests check hidden footer on mobile `/places` plus visible footer on other paths and desktop.
- **Sticky header stacking and shadow** — use `z-index: 2000` above sheet (`1500`), sidebar (`1100`) and Leaflet (`≤1000`); verify header stays clickable over map and sheet and the SVG drop shadow is not clipped.
- **Footer rule load order** — `places.css` is loaded before BaseLayout styles; scope footer hiding with `:root[data-places-sheet="active"] .site-footer` (higher specificity than `.site-footer`) and verify computed `display: none` at `390px` and desktop `display: flex`.
- **Sheet constants drift** — keep gap, peek, top gap, fractions and thresholds in `src/lib/places-sheet.ts`; the controller writes the CSS-facing numbers as custom properties before activation. Tests assert computed sheet geometry matches those values rather than hard-coding duplicates.
- **Initial map sizing and callback timing** — the controller activates the sheet layout before Leaflet constructs the map and applies the initial snap silently; callbacks are wired only after markers exist. Test a clean load with `?place=` and without it.
- **Short/landscape viewports** — formulas clamp `fullHeight` to at least `peek` and `half` to at most `full`; test `320×568`, `390×844`, `844×390` and `768×1024` for no overlap with menubar, no horizontal overflow and usable controls.
- **Map fit with large bottom padding** — `full` uses the `half` padding for fitting so available map height is never zero; `peek`/`half` reserve visible sheet height; tests check markers above the half sheet and popup/marker clear of the peek handle, zoom and attribution at `320px` and `390px`.
- **Popup hidden behind an opened sheet** — opening the sheet to `half`/`full` does not close an already-open popup; it is behind the sheet until the sheet returns to `peek`. Selecting a place always collapses to `peek` before revealing; existing close/selection sync is unchanged.
- **Selection while focus is inside the list** — body becomes `inert`; focus must move to the handle first; test keyboard Enter on a place button and assert `document.activeElement` is the handle and the body is inert/aria-hidden.
- **Resize, orientation, fonts and on-screen keyboard** — `computePlaceSheetViewport` converts header/bottom coordinates for the visible viewport and turns the keyboard/pan gap into `layoutShift`; geometry updates apply without animation and reapply the stored snap. `visualViewport.resize`/`scroll`, `window.resize`, `document.fonts.ready` and media-query changes trigger `recomputeGeometry()`. Unit tests cover the pure viewport/geometry math; Playwright covers window/breakpoint resize and a manual mobile keyboard check covers the iOS visual-viewport path where Playwright cannot emulate the keyboard.
- **Drag conflicts with click and text selection** — `touch-action: none` and `user-select: none` on the handle only; pointer capture; suppress click after >`6px` movement; `pointercancel` snaps back without fling; click/Enter/Space still cycles; test mouse drag up/down, fling threshold, clamping and keyboard cycle.
- **Inert support and hidden content** — modern browsers support `inert`; set both `inert` and `aria-hidden` at `peek`, clear both when open; body scroll position is preserved because the body is not `display: none`.
- **Area picker inside a scrolling sheet** — the area popover lives in the sheet body's scroll container, closes when snapping to `peek`, and must stay keyboard/outside-click operable at `390px`; add a mobile area-picker test inside the open sheet.
- **Registry status during phases** — do not reference new files in requirement docs before creating them, and only add a new requirement id to `index.md`/area docs in the phase where its code and `id:`-prefixed tests exist and it is marked `implemented`.
- **CSS specificity and desktop isolation** — keep all new layout rules inside `@media (max-width: 63.999rem)` and `:root[data-places-sheet="active"]`; keep base `.places-sidebar` and desktop `@media (min-width: 64rem)` blocks intact so existing unit/source tests and desktop e2e pass unchanged.
