# Phase 5 — Purposeful glyphs and compact navbar tabs

Status: complete
Depends on: Phases 1–4
Requirements: WEB-FRAME-001, WEB-FRAME-003, WEB-FRAME-006, WEB-FRAME-008, WEB-FRAME-009, WEB-HOME-001, WEB-HOME-002, WEB-HOME-003, WEB-HOME-004, WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, WEB-CONTENT-006

## Why

Random geometric shapes inserted inside homepage words copied too much of Geoform's gimmick and reduced readability. The user wants purposeful, colourful pictogram glyphs that describe key things in key sentences, and a consistent glyph language across the site instead of abstract shape markers. The tab shape and page colours are right, but the gaps are too wide, inner padding is too tight, and the active tab should not be taller or carry extra spacing.

## Requirements

- Change: WEB-FRAME-001 — palette tokens rename from `--shape-*` to `--palette-*` and gain shared glyph helper classes; all other tokens/font/dark rules stay.
- Change: WEB-FRAME-003 — footer drops `showShuffle` and the Shuffle shapes button.
- Change: WEB-FRAME-006 — 404 uses one `lost-page` glyph instead of three geometric shapes.
- Change: WEB-FRAME-008 — compact tab gap, roomier equal padding, equal active/inactive height; active tab differs only by band merge and bottom fillets.
- Add: WEB-FRAME-009 — shared pictogram glyph library (`src/lib/glyphs.ts`, `src/components/Glyph.astro`), removing `ShapeGlyph.astro`/`shapes.ts`.
- Change: WEB-HOME-001..004 — static key-sentence glyphs (five glyphs at sentence starts), no shuffle script/button, responsive fit for `.home-key`/`.home-key-start`.
- Change: WEB-CONTENT-001..006 — project glyphs from required frontmatter (10 mappings), a teal `note` glyph on post rows, project glyph on detail header, tag rows inherit glyphs, 404 glyph, responsive checks.
- New area, split or move: none.

## Changes, in order

1. `src/lib/glyphs.ts`, `src/components/Glyph.astro`, `src/styles/main.css` — 15 named flat SVG pictograms on a 24×24 viewBox using palette helper classes; remove `ShapeGlyph.astro`, `src/lib/shapes.ts`; rename palette tokens; add glyph helper styles.
2. `src/components/Home.astro`, `src/styles/home.css`, `src/pages/index.astro`, `src/components/SiteFooter.astro`, `src/layouts/BaseLayout.astro` — five key-sentence glyphs in `.home-key`/`.home-key-start`; remove home script, shuffle plumbing and footer button; delete `src/scripts/home-shapes.ts`.
3. `src/content.config.ts`, `src/content/projects/*.md`, `src/components/ProjectList.astro`, `PostList.astro`, `src/pages/projects/[slug].astro`, `src/pages/404.astro`, `link-list.css`, `project.css`, `not-found.css` — required project `glyph` frontmatter and rendering in lists/detail; note glyph for posts; lost-page glyph for 404; remove `.shape-glyph`/`.not-found-shapes` styles.
4. `src/styles/site-chrome.css` — gap `clamp(0.8rem, 1.4vw, 1.25rem)`, tab padding `0.7rem clamp(1rem, 1.8vw, 1.5rem) 0.6rem`, shared min-height `2.75rem`, active rule only `z-index: 1`; fillets/bands unchanged.
5. Update tests and requirements registry, run build/unit/e2e/lint/visual/reduced-motion/no-JS checks, and run review/fix loop.

## Decisions already made

- Five homepage glyphs: `browser-panel`, `flask`, `terminal`, `sun`, `archive` — user chose five-glyph set.
- Sitewide glyphs: project-specific glyphs, `note` glyph on post rows, `lost-page` on 404 — user chose this option.
- Remove shuffle completely — user chose removal.
- Keep tab shape, fillets and page colours; adjust only gap, padding and active sizing — user feedback.

## Tests first

- `tests/home/home.test.ts` and `home.e2e.ts` — key-sentence glyphs, static no-script/no-shuffle, no overflow at 8 widths.
- `tests/site-chrome.e2e.ts` — equal tab heights/padding, compact gap, no shuffle button.
- `tests/content/content-pages.test.ts` and `.e2e.ts` — project glyph frontmatter and rendering, post note glyph, project detail glyph, 404 lost-page glyph, responsive checks.
- `tests/requirements/site-frame.test.ts` — palette tokens/helper classes, no shuffle plumbing, tab sizing CSS, glyph library.
- `tests/requirements/registry.test.ts` — updated registry links/paths/test titles all match.

## Verification record

- `pnpm build` passed; 55 pages built.
- `pnpm test`: 7 files, 25 tests passed.
- `pnpm test:e2e`: 21 Playwright tests passed.
- `pnpm lint` passed.
- Reduced-motion and no-JS homepage checks pass; shuffle button removed on every page.
- Visual review: home, projects, posts, project detail, tag page and 404 at 320–1920px in light and dark themes; purposeful glyphs read clearly and navbar tabs are compact with equal heights/padding.
- Phase 5 review and focused polish re-review: clean (no blockers or majors).

## Exit checks

- [x] The tests above pass.
- [x] `pnpm build`, `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm test:e2e` pass.
- [x] Requirements registry complete, all `implemented`, and checked.
- [x] Visual review completed at 320, 390, 768, 1440 and 1920 widths in light and dark themes.
- [x] Review is clean and `PROGRESS.json` updated.
