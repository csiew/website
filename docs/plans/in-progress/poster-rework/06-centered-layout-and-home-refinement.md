# Phase 6 — Centered layout and homepage refinement

Status: complete
Depends on: Phases 1–5
Requirements: WEB-FRAME-001, WEB-FRAME-003, WEB-FRAME-008, WEB-FRAME-009, WEB-FRAME-010, WEB-HOME-001, WEB-HOME-002, WEB-HOME-003, WEB-HOME-004, WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, WEB-CONTENT-006

## Why

The user found full-bleed indexes and left-pinned article columns awkward and asked for constrained, centered content with the navbar tabs aligned to that content column. The homepage poster type was also too large on phones, and sentence-start glyphs felt disconnected from the words they describe. The user asked for word-adjacent glyphs, a restrained poster scale, a Flinders Street Station facade glyph based on the main Flinders/Swanston Street facade, a Penang island silhouette only, and shared `.index-glyph` sizing that enlarges the post note glyph along with project glyphs to balance the row scale.

## Requirements

- Change: WEB-FRAME-001 — shared tokens gain `--content-width: 50rem`, `--gutter: clamp(1rem, 4vw, 2rem)` and `--display-size: clamp(1.4rem, 2.5vw, 2.4rem)`; palette, font and glyph helper statements stay.
- Change: WEB-FRAME-003 — statement gains "Footer content shares the centered column defined by WEB-FRAME-010." and links `related to WEB-FRAME-010`.
- Change: WEB-FRAME-008 — band geometry and active tab merge stay; tabs align with the centered content column.
- Change: WEB-FRAME-009 — 16 glyph names (`sun` replaced by `penang-island`, `flinders-street-station` added): `browser-panel`, `flask`, `terminal`, `archive`, `flinders-street-station`, `penang-island`, `windows`, `blocks`, `brackets`, `podcast`, `markdown`, `disc`, `desktop`, `phone`, `note`, `lost-page`. `penang-island` is the island silhouette only, with no wave or extra elements. `flinders-street-station` is a flat facade pictogram based on the main Flinders/Swanston Street facade: green dome, side domes, pediment clock, arch entrance and right clock tower.
- Add: WEB-FRAME-010 — `main`, `nav.menubar-tabs` and `.site-footer` share the same centered `--content-width: 50rem` outer column with `--gutter: clamp(1rem, 4vw, 2rem)`; backgrounds and `.menubar-band` stay full bleed; first tab body left aligns with page content left; index rows and article columns are centered; footer content shares the centered column.
- Change: WEB-HOME-001/003 — unchanged: three-stanza prose poster, hidden heading, static render, no shuffle or client script.
- Change: WEB-HOME-002 — six word-adjacent glyphs: `flinders-street-station` before “Melbourne” (first stanza), `browser-panel` before “browser extensions”, `flask` before “experiment”, `terminal` before “coding”, `penang-island` before “Penang”, `archive` before “collect”. Each sits as first child of a `.home-key` nowrap wrapper with its target word/phrase; no `.home-key-start`, no `sun` glyph, no glyphs inside words/letters; other words (including second Melbourne and “sunny”) have no glyph.
- Change: WEB-HOME-004 — restrained `--display-size: clamp(1.4rem, 2.5vw, 2.4rem)` at all widths (no `14.2vw` mobile override), line-height at least 1.1, poster inside the centered column, no overflow or clipping at 320, 390, 700, 701, 768, 1024, 1440 and 1920px.
- Change: WEB-CONTENT-001/002 — shared `.index-glyph` size `clamp(1.6rem, 2.4vw, 2.1rem)` for both project and post rows, which enlarges the post note glyph along with project glyphs; `WEB-CONTENT-001` marker wording becomes "one static `Glyph` marker".
- Change: WEB-CONTENT-003/004 — article header, screenshots and 68ch body share the centered constrained page column.
- Change: WEB-CONTENT-005 — tag lists inherit centered rows and glyph sizing.
- Change: WEB-CONTENT-006 — inner pages have no horizontal overflow at 320, 390, 768 and 1440px; index rows and article columns are centered in the constrained `--content-width` column; row glyphs sized 1.6–2.1rem stay inside the viewport without overlap; article body text is at least 17px with a 60–72ch measure; display titles wrap; page band stays full width.
- New area, split or move: none.

## Changes, in order

