# Interactive places map — Analysis

Date: 2026-12-19

Plain words for the why and the what. Exact names for technical things.

## The ask

Bring back the purpose of the old [archive/places.html](https://github.com/csiew/csiew.github.io/blob/master/archive/places.html) page on the current site as a new `/places` page. Instead of a hard-coded list of Google Maps links, the new page is an interactive OpenStreetMap with a sidebar list of locations. The list can be searched, filtered and grouped. Locations live in one JSON file. The old page's locations are not inherited; the 12 Google Maps links supplied by the user seed the first entries.

Expected result:

- A new `/places` route with a `Places` tab in the global menubar.
- A full-bleed OpenStreetMap view with a sidebar panel overlay on desktop and a stacked map/list layout on narrow screens.
- A list that can be searched by text, filtered by category, area and tag, and grouped by area, category or none.
- The list, map markers, URL query string and selected place stay in sync.
- The page works progressively: without JavaScript the list and Google Maps links are still readable, and the map shows a short fallback message.
- Locations are stored in `src/data/places.json` and validated at build time.
- The site's existing requirements docs and tests are updated for the new tab, route, layout exception and hidden profile card on `/places`.

What must not change:

- Existing pages (`/`, `/projects`, `/posts`, `/tags/<tag>`, `/404`), their layouts and metadata.
- Retired routes (`/feed`, `/about`, `/contact`, `/interests`) stay absent and return 404.
- The global menubar, footer, theme cycle, taped profile card on every other page, homepage contact card and content typography keep working as before.
- The old `csiew.github.io` repository and archive page are not touched.

This step is analysis only. No application code has been changed.

## Why it is needed

The old page was a hand-written HTML list split between Penang and Melbourne, with Google Maps links and short recommendations such as “Recommended: Wan Tan Mee”. It was useful to share with friends and family, but it could not be searched, filtered, plotted on a map, or grown without editing HTML.

The new page keeps the useful part — a curated set of places with short notes and Google Maps links — while making it easy to browse across suburbs, cities and countries from one map and one sidebar. Storing locations in one JSON file makes adding a place a small edit instead of a page rewrite.

## Decisions from the interview

- Where the page lives and how visitors reach it — add a fourth top-level menubar tab `Places` at `/places`, using purple `#9c82e0` (the first unused menubar palette colour) — the user chose a first-class tab over an unlisted page or footer link.
- Layout width — full-bleed map with a sidebar panel overlay on desktop, and the sidebar list stacked below the map on narrow screens — the user chose the largest map canvas instead of keeping the shared 50rem column.
- Place data fields — a core record with notes: `id`, `name`, `category` (`eat` or `visit`), `tags`, `country`, `city`, `suburb`, `address`, `latitude`, `longitude`, `googleMapsUrl`, `notes`, and optional `website` — enough for search, filters, grouping and old-page style recommendations; volatile Google details such as rating and opening hours are left to the Google Maps link.
- Search, filters and grouping — one search box matching name, notes, tags, address and area; single-choice dropdown filters for Category, Area (country, city or suburb with hierarchy) and Tag; a Group by dropdown with Area (country > city > suburb, default), Category and None; map and list stay in sync; visible result count, empty state and Clear filters — the user chose the three-filter model over a reduced or chip-based variant.
- Sidebar on desktop and mobile — on desktop (at least 64rem wide) the map fills the viewport area below the menubar and the sidebar is a ~20rem scrollable overlay panel on the left, with the footer below the map section; on narrow screens the map is a fixed-height full-width band at the top (about 50vh) and the sidebar controls and list flow below it — the user chose the stacked mobile model over a bottom sheet or collapsible panel.
- Profile photo card on `/places` — hide the taped profile card on `/places` at every width so it never overlaps the map or sidebar; keep it on every other page — adds a narrow exception to the shared profile-card requirement.
- Shareable state — keep search text, filters, grouping and selected place in the page URL query string and restore them on load — the user chose shareable, bookmarkable views over in-memory-only state.
- No-JavaScript and quality bar — progressive enhancement: Astro server-renders the full list grouped by area with text and Google Maps links, the map shows a fallback message without JavaScript, interactive controls only appear when the script is ready; Leaflet is installed from npm (not a CDN), OSM tiles carry proper attribution, overlapping markers cluster; keyboard operability, visible focus, reduced-motion support, no horizontal overflow from 320px to 1920px, usable light and dark themes — matches the rest of the site.
- Adding places — hand-edit `src/data/places.json` with a small validation check (build/test failure on missing fields, bad coordinates, duplicate ids or unknown categories). No scraper or Google Places API helper. For the 12 supplied links, fill verified data: name, pin coordinates, canonical Google Maps URL, address and area fields from lookup, category `eat`, and only obvious tags from the names; leave `notes` empty for the user to fill later.
- Requirements docs — create a new `places-page` area (`WEB-PLACES-*`) and update the `site-frame` requirements and matching tests where behaviour changes (four tabs, `/places` route, purple page colour, full-bleed exception, profile card hidden on `/places`).

## What the project promises today

Read from `docs/requirements/index.md` and the three area files:

- `site-frame` (13 requirements)
  - `WEB-FRAME-001`: paper/ink tokens, eight palette colours (including purple `#9c82e0`), Miranda Sans faces, dark theme values and glyph helper classes.
  - `WEB-FRAME-002`: every page renders `MenuBar` with exactly `Home`, `Projects` and `Posts` tabs; the current page has `aria-current="page"`; tag and 404 pages have no active tab.
  - `WEB-FRAME-003`: shared footer with copyright, RSS and one theme button; no contact links or shuffle control.
  - `WEB-FRAME-004`: footer theme button cycles Auto → Light → Dark, stores under `localStorage` key `theme`, applies before paint.
  - `WEB-FRAME-005`: retained routes and auxiliary endpoints keep working with canonical/social/JSON-LD/feed metadata; no `/feed`, `/about`, `/contact` or `/interests` route is emitted.
  - `WEB-FRAME-006`: `/404` renders `404.`, `lost-page` glyph, home link and `noindex`.
  - `WEB-FRAME-007`: visible focus outlines on links/buttons, selectable body text, transitions/animations removed or shortened under `prefers-reduced-motion: reduce`; limits all areas.
  - `WEB-FRAME-008`: `PAGE_META` maps home to yellow `#f4d23c`, projects to orange `#f06a2c`, posts to teal `#43c6ac`, tags to green `#6dbe4e`, 404 to blue `#3ba6dd`; `MENU_TABS` carries Home, Projects and Posts; `MenuBar` draws one felt-textured SVG sheet from measured tab boxes with no-JS CSS fallback.
  - `WEB-FRAME-009`: shared pictogram glyph library (no food/map glyphs).
  - `WEB-FRAME-010`: `main`, `nav.menubar-tabs` and `.site-footer` are constrained to the centered `--content-width: 50rem` outer column with `--gutter`; full-width backgrounds and `.menubar-band` stay full bleed.
  - `WEB-FRAME-011`: shared craft rendering primitives (not affected).
  - `WEB-FRAME-012`: profile photo favicon `/profile-256.jpg` on every page and 512px social image on the homepage.
  - `WEB-FRAME-013`: taped profile photo card between menubar and main on every route; desktop shows it absolutely positioned left of the centered column on all pages; narrow screens show it in flow only on the homepage.
- `home-page` (5 requirements): three-stanza homepage, word-adjacent glyphs, static no-shuffle behaviour, responsive fit and stitched leather contact card. Not affected.
- `content-pages` (6 requirements): project/post indexes, detail articles, tag index and inner-page readability. Not affected.

Gaps and conflicts:

- There is no requirement area for a places page, map interaction, place data file or URL state.
- `WEB-FRAME-002` (three tabs), `WEB-FRAME-005` (retained route list lacks `/places`), `WEB-FRAME-008` (colour map lacks `places`), `WEB-FRAME-010` (every page in the 50rem column) and `WEB-FRAME-013` (profile card on every route) conflict with the agreed changes and must be updated.

## What exists today

- Static Astro site (`astro` 7.5.2, `pnpm` package manager `12.30.1`, Node `>=22.23.4`), output `dist/`, deployed via Netlify (`pnpm build`).
- `src/layouts/BaseLayout.astro` takes `title`, `description`, `pathname`, `page`, `flushMain` and optional metadata/structured data. It renders `MenuBar`, `ProfileCard` (`showInFlow={page === "home"}`), `main#main` and `SiteFooter`, and imports shared styles (`main.css`, `site-chrome.css`, `link-list.css`, `surfaces.css`, `stitching.css`, `home.css`, `article.css`, `project.css`, `not-found.css`). There is no way to hide `ProfileCard` on a route or widen `main` beyond the shared column today.
- `src/styles/main.css` defines the shared tokens, `main` (`width: min(100%, var(--content-width)); margin: 0 auto; padding: ...`), `main.main--flush` (`padding: 0`), `.page-title`, focus styles and reduced-motion rules. `main` must stay unpositioned for the menubar shadow (asserted by `WEB-FRAME-013` test).
- `src/lib/pages.ts` defines `PageKey = "home" | "projects" | "posts" | "tags" | "not-found"`, `TabKey = "home" | "projects" | "posts"`, `MENU_TABS` (three tabs) and `PAGE_META` (five keys). No `places` key, tab or colour.
- `src/components/MenuBar.astro` renders one SVG sheet, loops `MENU_TABS` to create tab links, inactive dyes and stitch paths, and reads `PAGE_META[page]`. `src/scripts/menubar.ts` measures live tab boxes on load/resize and calls `buildMenubarSheetGeometry` from `src/lib/craft/chrome/menubar.ts`; the geometry code handles an arbitrary number of tabs, but the CSS tab sizing has been tuned for three tabs.
- `src/styles/site-chrome.css` styles `.menubar-tabs` (gap `clamp(0.7rem, 1.2vw, 1.05rem)`, padding `0.75rem calc(var(--gutter) + var(--tab-fillet)) 0 var(--gutter)`), `.menubar-tab` (font `clamp(1.05rem, 2.2vw, 1.75rem)`, horizontal padding `clamp(1rem, 1.8vw, 1.5rem)`) and the desktop profile card at `min-width: 64rem`.
- Existing pages use `src/pages/projects/index.astro` / `src/pages/posts/index.astro` style directories and `BaseLayout`; no `src/pages/places/` directory exists.
- No JSON data folder under `src/` (`src/data/` does not exist). No Leaflet or other map dependency in `package.json`. No `places` components, scripts, styles or tests.
- Tests that will be affected:
  - `tests/requirements/site-frame.test.ts` asserts the three tab labels/hrefs, the exact five `PageKey` values, `PAGE_META` colours, `MENU_TABS` contents, the page-props table (add `src/pages/places/index.astro` `page="places"`), the 50rem centered-column CSS for `main` / `.menubar-tabs` / `.site-footer`, and the exact `ProfileCard` placement regex.
  - `tests/site-chrome.e2e.ts` asserts three nav links, tab count 3, no overflow at 320px/390px for `/`, `/projects`, `/posts`, menubar geometry counts (active stitches 3, inactive stitches 6 or 9, inactive dyes 2 or 3), inactive dye colours, active padding-left ≥ 15px at 390px and ≥ 23px for desktop tabs, centered geometry on non-home pages, and the profile card visible on every desktop page.
  - `tests/integration/build-and-routes.test.ts` and `.e2e.ts` list retained routes (`/`, `/posts`, `/projects`, RSS/XML/robots/sitemap, 404) and assert `/feed`, `/about`, `/contact`, `/interests` stay absent/404. `/places` is not listed yet.
  - `tests/route-retirement.test.ts` checks retired source files; unaffected.
  - `tests/rendering/craft-library.test.ts` uses fixture tab arrays (not `MENU_TABS`); expected to pass unchanged, but rerun after menubar changes.
- Pre-existing uncommitted work in the working tree: `package.json` changes `packageManager` to `pnpm@12.30.1` and `pnpm-lock.yaml` has 177 added lines. Preserve these changes when adding dependencies.

## Reference findings

From the old `csiew.github.io/archive/places.html`:

- Intro explained the page is places to visit and eat at, aimed at friends/family visiting Penang or Melbourne, with room to expand to other cities.
- Locations were grouped under two areas: Penang (Island), Malaysia and Melbourne, Australia.
- Each area had “Places to visit” and “Places to eat”, with subcategories such as Asian/Traditional, Hawker, Western/Fusion, Cafe/Snacks, Markets, CBD, Further out, Breakfast, European, Fusion and Snacks.
- Each entry was a Google Maps link, sometimes followed by a short parenthetical note such as “Recommended: Wan Tan Mee”, “Dim Sum” or “awesome schnitzels, lots of really nice cakes too”.
- There was no map, no search/filter, no data file and no shareable state; all markup was hardcoded HTML.

From the 12 supplied Google Maps short links (resolved via HTTP redirect using a mobile browser user agent; desktop requests receive a JavaScript lite page with no redirect):

| Short link | Place name | Pin coordinates (lat, lng) | Area from OpenStreetMap reverse lookup |
| --- | --- | --- | --- |
| `YTo9RqzxbLpotL9n8` | 雲吞面之家 Pulau Tikus Wan Tan Mee House | 5.4305721, 100.3125374 | Pulau Tikus, George Town, Penang, Malaysia |
| `vFst34pmwJXP9cjq9` | L Kitchen | 5.4187414, 100.3322648 | Dato Keramat, George Town, Penang, Malaysia |
| `7vVJVmxoNweYVaSf7` | Buono Gelato | 5.4185865, 100.3325813 | Dato Keramat, George Town, Penang, Malaysia |
| `vF3VigLBiuJiTXKq7` | Hema Hema Ice Cream | 5.4179464, 100.3339185 | Sungai Pinang, George Town, Penang, Malaysia |
| `HRtoCk4BtkdUXX969` | Aokuma | -37.8213241, 145.0259670 | Hawthorn, Melbourne, Victoria, Australia |
| `FB8besCwLozGn9mj9` | Old Quarter - Pho Ly Quoc Su | -37.8217774, 145.0357188 | Hawthorn, Melbourne, Victoria, Australia |
| `8Nyt6y6AayrxZobg8` | Kakilang Char Koay Teow CBD | -37.8127368, 144.9675725 | Melbourne CBD, Victoria, Australia |
| `RtFhT6EvZkfCxbZS7` | Pochana Melbourne | -37.8129003, 144.9670263 | Melbourne CBD, Victoria, Australia |
| `Gfw6444fYNyeav2W8` | Yaowarat | -37.8116564, 144.9669702 | Melbourne CBD, Victoria, Australia |
| `oaffJSaYAY4decS48` | Kikanbo Melbourne | -37.8100324, 144.9616668 | Melbourne CBD, Victoria, Australia |
| `x3L9So11zhqNcn9d6` | Surasang Melbourne | -37.8090417, 144.9618976 | Melbourne CBD, Victoria, Australia |
| `A98V2uHPj4K1WZ8KA` | Katsuhon | -37.8137557, 144.9607363 | Melbourne CBD, Victoria, Australia |

Notes on the link data:

- Use the place pin coordinates from the resolved URL (`!8m2!3d<lat>!4d<lng>`), not the `@<lat>,<lng>` viewport centre, which can differ.
- All 12 example places are food/drink places, so their seeded `category` is `eat`; no `visit` example is in this batch.
- The resolved canonical `https://www.google.com/maps/place/...` URL should be stored without the short-lived `?entry=tts&g_ep=...&skid=...` tracking query.
- Around-the-corner coordinates in Melbourne CBD (Yaowarat, Kikanbo, Surasang, Katsuhon, Pochana, Kakilang) are close enough that marker clustering is important at city/world zoom levels.

## Everything else that must change

- `src/lib/pages.ts` — add `"places"` to `PageKey` and `TabKey`; add `{ key: "places", label: "Places", href: "/places", colour: "#9c82e0" }` to `MENU_TABS`; add `places: { colour: "#9c82e0", activeTab: "places" }` to `PAGE_META`.
- `src/layouts/BaseLayout.astro` — add an optional `fullBleedMain?: boolean` prop that adds a `main--full-bleed` class alongside the existing `main--flush` pattern, pass it from the places page, and skip `ProfileCard` when `page === "places"`. Keep `main` unpositioned globally; the map stage itself can be `position: relative`.
- `src/components/MenuBar.astro` — loops `MENU_TABS` already; verify the SVG sheet, dyes and stitches render correctly with four tabs. No structural change expected, but `tests/site-chrome.e2e.ts` count assertions change.
- `src/scripts/menubar.ts` — during its existing `buildMenubar` run (initial load, resize and `document.fonts.ready`), set `--menubar-height` on `document.documentElement` from the measured header height. The places page consumes this shared value instead of measuring the menubar again; other pages are unaffected.
- `src/styles/site-chrome.css` — make four menubar tabs fit at 320px and 390px without horizontal overflow while keeping the base `.menubar-tabs` declaration, equal tab heights and touch-friendly height (specifics in the Solution section).
- `src/styles/main.css` — add `main.main--full-bleed { width: 100%; padding: 0; }` next to the existing `main.main--flush` rule; leave the base `main` centered rule and unpositioned `main` intact.
- New `src/data/places.json` — initial 12 entries as plain objects in the agreed schema.
- New `src/lib/places.ts` — pure, browser-safe module (no DOM, Node APIs or JSON side effects): `PlaceCategory`, `Place`, `PLACE_CATEGORIES`, `validatePlaces`, `slugify`, search/filter helpers, area options and keys, grouping by area/category/none, result counts, and `PlacesState` / `DEFAULT_PLACES_STATE` / `parsePlacesState` / `serializePlacesState`. Imported by the page (validation), the Astro component (default grouping/options), the browser script (live state/filtering/grouping) and the unit tests, so this logic exists once.
- New `src/pages/places/index.astro` — imports `src/data/places.json`, validates it with `validatePlaces` at module top (so invalid JSON fails `astro build`), imports `src/styles/places.css` and the third-party CSS (`leaflet/dist/leaflet.css`, `leaflet.markercluster/dist/MarkerCluster.Default.css`) in the page frontmatter so they bundle only for `/places`, and renders `BaseLayout` with `page="places"`, `fullBleedMain`, title `Places | Clarence Siew`, description and pathname `/places`, with `PlacesExplorer` inside.
- New `src/components/PlacesExplorer.astro` — renders inside `BaseLayout`'s existing `main#main` (no nested `<main>`): sidebar heading/intro, server-rendered controls (hidden until JS), server-rendered single list of place items grouped by area (usable without JS), empty-state markup (hidden), map container plus sibling fallback message, and embedded JSON payload for the script.
- New `src/scripts/places.ts` — browser script bundled only for `/places`: imports the pure helpers from `src/lib/places.ts`, `leaflet` and `{ MarkerClusterGroup } from "leaflet.markercluster"`; hydrates controls from URL state, filters/groups by moving the existing server-rendered item nodes (no second item template), initialises the map from the embedded JSON so every place has a marker, manages selection/popups, fits bounds and updates the URL with `history.replaceState`. It does not re-measure the menubar (uses `--menubar-height`).
- New `src/styles/places.css` — full-bleed map stage, desktop overlay sidebar with internal scrolling, narrow-screen stacked map/sidebar, controls/list/item/popup/Leaflet control styles using site tokens, `[hidden]` rules, focus and selected states, responsive rules, light/dark theme support. Imported only by the places page.
- `package.json` and `pnpm-lock.yaml` — add runtime dependencies `leaflet@^1.9.4` and `leaflet.markercluster@^2.0.0` (2.0 is ESM, supports Leaflet 1.9 and 2.0, ships its own types and has accessible keyboard cluster buttons), and dev dependency `@types/leaflet@^1.9.23`. Do not add the outdated `@types/leaflet.markercluster` (it types the global 1.x factory, not the 2.0 named export); the existing `skipLibCheck: true` in `tsconfig.json` lets `astro check` accept the 2.0 declarations against `@types/leaflet` 1.9 (verified with `tsc`). Preserve the existing `packageManager: "pnpm@12.30.1"` change.
- `astro.config.mjs` — no change expected; sitemap automatically includes `/places` (verify `dist/sitemap-index.xml` entries in tests).
- Tests:
  - New `tests/places/places.test.ts` — schema validation (real data file and invalid fixtures), pure search/filter/group/area/query helpers, and server-rendered page contract (title, canonical, fallback list/links, hidden controls, embedded data).
  - New `tests/places/places.e2e.ts` — map initialises with OSM attribution, markers/clusters, selecting a clustered place reveals its marker, search/filter/group behaviour, count/empty state/Clear filters, list-marker selection sync, URL query restore/update, keyboard/focus, responsive layout at 320/390/768/1440/1920, light/dark themes, no-JS fallback, and Leaflet assets/tiles only on `/places`; intercept OSM tile requests with a stub so tests do not depend on external network.
  - Update `tests/requirements/site-frame.test.ts` — `WEB-FRAME-002` four tabs and `/places` page props; `WEB-FRAME-008` places colour, active tab and menubar height property; `WEB-FRAME-010` full-bleed exception wording/rule; `WEB-FRAME-013` conditional profile card hidden on `/places`.
  - Update `tests/site-chrome.e2e.ts` — four nav links and tab count 4, geometry counts for four tabs (inactive stitches 9/12, inactive dyes 3/4 including purple, active padding-left ≥ 15px at 390px and ≥ 23px desktop), 320px/390px overflow checks include `/places`, profile card checks expect no card on `/places` while still visible on other desktop pages.
  - Update `tests/integration/build-and-routes.test.ts` and `.e2e.ts` — add `/places` and `dist/places/index.html` to retained routes; keep retired routes absent.
- Requirements docs:
  - New `docs/requirements/places-page.md` with Code listing `src/pages/places/index.astro`, `src/components/PlacesExplorer.astro`, `src/lib/places.ts`, `src/scripts/places.ts`, `src/styles/places.css`, `src/data/places.json`.
  - Update `docs/requirements/index.md` — area definition text (four areas), add `places-page` row and requirement list, update links.
  - Update `docs/requirements/site-frame.md` — `WEB-FRAME-002`, `WEB-FRAME-005`, `WEB-FRAME-007` limits, `WEB-FRAME-008` (Place tab/colour and `--menubar-height`), `WEB-FRAME-010`, `WEB-FRAME-013`, and area `Covers`/`Code` notes as needed.
- No changes to `src/pages/index.astro`, homepage components/styles, content pages, `src/components/ProfileCard.astro`, footer, feed endpoints or old archive repo.

## What is missing

- `leaflet`, `leaflet.markercluster` and `@types/leaflet` are not installed.
- No places data file, schema validation, page, component, script, styles or tests exist.
- `places` is not a `PageKey`/`TabKey`, has no menubar tab and has no `PAGE_META` colour.
- `BaseLayout.astro` has no `fullBleedMain` prop and no way to hide `ProfileCard`; `src/scripts/menubar.ts` does not publish `--menubar-height` yet.
- Menubar CSS has not been tested with four tabs at 320px/390px; current sizing is expected to overflow and needs a responsive adjustment.
- The initial 12 records' `address` values are not yet captured in a JSON file; they will be filled during implementation from Google Maps place listings and OpenStreetMap reverse lookup, then reviewed by the user. `tags` will be limited to obvious name-derived tags and `notes` will be empty strings.
- No Google Places API key or place helper script exists or is needed.

## Requirement changes

- Add: `WEB-PLACES-001` — Places JSON data and validation — must do — `places-page` — `src/data/places.json` holds an array of place records with `id`, `name`, `category` (`eat` or `visit`), `tags`, `country`, `city`, `suburb`, `address`, `latitude`, `longitude`, `googleMapsUrl`, `notes`, optional `website`; pure `validatePlaces` in `src/lib/places.ts` validates required fields, types, coordinate ranges, category values, URL scheme/exact allowed hosts, unique kebab-case ids, trimming/lower-casing/unique tags and unambiguous area slugs, and is called by the page at build time and by tests so invalid data fails with a clear index/id message.
- Add: `WEB-PLACES-002` — Places page route, shell and static list — must do — `places-page` — `/places` renders under `BaseLayout` with `page="places"`, `fullBleedMain`, an `h1` reading `Places.`, canonical/social metadata, full-bleed map stage, sidebar panel and one server-rendered grouped list containing every place's name, category, area, address, notes, tags and external Google Maps link; controls are server-rendered but hidden until JavaScript runs, and the list plus a visible map fallback message remain usable with JavaScript disabled.
- Add: `WEB-PLACES-003` — Searchable, filterable and groupable list — must do — `places-page` — text search matches name, notes, tags, address and area fields (country, city, suburb; not the category value); Category (All/Eat/Visit), Area (All or a hierarchical country/city/suburb value) and Tag (All/each tag) are single-choice controls; Group by offers Area (country > city > suburb, default), Category and None; controls update list and map live, show visible/total count, show an empty state with Clear filters (resets search, category, area, tag and selection, keeping the grouping choice), and mark the selected place.
- Add: `WEB-PLACES-004` — OpenStreetMap map, markers and list sync — must do — `places-page` — Leaflet 1.9 and `leaflet.markercluster` 2.0 are bundled from npm; the map uses the OpenStreetMap standard tile layer with visible attribution, keeps the zoom control top-right away from the sidebar, shows only filtered markers, clusters overlapping markers, reveals a clustered marker with `zoomToShowLayer` when selected from the list, fits bounds to the filtered set (single/zero-result cases handled), opens a popup with place details and Google Maps link, and keeps selected state in sync between list items and markers in both directions.
- Add: `WEB-PLACES-005` — Shareable URL query state — must do — `places-page` — search text (`q`), `category`, `area`, `tag`, grouping (`group`) and selected place (`place`) are parsed and validated from the query string on load and written back with `history.replaceState`; invalid or unknown values are ignored safely, defaults are omitted, the selected place hidden by filters is cleared, and a valid `place` selects/reveals its marker after map init.
- Add: `WEB-PLACES-006` — Responsive full-bleed layout — must do — `places-page` — at `min-width: 64rem` the full-bleed map stage fills `calc(100dvh - var(--menubar-height))` below the menubar (with a CSS fallback when `--menubar-height` is unavailable), the ~20rem sidebar panel overlays the left side with its own scrolling list and the footer follows below; below `64rem` the map is a full-width ~50vh band at the top and the sidebar flows below it; layouts have no horizontal overflow from 320px to 1920px and the map fallback message is not hidden under the sidebar; the profile card is absent on `/places` (via `WEB-FRAME-013`).
- Add: `WEB-PLACES-007` — Progressive enhancement, accessibility and performance — how well — `places-page` — without JavaScript the controls are hidden and the static list/fallback remains; with JavaScript controls have labels, the search form prevents default submission, result counts use `aria-live`, place-name controls are buttons when JS is active and fallback links without JS, group headings are real headings, selected buttons carry `aria-current="true"`, markers are keyboard operable with accessible names, visible focus is preserved, external links use `target="_blank"` with `rel="noreferrer"`, reduced-motion disables map/cluster animations and transitions, light/dark themes stay legible, and Leaflet assets/tiles are only requested on `/places`.
- Change: `WEB-FRAME-002` — menubar tabs become `Home`, `Projects`, `Posts`, `Places`; `/places` activates `Places`, tag and 404 pages still have no active tab.
- Change: `WEB-FRAME-005` — retained routes and build/sitemap checks include `/places`; existing metadata rules apply and retired routes stay absent.
- Change: `WEB-FRAME-007` — limits links add the new `WEB-PLACES-*` requirements.
- Change: `WEB-FRAME-008` — `PAGE_META` adds `places: { colour: "#9c82e0", activeTab: "places" }` and `MENU_TABS` adds the `Places` tab; menubar geometry/no-JS fallback still applies with four tabs, fits at 320px/390px, and `menubar.ts` publishes the measured `--menubar-height` custom property.
- Change: `WEB-FRAME-010` — centered 50rem column applies to every page except the `/places` map stage, which is full-bleed inside `main` via `main--full-bleed`; menubar tabs and footer remain aligned to the centered column.
- Change: `WEB-FRAME-013` — profile card renders on every route except `/places`, where it is hidden at all widths; desktop/mobile positioning rules are unchanged elsewhere.
- New area, split or move: create new area `places-page` (`docs/requirements/places-page.md`); no existing area is split, merged or renamed and no existing requirement moves.

## Solution

### Architecture and code-quality notes

- DRY: one pure module `src/lib/places.ts` owns validation, search, filters, area options, grouping and URL state and is imported by the page, component, browser script and unit tests. Place item markup is server-rendered once in `PlacesExplorer.astro`; the browser script moves/filters those existing DOM nodes rather than re-rendering another item template. Controlled select options and the empty state are also rendered once in Astro and revealed/toggled by the script. Menubar height is measured once in `src/scripts/menubar.ts` and shared through `--menubar-height`. Existing site tokens, list/rule patterns and the `.main--flush`/`.main--full-bleed` main-modifier pattern are reused instead of new parallel systems.
- SOLID: `src/lib/places.ts` stays pure and browser-safe (no DOM, Node APIs or JSON import side effects) with one job per exported helper; `src/scripts/places.ts` owns only browser DOM/Leaflet orchestration; `BaseLayout.astro` gains the generic `fullBleedMain` prop rather than hardcoding places styles; `MenuBar` stays data-driven from `pages.ts`.
- KISS: one JSON array, native `<select>` filters and search input, Leaflet raster OSM tiles, no framework, no state library and no API keys.
- Boy Scout rule: touched files are left cleaner where it directly helps this work — the new main modifier sits beside `.main--flush`, the shared menubar script now exposes its existing measurement instead of duplicating it, and affected tests are updated to the four-tab reality with explicit places expectations. No unrelated refactors are included.

### Route, frame and page structure

- Add `/places` via `src/pages/places/index.astro`: import `places.json`, validate with `validatePlaces` at module top, import `src/styles/places.css` plus `leaflet/dist/leaflet.css` and `leaflet.markercluster/dist/MarkerCluster.Default.css` in the page frontmatter, and render `BaseLayout` with `page="places"`, `fullBleedMain`, title `Places | Clarence Siew`, description “Places to visit and eat at, plotted on a map.” and pathname `/places`.
- `BaseLayout.astro`:
  - Render `ProfileCard` only when `page !== "places"`, keeping the existing markup order for other pages.
  - Add `fullBleedMain?: boolean` and apply `class:list={{ "main--flush": flushMain, "main--full-bleed": fullBleedMain }}` to `main#main`; keep the base `main` rule and unpositioned `main` intact. The menubar tab row and `.site-footer` stay constrained to the centered 50rem column.
- `src/components/PlacesExplorer.astro` renders inside that single `main#main`:
  - `section.places-explorer` containing `aside.places-sidebar` (overlay panel on desktop, normal flow on narrow screens) and `div.places-map-stage` (final implementation puts `div.places-map-stage` first in DOM for narrow-screen focus order while desktop keeps the absolute sidebar overlay; see Phase 2 plan).
  - Sidebar: `h1` “Places.”, a short one-line intro, `form.places-controls[role="search"]` with `hidden` (search input, Category/Area/Tag/Group by `<select>`s, results count paragraph with `aria-live="polite"`, Clear filters `<button type="button" disabled>`) — all options rendered server-side from the validated data — plus `div[data-places-list]` containing the single server-rendered list grouped by area (nested headings `h2` country → `h3` city → `h4` suburb, items in deterministic name order) and a `p.places-empty[hidden]` with a second `Clear filters` button for the empty state.
  - Each list item is `<li class="place-item" data-place-id="...">` with a `.place-card` containing:
    - `.place-name` with a JS-only `<button type="button" class="place-select" data-place-select hidden>` to select on the map, and a no-JS fallback `<a class="place-name-link" href={googleMapsUrl} target="_blank" rel="noreferrer">Name</a>`. With JavaScript, `[data-places-ready]` hides the fallback link and reveals the button, so the control's semantics match its action (select in page vs open Google Maps). Item names are not headings; only group headings use heading levels.
    - `.place-details` with category, area line, address, tags, notes (omitted when empty), optional website link and a separate always-present Google Maps link (`target="_blank" rel="noreferrer"`).
  - Map stage: `<div class="places-map" data-places-map role="region" aria-label="Map of places"></div>` (visible, empty container) plus a sibling `<p class="places-map-fallback" data-places-map-fallback>The interactive map needs JavaScript. All places are listed alongside.</p>`; the script hides the fallback when the map is ready. Keeping the fallback outside the map container avoids Leaflet clearing it or a hidden zero-size map at init.
  - A non-executed `<script type="application/json" data-places-data>` payload containing the validated places array (escape `<`, `>`, `&` as `\u003c`, `\u003e`, `\u0026`). It is the single data payload for the script; item markup itself is not rebuilt from it.

### Data file and schema

- `src/data/places.json`: top-level array of place objects in this shape (`website` is optional and omitted from the initial entries):

```json
{
  "id": "wan-tan-mee-house",
  "name": "Wan Tan Mee House",
  "category": "eat",
  "tags": ["wan tan mee"],
  "country": "Malaysia",
  "city": "George Town",
  "suburb": "Pulau Tikus",
  "address": "Pulau Tikus, George Town, Penang, Malaysia",
  "latitude": 5.4305721,
  "longitude": 100.3125374,
  "googleMapsUrl": "https://www.google.com/maps/place/...",
  "notes": ""
}
```

- `src/lib/places.ts`:
  - Types `PlaceCategory = "eat" | "visit"`, `Place`, `PlaceFilters`, `PlaceGrouping = "area" | "category" | "none"`, `PlacesState` (fields `query`, `category`, `area`, `tag`, `group`, `selectedPlaceId`), `DEFAULT_PLACES_STATE`.
  - `validatePlaces(input: unknown): Place[]` throws one `Error` listing every problem with its array index/id: top-level array, required non-empty trimmed strings (`id`, `name`, `country`, `city`, `suburb`, `address`), `notes` string, category enum, finite numeric latitude in `[-90, 90]` and longitude in `[-180, 180]`, tags array of non-empty unique strings normalised to trimmed lower case, unique kebab-case `id`, `googleMapsUrl` must be `https:` on exact hosts `www.google.com`/`google.com` with path starting `/maps/` or on `maps.app.goo.gl`, optional `website` must be `https:`. It also checks that two distinct area names under the same parent do not produce the same URL slug (unambiguous `area` keys). It has no JSON import or module-load side effect; `src/pages/places/index.astro` calls it on the imported JSON so `astro build` fails on bad data, and tests call it on the real file and invalid fixtures.
  - `slugify(value)` (lowercase, strip diacritics, non-alphanumerics to `-`) and pure view helpers: `searchPlaces` / `filterPlaces` (case-insensitive trimmed substring match over name, notes, tags, address, country, city and suburb — not category; filter by category, area prefix key and exact normalised tag), `buildAreaIndex` / `buildAreaOptions` (nested country → city → suburb tree plus sorted flat options with hierarchical labels and dot-joined slug keys such as `malaysia`, `malaysia.george-town`, `malaysia.george-town.pulau-tikus`; no hardcoded place names), `groupPlaces` (area tree grouped by country/city/suburb, category groups `Eat`/`Visit`, or no grouping; deterministic alphabetical ordering with `Intl.Collator("en", { sensitivity: "base", numeric: true })`; only matching branches kept) and `countPlaces`.
  - `parsePlacesState(search: string, places: Place[]): PlacesState` and `serializePlacesState(state: PlacesState): string` using `URLSearchParams`; params `q`, `category`, `area`, `tag`, `group`, `place`; values validated against existing places/categories/areas/tags/grouping; invalid values dropped; trimmed `q`; defaults (group `area`, empty query, all filters, no selection) omitted so default view has no query string.
  - Tests in `tests/places/places.test.ts` exercise valid/invalid fixtures and all pure helpers.

### Client behaviour and map

- `src/scripts/places.ts` imports pure helpers from `src/lib/places.ts`, Leaflet (`import * as L from "leaflet"`) and the cluster plugin (`import { MarkerClusterGroup } from "leaflet.markercluster"`); the Leaflet and cluster CSS are imported by `src/pages/places/index.astro`:
  - Reads the embedded JSON (already build-validated; no duplicate validation in the browser), builds a `Map<id, HTMLLIElement>` from the server-rendered items and a `Map<id, Place>`, parses URL state with `parsePlacesState`, applies controls, removes `hidden` from the controls and select buttons, sets `data-places-ready`, and sets up listeners. The form's `submit` event calls `preventDefault()` so Enter in the search box never reloads the page.
  - State changes (`query`, `category`, `area`, `tag`, `group`, `selectedPlaceId`): compute visible places and groups using the pure helpers, rebuild only group wrappers/headings (`h2`/`h3`/`h4` with `textContent`) and append the existing cached item nodes into them, toggle `hidden` for items/empty state, update count text (`Showing X of Y places`, singular/plural) and Clear filters `disabled`, update visible markers and fit bounds, keep selection if still visible (otherwise clear it), and call `window.history.replaceState` with `serializePlacesState` (defaults omitted). Moving existing `<li>` nodes preserves their server-rendered content and event delegation; no client copy of item markup exists.
  - Clear filters resets query, category, area, tag and selection, leaving the grouping choice as-is; changing any filter re-applies grouping and map bounds. Empty state shows when zero places match and contains a working Clear filters button.
  - Selection: activating a place button or marker calls `selectPlace(id)`, which replaces any previous selection. On the list side, mark the row `.is-selected` and its `.place-select` button `aria-current="true"`; on desktop (where the sidebar is its own scroll container) call `scrollIntoView({ block: "nearest" })` inside the sidebar — on narrow screens do not scroll the page away from the map when a marker is clicked. Use `clusterGroup.zoomToShowLayer(marker, () => marker.openPopup())` when a place must be revealed from inside a cluster (including initial `place` from URL), and `openPopup()` directly when the marker is already visible; respect reduced motion. Marker click selects the place and highlights/scrolls the matching list row (desktop only for scroll). Closing a popup clears selection/removes `place` only when the closed popup belongs to the currently selected place, so switching markers does not clear the new selection; Clear filters also clears selection.
  - Map setup: `new L.Map(mapEl, { zoomControl: false, zoomAnimation: !reducedMotion, fadeAnimation: !reducedMotion, markerZoomAnimation: !reducedMotion })`, `L.control.zoom({ position: "topright" }).addTo(map)`, tile layer `https://tile.openstreetmap.org/{z}/{x}/{y}.png` with `maxZoom: 19` and attribution `&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors`. Cluster group: `new MarkerClusterGroup({ showCoverageOnHover: false, spiderfyOnMaxZoom: true, animate: !reducedMotion })`; 2.0 cluster buttons handle keyboard/aria names by default. Use `addLayers`/`removeLayers` or `clearLayers`+`addLayers` with the visible markers so filter/group changes never leave stale markers.
  - Markers: create one `L.marker([latitude, longitude], { icon, title: place.name, alt: place.name, keyboard: true })` per place, keyed by `id`, with inline CSS/SVG `L.divIcon` markers styled by category (`eat`/`visit`) and selected state (no default Leaflet image paths). Popups: clone the item's `.place-card`, replace `.place-name` content with plain text of the place name (removing JS-only select/fallback controls), strip any `id` attributes, and let the `.place-details` links work normally; cache the popup DOM per marker so field markup exists once. External links use `target="_blank"` and `rel="noreferrer"`.
  - Fit bounds: initial view and each filter/group change fit all visible markers with padding and `maxZoom` around 15; one visible marker centres with zoom 15; zero markers keeps the current view and shows the empty state. The map is initialised into a visible container, then `map.invalidateSize()` after the stage height is applied.
  - URL restore/sync: on load parse query params, apply filters/grouping, then select `place` if it exists in the visible set (and remove it otherwise); replaceState on every state change (no pushState history spam, no keystroke history entries); reload and shared links restore the view.
- Reduced motion: the map and cluster group start without animations when `window.matchMedia("(prefers-reduced-motion: reduce)").matches`; selection uses non-animated view changes; CSS transitions are already disabled globally under reduced motion. Leaflet controls, popups and attribution are styled with site tokens; the panel uses `--paper`/`--ink`/`--rule`, so dark theme stays legible while OSM raster tiles stay their normal light style.

### Sidebar and map styling

- `src/styles/places.css` uses the site's flat editorial language:
  - `main.main--full-bleed` (in `main.css`) makes the page full width with no padding; `.places-explorer` is full width. At `min-width: 64rem`, `.places-map-stage` has `position: relative; height: calc(100dvh - var(--menubar-height, 5.5rem)); min-height: 24rem;` and `.places-sidebar` is absolutely positioned top/left/bottom with inset spacing, width `min(20rem, calc(100% - 2rem))`, `overflow-y: auto`, `z-index` above Leaflet panes/controls (Leaflet controls use z-index 800–1000), paper surface, border/rule and subtle shadow; heading `Places.` sized to fit the panel. The map fallback message is centred in the area clear of the sidebar so it is never covered by the panel.
  - Below `64rem`: `.places-explorer` stacks; `.places-map-stage` is `width: 100%; height: 50vh; min-height: 20rem;` with the fallback centred; `.places-sidebar` flows below with normal page padding (`--gutter`) and no fixed height.
  - `.places-controls[hidden], .place-select[hidden], .places-empty[hidden], .places-map-fallback[hidden] { display: none; }` so layout `display` rules never override the `hidden` attribute; fallback list items stay visible without JS and controls/select buttons are revealed only under `[data-places-ready]`.
  - Controls use labelled fields in a compact grid/stack, site font, 1px rule borders, paper background, ink text, focus-visible outlines, ≥44px touch targets; select styling consistent across themes; `.places-count` muted small text.
  - List rows follow `.index-list`/`.index-row` patterns (rules between rows, display-weight name button/link, muted meta/chips); selected row gets a clear left accent/background using palette purple or orange, selected button `aria-current="true"`; tags/categories styled as small uppercase labels similar to `.tag-list`; group headings using `.section-label`-like styles with nested indentation for area levels.
  - Leaflet overrides for zoom control, popup surface, attribution and marker/cluster size and colour; cluster bubbles use palette colours with enough contrast in light/dark.
  - Ensure the opaque desktop panel does not hide controls that remain needed, the fallback message is not behind it, and no horizontal scrollbar appears at 320, 390, 768, 1024, 1440 or 1920px.

### Menubar with four tabs

- `src/lib/pages.ts` adds the `Places` tab and page colour `#9c82e0`.
- Because `MenuBar.astro` and `buildMenubarSheetGeometry` already build from the live tab boxes and loop `MENU_TABS`, the SVG sheet clips four tabs automatically. `src/scripts/menubar.ts` also publishes its measured header height as `--menubar-height` on `document.documentElement` during the same build run.
- Horizontal fit at narrow widths: keep the base `.menubar-tabs` padding declaration and desktop tab sizing unchanged so existing desktop alignment/padding checks pass. Add narrow-width rules:
  - At `max-width: 30rem`: reduce `.menubar-tab` font-size to about `0.9rem` and `.menubar-tabs` gap to about `0.375rem`, keeping horizontal padding at `0.9375rem` (15px) so the existing 390px active padding-left ≥ 15px check passes and four tabs fit in the 337px content width; keep `min-height: 2.75rem` and equal heights.
  - At `max-width: 24rem` (covers 320px): reduce horizontal padding to about `0.45rem`, gap to about `0.2rem` and font-size to about `0.85rem` so four tabs fit inside 267px without overflow; verify measured widths with the e2e no-overflow checks at 320/390 extended to `/places` and all four tabs.
- No menu items are removed; active tab `Places` merges into the purple band like the others, and tags/404 keep no active tab.

### Initial data content

- Populate the 12 entries from the resolved links table:
  - Penang: `Wan Tan Mee House` (short display name from the Google listing “雲吞面之家 Pulau Tikus Wan Tan Mee House”; Pulau Tikus, George Town, Malaysia), `L Kitchen` (Dato Keramat, George Town), `Buono Gelato` (Dato Keramat, George Town), `Hema Hema Ice Cream` (Sungai Pinang, George Town).
  - Melbourne: `Aokuma` (Hawthorn), `Old Quarter - Pho Ly Quoc Su` (Hawthorn), `Kakilang Char Koay Teow CBD`, `Pochana Melbourne`, `Yaowarat`, `Kikanbo Melbourne`, `Surasang Melbourne`, `Katsuhon` (Melbourne CBD). For the six CBD places use `city: "Melbourne"`, `suburb: "Melbourne CBD"` as the display label; Penang places use `city: "George Town"` and the suburb from the table. State/region names such as Penang and Victoria live in the `address` string because the agreed schema has no state field.
  - `category` = `eat` for all 12; tags limited to obvious name-derived ones (`wan tan mee`, `gelato`, `ice cream`, `pho`, `char koay teow`); `notes` empty strings; `website` omitted.
  - `googleMapsUrl` is the canonical resolved place URL without tracking params; `address` is captured from the Google listing/OSM reverse lookup during implementation and left editable for the user.

### Options rejected

- MapLibre GL JS or vector tiles — heavier client and tile setup than needed for OSM raster tiles; Leaflet is smaller and simpler for markers, popups and clustering.
- `leaflet.markercluster@1.5.3` — UMD/global build expects a global `L`, which is awkward with Vite ESM imports and its types target the old global factory; `leaflet.markercluster@2.0.0` is ESM, supports Leaflet 1.9, ships its own types and accessible keyboard clusters.
- Re-rendering the whole list from JSON in the browser — duplicates item markup between Astro and the script, risks no-JS/JS drift and loses the progressive-enhancement advantage; reuse and move the server-rendered item nodes instead.
- Google Maps embed/API — contradicts the OpenStreetMap requirement and needs a Google API key/billing; the JSON already links out to Google Maps.
- Fetching `places.json` from `public/` at runtime — adds a request/loading flash and no build-time validation; importing from `src/data/places.json` at build time embeds validated data in the static page.
- Leaflet from a CDN — adds a third-party script origin; bundling from npm matches the self-hosted font/craft approach and keeps version pinning in `pnpm-lock.yaml`.
- Hand-coded HTML list (old page) — loses the data-driven JSON source of truth and filtering/map sync.
- Keeping all data in memory (no URL state) or syncing via pushState — rejected by user choice (URL query chosen) and replaceState avoids history spam.
- Google Places API helper script — rejected; manual JSON edits plus validation stay simple and keyless.
- Folding requirements into `content-pages` — rejected; the map/explorer is a distinct visitor-facing area.

## Phases and order

This is a medium-sized feature; three phases each leave the project building and tested.

1. **Data foundation and pure logic**
   - Add `src/data/places.json` with the 12 seeded entries, `src/lib/places.ts` (types, validation, search/filter/group/area/query helpers) and `tests/places/places.test.ts`.
   - Add `docs/requirements/places-page.md` with `WEB-PLACES-*` records, mark `WEB-PLACES-001` implemented once its validation tests pass and leave the rest `planned`, and update `docs/requirements/index.md` to add the area; leave existing `site-frame` requirement statements and tests untouched until phase 2 so docs and tests agree.
   - Leaves working: validation and pure behaviour tested without touching rendering. Shares `Place`, area keys and query param names with later phases.

2. **Shared frame, route shell and static places page**
   - Add `places` page key/tab/colour in `src/lib/pages.ts`; add `fullBleedMain` and hide `ProfileCard` on places in `BaseLayout.astro`; define `main.main--full-bleed` in `main.css`; publish `--menubar-height` from `src/scripts/menubar.ts`; adjust narrow-width menubar CSS for four tabs.
   - Add `src/pages/places/index.astro`, `PlacesExplorer.astro` server-rendered sidebar/static grouped list/hidden controls/empty state/map fallback, and `src/styles/places.css` layout styles (desktop overlay and mobile stack) without map JavaScript yet. `PlacesExplorer.astro` uses `buildAreaOptions` / `groupPlaces` from `src/lib/places.ts` for server rendering.
   - Update `tests/requirements/site-frame.test.ts`, `tests/site-chrome.e2e.ts` and `tests/integration/build-and-routes.*` for four tabs, `/places` route/colour, menubar height property and hidden profile card; update `WEB-FRAME-*` requirement statements and mark `WEB-PLACES-002` implemented (other `WEB-PLACES-*` remain planned/partial as appropriate).
   - Leaves working: `/places` reachable from the menubar, list readable, layout correct, all frame/route tests green.

3. **Interactive search, filters, grouping, map and URL state**
   - Add `leaflet@^1.9.4`, `leaflet.markercluster@^2.0.0` and `@types/leaflet@^1.9.23` to `package.json`/`pnpm-lock.yaml`.
   - Implement `src/scripts/places.ts` and remaining interactive styles in `src/styles/places.css`: controls hydration, search/filter/group by moving existing item nodes, URL restore/sync, Leaflet OSM map with cluster plugin 2.0 (`MarkerClusterGroup`), markers/popups cloned from item details, selection sync with `zoomToShowLayer`, fit bounds, reduced-motion and accessibility behaviour; `src/lib/places.ts` supplies all pure state logic. Update `WEB-PLACES-*` statuses as tests pass.
   - Add `tests/places/places.e2e.ts` covering all interactions, URL state, responsive widths, themes, keyboard and no-JS behaviour (with tile requests stubbed and asset isolation checked).
   - Run `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm test:e2e`, `pnpm build`; fix regressions across existing suites.
   - Leaves working: complete feature with requirements and tests proving it.

Order reason: data schema and pure state functions are the contract used by the page and script; the frame/route/shell changes come next because they are independently testable and unblock `/places`; the map/interaction layer is the riskiest external-dependency work and goes last. All phases share `Place`, area/query key format, `--menubar-height` and requirement ids.

## Risks and edge cases

- Four menubar tabs overflowing at 320px/390px — add the narrow-width tab sizing described above and keep existing no-overflow e2e checks extended to `/places`; menubar SVG geometry measures live tabs, so four tabs flow through automatically, but update stitch/dye count assertions (9/12 inactive stitches, 3/4 inactive dyes) and 390px padding checks.
- `leaflet.markercluster@2.0.0` is ESM and imports named `MarkerClusterGroup`; its declarations target Leaflet 2.0 type names, so `astro check` depends on the repo's `skipLibCheck: true`. This combination was verified with `tsc` against `leaflet@1.9.4`/`@types/leaflet@1.9.23`; run `astro check` in phase 3 and keep the import/type surface narrow (`MarkerClusterGroup` plus the methods used).
- OSM standard tile server policy and test flakiness — use the standard `tile.openstreetmap.org` URL with attribution on a low-traffic personal site; in Playwright stub tile requests with a blank image so tests never depend on external network or rate limits; without network the panel/list still works and map tiles simply fail to load without breaking interactions.
- Leaflet default marker image paths under Astro/Vite — use `L.divIcon` with inline CSS/SVG markers instead of default image URLs; verify markercluster CSS import (`leaflet.markercluster/dist/MarkerCluster.Default.css`) resolves in the built bundle.
- Leaflet stacking order versus sidebar overlay and zoom control — place `zoomControl` top-right, keep map panes below the sidebar's z-index, ensure attribution remains visible and not covered at desktop and mobile widths, and keep `.places-map-fallback` visible outside the sidebar area on desktop.
- Hidden-attribute conflicts — CSS `display: grid/flex` can override the `hidden` attribute; add explicit `[hidden]` rules so controls/buttons/empty state/fallback are truly hidden when marked. The map fallback must be a sibling of the map container so Leaflet does not wipe it and the map initialises into a visible, non-zero-size element before `invalidateSize()`.
- Form submission — pressing Enter in the search box inside `<form>` would reload `/places` unless `submit` calls `preventDefault()`; all non-submit buttons (`Clear filters`) set `type="button"`.
- Clustered marker selection and popup events — selecting a place whose marker is inside a cluster must call `clusterGroup.zoomToShowLayer(marker, callback)` before opening its popup; clearing selection on `popupclose` must check that the closed popup belongs to the current selected place so switching markers does not clear the new selection. On narrow screens avoid scrolling the page away from the map when a marker is clicked; only scroll the sidebar list on desktop where it is its own scroll container.
- Query-string edge cases — invalid/tampered `category`, `area`, `tag`, `group` or `place` values are ignored; filters that hide the selected place clear selection and remove `place`; zero matches show empty state and do not call `fitBounds`; one match centres without over-zooming; URL sync uses `replaceState`, omits defaults, and trims search text; area slugs are derived deterministically and collisions under the same parent are rejected by validation.
- Repeated/odd data values — validation rejects duplicate ids, bad URLs, out-of-range coordinates, unknown categories, duplicate tags and area slug collisions; tags/cities are derived from data so new countries/suburbs work without code changes; every record requires `country`, `city` and `suburb` (use a locality label such as `Melbourne CBD` when there is no distinct suburb); empty notes/tags/website render nothing extra.
- Dark theme and map contrast — Leaflet controls, popups, attribution and selected states use site tokens; OSM raster tiles stay light by design; check marker/category colours and cluster text contrast in both themes.
- Reduced motion and keyboard use — set Leaflet/cluster animation options off when `prefers-reduced-motion: reduce` matches; keep Leaflet keyboard panning/markers focusable with visible focus; controls have labels, result counts announce via `aria-live`, group headings are ordered, and JS-active place selection uses buttons with `aria-current="true"` while no-JS fallback uses plain links.
- XSS/unsafe links from JSON — validate URL schemes/exact hosts and build all client text/group headings with DOM/textContent, never `innerHTML`; external links use `target="_blank"` and `rel="noreferrer"`.
- Test coupling to data — keep tests using the real JSON for build/schema checks but derive expectations from the loaded dataset where user edits could change names/counts; use explicit fixture data only in pure unit tests, and stub map tiles in e2e.
- Pre-existing uncommitted changes — `package.json` (`packageManager: pnpm@12.30.1`) and `pnpm-lock.yaml` edits are user work; install new dependencies without reverting them and keep lockfile changes limited to the new packages.
