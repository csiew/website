# Places page

Purpose: Show a personal places directory of eaten and visited locations, with validated place data and interactive map/list exploration.
Covers: Places JSON data with a place record per location, pure validation of place fields, coordinates, categories, Google Maps URLs, ids, tags, optional websites and area slugs, and interactive map/list search, filters, grouping into nested area headings with shared location group glyphs, selection and URL state.
Does not cover: Shared document shell, menubar tabs, footer, page-colour bands, routes and metadata, shared glyph primitives and craft rendering primitives (site-frame); project, post and tag presentation (content-pages); homepage poster and contact card (home-page).
Code: src/data/places.json, src/lib/places.ts, src/pages/places/index.astro, src/components/PlacesExplorer.astro, src/components/PlacesAreaPicker.astro, src/scripts/places.ts, src/styles/places.css, src/layouts/BaseLayout.astro, src/styles/main.css, src/styles/site-chrome.css, src/scripts/menubar.ts
Depends on: site-frame

## Requirements

### WEB-PLACES-001 — Places JSON data and validation
- Type: must do · Status: implemented · Priority: P0
- Statement: `src/data/places.json` holds an array of place records with `id`, `name`, `category` (`eat` or `visit`), `description`, `tags`, `country`, `city`, `suburb`, `address`, `latitude`, `longitude`, `googleMapsUrl`, `notes` and optional `website`. Every record includes a required `description` string. Pure `validatePlaces` in `src/lib/places.ts` validates required fields and types, a trimmed non-empty `description`, finite in-range coordinates, category values, Google Maps URL scheme and exact allowed hosts, unique kebab-case ids, trimmed/lower-case unique tags, optional `https` websites and unambiguous area slugs, throwing one error that lists every problem with its array index or id. The module is browser-safe with no DOM, Node or JSON side effects.
- Why: One hand-editable place file and one shared validator keep the places data trustworthy for the list, the map and the tests without browser-only or build-time side effects.
- Code: src/data/places.json, src/lib/places.ts
- Tests: tests/places/places.test.ts
- Links: related to WEB-FRAME-005, WEB-FRAME-007

### WEB-PLACES-002 — Places page route, shell and static list
- Type: must do · Status: implemented · Priority: P0
- Statement: `/places` renders under `BaseLayout` with `page="places"` and `fullBleedMain`, an `h1` reading `Places.`, canonical/social metadata, a full-bleed map stage, a sidebar panel and one server-rendered nested grouped list. Area grouping renders nested semantic headings country `h2` → city `h3` → suburb `h4` in nested group sections with no visual indentation; list cards remain flat full-width cards with no repeated category/area meta. Country and city headings show a shared location glyph rendered by `Glyph.astro` from `src/lib/glyphs.ts` (Malaysia → `malaysia-flag`, Australia → `australia-flag`, George Town/Penang → `penang-tree`, Melbourne → `flinders-street-station`), with national flag glyphs for country headings, suburb headings are text-only with no glyph, category grouping renders `h2` headings `Eat` and `Visit` with no glyphs, and `None` renders no headings. Every place card contains its name, description, address, tags, notes and website when present, and an external Google Maps link (`target="_blank"` and `rel="noreferrer"`). The search control stays visible while the remaining filter controls sit in a collapsible “Filters” disclosure that is collapsed by default; filter controls and select buttons are server-rendered but hidden until JavaScript runs, and the list plus a visible map fallback remain usable with JavaScript disabled.
- Why: Visitors can reach `/places` from the global menubar and read every place, with its Google Maps link, before JavaScript runs; the shared frame must support a fourth tab, a full-bleed main stage and no profile card on this route.
- Code: src/pages/places/index.astro, src/components/PlacesExplorer.astro, src/components/Glyph.astro, src/lib/glyphs.ts, src/styles/places.css, src/layouts/BaseLayout.astro, src/styles/main.css, src/styles/site-chrome.css, src/lib/pages.ts, src/scripts/menubar.ts
- Tests: tests/places/places.test.ts, tests/places/places.e2e.ts
- Links: needs WEB-FRAME-002, WEB-FRAME-008, WEB-FRAME-010, WEB-FRAME-013, related to WEB-PLACES-001

### WEB-PLACES-003 — Searchable, filterable and groupable list
- Type: must do · Status: implemented · Priority: P0
- Statement: Text search matches place name, description, notes, tags, address and area fields (country, city and suburb, not category) and remains visible, while Category, Area, Tag, Group by and Clear filters live in a collapsible “Filters” disclosure that is collapsed by default and opens automatically when the initial category, area, tag or grouping is non-default. Category (All/Eat/Visit), Area (All or a hierarchical country/city/suburb key) and Tag (All or each tag) are single-choice controls, and Group by offers Area (country > city > suburb, the default), Category and None. Area uses a custom hierarchical tree popover (All areas > expandable countries > cities > suburbs as single-choice radio inputs) whose trigger shows the selected full path; the trigger opens the popover, Escape closes it and returns focus to the trigger, expand buttons toggle branches, radios choose an area and close the popover, and outside clicks close it. Each expandable row places its expand button at the right end of the same row as the label/radio choice, and the label/radio choice and expand button are separate targets: selecting the label/radio chooses that area without toggling the branch, while pressing the expand button toggles the branch without selecting the area or closing the popover. Controls update the list and map live, the visible and total counts stay visible, area groups render nested country `h2` → city `h3` → suburb `h4` headings with shared country/city location glyphs and text-only suburb headings at no visual indentation, category groups render `h2` `Eat`/`Visit` headings without glyphs, `None` renders no headings, list cards stay flat and full-width without repeated category/area meta, an empty state offers Clear filters (which resets search, category, area, tag and selection while keeping grouping), and the selected place is marked.
- Why: Visitors need to narrow and regroup the places list and map to find somewhere to eat or visit without losing their grouping choice.
- Code: src/scripts/places.ts, src/components/PlacesExplorer.astro, src/components/PlacesAreaPicker.astro, src/components/Glyph.astro, src/lib/glyphs.ts, src/lib/places.ts, src/styles/places.css, src/data/places.json
- Tests: tests/places/places.test.ts, tests/places/places.e2e.ts
- Links: related to WEB-PLACES-001, WEB-PLACES-002