1. `src/lib/glyphs.ts` — replace `sun` with `penang-island` (island silhouette only, single green path, no wave or extra elements); add `flinders-street-station` flat facade pictogram (green dome before clocks and pediment, side domes, arch entrance, right clock tower); `GLYPH_NAMES` lists the 16 names.
2. `src/styles/main.css` — update shared tokens (`--content-width: 50rem`, `--gutter: clamp(1rem, 4vw, 2rem)`, `--display-size: clamp(1.4rem, 2.5vw, 2.4rem)`), constrain and center `main` (`width: min(100%, var(--content-width)); margin: 0 auto;`), and remove the 700px gutter override.
3. `src/styles/site-chrome.css` — constrain `nav.menubar-tabs` and `.site-footer` to the centered `--content-width` outer column with responsive `--gutter`; keep full-width backgrounds and `.menubar-band` full bleed; align first tab body left with page content left and footer content with the centered column. Existing `MenuBar.astro`, `BaseLayout.astro`, `SiteFooter.astro` and page components are reused unchanged as they consume the shared CSS.
4. `src/components/Home.astro`, `src/styles/home.css` — six word-adjacent glyphs inside `.home-key` wrappers (remove `.home-key-start` and the `sun` glyph); restrained `--display-size` at all widths, line-height at least 1.1, poster within the centered column.
5. `src/styles/link-list.css` — size project and post row glyphs with the shared `.index-glyph` `clamp(1.6rem, 2.4vw, 2.1rem)` (which enlarges the post note glyph along with project glyphs); index rows and article columns inherit the centered column from `main` in `main.css`. Existing list and article components are reused unchanged as they consume the shared CSS.
6. Update requirement docs and registry; add tests first for centered layout, website glyphs, word-adjacent glyphs, poster scale and inner-page centering; run build/unit/e2e/lint/visual/reduced-motion/no-JS checks and review/fix loop.

## Decisions already made

- Content column: `--content-width: 50rem` with `--gutter: clamp(1rem, 4vw, 2rem)`; `main`, `nav.menubar-tabs` and `.site-footer` share it; backgrounds and `.menubar-band` stay full bleed; first tab body left aligns with page content left; footer shares the centered column — user request.
- Homepage scale: `--display-size: clamp(1.4rem, 2.5vw, 2.4rem)` at all widths, no `14.2vw` mobile override, line-height at least 1.1, inside the centered column — user request.
- Homepage glyphs: six word-adjacent glyphs placed immediately before their words in DOM order inside `.home-key` nowrap wrappers; no `.home-key-start`, no `sun`, no glyphs inside words — user choice.
- Glyph names: 16 total, `sun` removed, `penang-island` and `flinders-street-station` added. `penang-island` is the island silhouette only (no wave or extra elements). `flinders-street-station` is a flat facade pictogram based on the main Flinders/Swanston Street facade (green dome, side domes, pediment clock, arch entrance, right clock tower) — user request.
- List glyph size: shared `.index-glyph` `clamp(1.6rem, 2.4vw, 2.1rem)` for both project and post rows; the shared size enlarges the post note glyph along with project glyphs to balance the row scale — user request.
- Inner pages: rows and articles centered in the constrained column, article body at least 17px and 60–72ch, display titles wrap, page band full width — user request.

## Tests first

- `tests/requirements/site-frame.test.ts` — tokens (`--content-width`, `--gutter`, `--display-size`), exact `GLYPH_NAMES` list of 16 names, `penang-island` silhouette-only single green path, `flinders-street-station` facade structure (dome before clocks and pediment), centered column and aligned chrome rules.
- `tests/site-chrome.e2e.ts` — centered `main`, `nav.menubar-tabs` and footer alignment; full-bleed backgrounds and band; first tab aligns with page content left.
- `tests/home/home.test.ts` and `tests/home/home.e2e.ts` — six word-adjacent glyphs in `.home-key` order, no `.home-key-start`, no `sun`, no glyphs inside words; restrained clamp scale, no overflow or clipping at 320–1920px within the centered column.
- `tests/content/content-pages.test.ts` and `tests/content/content-pages.e2e.ts` — shared `.index-glyph` sizing for project and post rows, centered rows and article columns, full-width page band, no inner-page overflow at 320–1440px.
- `tests/requirements/registry.test.ts` — updated registry bullets, titles, links and test titles all match; 20 total requirements.

## Verification record

- `pnpm build` passed; 55 pages built.
- `pnpm test`: 7 files, 26 tests passed.
- `pnpm test:e2e`: 22 Playwright tests passed.
- `pnpm lint` passed.
- Requirements registry: 20 requirements, all `implemented`.
- Visual review: home, posts, projects, post detail, project detail, tag and 404 at 390, 1440 and 1920 widths in light and dark themes; homepage glyph pediment/tower clocks checked at inline size.
- Phase 6 Max-effort review found the covered Flinders pediment clock; fixes and stronger regression tests were applied, and focused Max-effort re-review is clean (no blockers or majors).

## Exit checks

- [x] The tests above pass.
- [x] `pnpm build`, `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm test:e2e` pass.
- [x] Requirements registry complete, all `implemented`, and checked.
- [x] Visual review completed at 320, 390, 768, 1440 and 1920 widths in light and dark themes.
- [x] Review is clean and `PROGRESS.json` updated.
