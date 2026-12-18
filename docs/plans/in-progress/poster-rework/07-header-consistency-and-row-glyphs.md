# Phase 7 — Detail header consistency and larger row glyphs

Status: complete
Depends on: Phases 1–6
Requirements: WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-006

## Why

The user reported that project detail pages had a larger gap between the navbar and page title than post pages. The cause was the project detail `.article-glyph` above the title. The user chose to remove the glyph from project detail pages while keeping project glyphs on index rows. The user also said the post and project row article glyphs are still tiny, so the shared `.index-glyph` is enlarged.

## Requirements

- Change: WEB-CONTENT-001/002/006 — shared `.index-glyph` enlarged to `clamp(2.25rem, 3.5vw, 3.25rem)` for both project and post rows; inner-page row glyph bounds become 2.25–3.25rem.
- Change: WEB-CONTENT-003 — project detail header starts directly with `h1.article-title` (no `Glyph` in the detail header), so its title top aligns with post detail titles; project glyphs remain on project index rows.

## Changes, in order

1. `src/pages/projects/[slug].astro` — remove the `Glyph` import and detail-header render.
2. `src/styles/project.css` — remove `.article-glyph`.
3. `src/styles/link-list.css` — enlarge `.index-glyph` to `clamp(2.25rem, 3.5vw, 3.25rem)`.
4. Tests and docs — update assertions and requirement records.

## Decisions already made

- Remove the detail glyph from project detail pages so titles align with post pages — user choice.
- Enlarge shared row glyphs for project and post rows — user request.

## Tests first

- `tests/content/content-pages.test.ts` — no `Glyph` in the project detail header; clamp CSS assertions for `.index-glyph` `clamp(2.25rem, 3.5vw, 3.25rem)`; no `.article-glyph` rule in `project.css`.
- `tests/content/content-pages.e2e.ts` — project detail title has no detail glyph; project and post detail title top positions differ by at most 1px; row glyph width at least 40px and glyph-to-title size ratio at least 1; row glyph min/max bounds within 35.5–52.5px.
- `tests/requirements/registry.test.ts` — updated WEB-CONTENT-001/002/003/006 statements and WEB-CONTENT-003 links match the registry.

## Verification record

- `pnpm build` passed; 55 pages built.
- `pnpm test`: 7 files, 26 tests passed.
- `pnpm test:e2e`: 22 Playwright tests passed.
- `pnpm lint` passed; `pnpm format:check` reports no formatter configured.
- Requirements registry: 20 requirements, all `implemented`, with updated WEB-CONTENT-001/002/003/006 records.
- Visual review: posts/projects indexes, tag page, project detail and post detail at 390, 1440 and 1920 widths in light and dark themes; project/post titles align and row glyphs are visibly larger.
- Phase 7 Max-effort review: clean (no blockers or majors).

## Exit checks

- [x] The tests above pass.
- [x] `pnpm build`, `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm test:e2e` pass.
- [x] Requirements registry updated and checked.
- [x] Visual review completed at 320, 390, 768, 1440 and 1920 widths in light and dark themes.
- [x] Review is clean and `PROGRESS.json` updated.