### WEB-PLACES-004 — OpenStreetMap map, markers and list sync
- Type: must do · Status: implemented · Priority: P0
- Statement: Leaflet 1.9 and leaflet.markercluster 2.0 are bundled from npm. The map renders the OpenStreetMap standard tile layer with visible attribution, keeps the zoom control top-right away from the sidebar, shows only filtered markers, clusters overlapping markers, reveals a clustered marker with `zoomToShowLayer` when it is selected from the list, fits bounds to the filtered set (handling single and zero results), opens a focused popup containing only the place name, generated description, address and one Google Maps link (no repeated category/area line, tags, notes or website), list cards likewise omit repeated category/area meta, and selected state is kept in sync between the list and markers in both directions.
- Why: Visitors can see the filtered places on a real map and move between map and list without losing track of which place is selected.
- Code: src/scripts/places.ts, src/pages/places/index.astro, src/components/PlacesExplorer.astro, src/styles/places.css, src/lib/places.ts, src/data/places.json
- Tests: tests/places/places.test.ts, tests/places/places.e2e.ts
- Links: needs WEB-PLACES-001, WEB-PLACES-003, related to WEB-PLACES-002

### WEB-PLACES-005 — Shareable URL query state
- Type: must do · Status: implemented · Priority: P0
- Statement: Search text (`q`), category, area, tag, grouping (`group`) and selected place (`place`) are parsed and validated from the query string on load and written back with `history.replaceState`. Invalid or unknown values are ignored safely, defaults are omitted, a selected place hidden by filters is cleared, and a valid `place` selects and reveals its marker after map initialization.
- Why: A filtered view or selected place can be shared as a link and survives reloads and invalid edits without adding browser-history entries.
- Code: src/scripts/places.ts, src/lib/places.ts, src/components/PlacesExplorer.astro, src/pages/places/index.astro
- Tests: tests/places/places.test.ts, tests/places/places.e2e.ts
- Links: related to WEB-PLACES-003, WEB-PLACES-004

### WEB-PLACES-006 — Responsive full-bleed layout
- Type: must do · Status: implemented · Priority: P0
- Statement: At `min-width: 64rem`, the full-bleed map stage fills `calc(100dvh - var(--menubar-height))` below the menubar (with a CSS fallback when `--menubar-height` is unavailable), the ~20rem sidebar panel is full-height and flush to the map stage's left, top and bottom edges with no outer margin or floating shadow, a right divider border and its own internal scrolling list whose nested country `h2`, city `h3` and suburb `h4` headings and country/city glyphs have no indentation and no horizontal overflow, and the footer follows below. Below `64rem`, the map remains a full-width ~50vh band at the top and the sidebar flows below it with tighter padding (outer horizontal padding of `0.75rem`). There is no horizontal overflow from 320px to 1920px, including unindented nested group headings and their glyphs, the map fallback is not hidden under the sidebar, and the profile card is absent on `/places`.
- Why: The map and list must stay usable on phones, tablets and desktops without horizontal overflow or controls covering the map.
- Code: src/styles/places.css, src/styles/main.css, src/styles/site-chrome.css, src/pages/places/index.astro, src/layouts/BaseLayout.astro, src/components/PlacesExplorer.astro
- Tests: tests/places/places.e2e.ts
- Links: needs WEB-FRAME-010, WEB-FRAME-013, related to WEB-PLACES-002

### WEB-PLACES-007 — Progressive enhancement, accessibility and performance
- Type: how well · Status: implemented · Priority: P1
- Statement: Without JavaScript the filter controls are hidden, the static list keeps its unindented nested country `h2` → city `h3` → suburb `h4` headings with country and city location glyphs (suburb headings text-only) and the map fallback remains. With JavaScript, controls have labels, the search form prevents default submission, the Filters disclosure toggle exposes `aria-expanded` and `aria-controls`, and the area picker trigger opens its popover and shows the selected full path, Escape closes the popover and returns focus to the trigger, expand buttons and radio inputs are keyboard operable, outside clicks close the popover, result counts use `aria-live`, place-name controls are buttons with JavaScript and links without it, group headings are real nested headings, location glyphs are decorative (`aria-hidden="true"`), selected buttons carry `aria-current="true"`, markers are keyboard operable with accessible names, focus stays visible, external links use `target="_blank"` with `rel="noreferrer"`, reduced motion disables map and cluster animations and transitions, light and dark themes stay legible, and Leaflet assets and tiles are only requested on `/places`.
- Why: Every visitor can use the places list and map with a keyboard, screen reader, reduced motion or either theme, and other pages stay free of map assets.
- Code: src/components/PlacesExplorer.astro, src/components/PlacesAreaPicker.astro, src/scripts/places.ts, src/styles/places.css, src/styles/main.css, src/pages/places/index.astro
- Tests: tests/places/places.test.ts, tests/places/places.e2e.ts
- Links: limits WEB-PLACES-003, WEB-PLACES-004, WEB-PLACES-005, WEB-PLACES-006, related to WEB-FRAME-007
