# Phase 4 — Cleanup and verification

Status: complete
Depends on: Phases 1, 2 and 3
Requirements: WEB-FRAME-001, WEB-FRAME-002, WEB-FRAME-003, WEB-FRAME-004, WEB-FRAME-005, WEB-FRAME-006, WEB-FRAME-007, WEB-FRAME-008, WEB-HOME-001, WEB-HOME-002, WEB-HOME-003, WEB-HOME-004, WEB-CONTENT-001, WEB-CONTENT-002, WEB-CONTENT-003, WEB-CONTENT-004, WEB-CONTENT-005, WEB-CONTENT-006

## Why

After three visual phases the site will contain temporary compatibility aliases, retired components, an unused icon dependency and old tests. This final phase removes the scaffolding, verifies the requirements registry against the test suite, and checks the complete design at phone and desktop widths in both themes.

## Requirements

- Change: WEB-FRAME-001 — from tokens with temporary legacy aliases to final tokens only; remove aliases and any old font or colour remnants. — how well — site-frame
- Change: WEB-FRAME-007 — from baseline focus/selection/reduced-motion rules to fully audited coverage across home, inner pages and both themes.
- Verify: WEB-FRAME-002..006, WEB-FRAME-008, WEB-HOME-001..004, WEB-CONTENT-001..006 — all implemented with matching test titles and registry entries.
- Drop: none.
- New area, split or move: none.

## Before and after

Before: all three page areas are redesigned, but temporary `--fg`/`--bg`/`--accent` aliases and retired files or dependencies may still exist; requirements statuses and test coverage have not been audited as a whole.

After: only the new token names and components remain, unused dependencies and assets are gone, every requirement has a matching test title, the registry matches area files, and build, unit, E2E, lint, type and visual checks are clean.

## Changes, in order

### 1. `src/styles/main.css` and repository — remove compatibility scaffolding

Why: temporary aliases from Phase 1 hide stale references and make future colour changes ambiguous.

Sketch:
```
# aliases removed from :root only after:
grep -R -- "--fg\|--bg\|--accent\|--surface\|--border-color\|--header-font\|--label-font\|--body-font\|--monospace-font" src
# expected: only new token names (--paper, --ink, --muted, --rule, --font-display, --font-body, --font-mono, --shape-*, --tab-radius, --tab-fillet, --band-height)
```
Watch out: old variable names used in inline styles must be found by a full `src/` search, not only `src/styles`. Remove old unused stylesheets if any survive (`about.css`, `post.css`, `navbar.css` should already be deleted by Phases 1–3). Check `src/layouts/BaseLayout.astro` imports against files in `src/styles/`. `home.css` remains, but holds the new Home poster styles.

Also changes: remove the unused `public/not-found.png` asset after `src/pages/404.astro` stops referencing it; grep `not-found.png` across `src/` and `tests/` to prove no reference remains. Remove `@lucide/astro` from `package.json` and `pnpm-lock.yaml` with `pnpm remove @lucide/astro` after checking no `@lucide/astro` import remains in `src/`.

### 2. `tests/requirements/registry.test.ts` — enforce the requirements map

Why: the registry is only useful if it stays consistent with tests and area files.

Sketch:
```
// Parse docs/requirements/index.md + docs/requirements/*.md
// - every requirement id is unique and listed in index.md
// - every implemented requirement id appears in at least one test title under tests/
// - no planned requirement remains
// test title: "requirements registry: every implemented requirement has a test title and index matches area files"
```
Watch out: test titles live in `.ts` files and use the form `"WEB-FRAME-001: ..."`; scan test files for the literal id followed by a colon. Do not require every existing non-requirement test (for example `tests/markdown-config.test.ts`) to carry an id.

Also changes: update `docs/requirements/index.md` and area files so every requirement is `implemented` with the correct test path and code symbol; update `PROGRESS.json` phase statuses and log as implementation completes (only implementation/review updates it).

### 3. Full verification and visual review

Why: the rework is mostly visual, so passing unit tests alone does not prove the poster, tab geometry or colours read well.

Checks:
- Run `pnpm build` (runs `astro check && astro build`), `pnpm test`, `pnpm test:e2e`, `pnpm lint` and `pnpm format:check` (the last is a no-op script; record its output).
- Capture and inspect `/`, `/projects`, `/posts`, `/projects/tab-shelf`, `/posts/one-year-of-tab-shelf`, one tag page and `/404` at 320×568, 390×844, 768×1024, 1440×900 and 1920×1080 in light and dark themes.
- Check the menubar on Home, Projects and Posts: active tab merges into the matching band, top radii and inverted bottom fillets render cleanly, and inactive tabs keep their own colours. Check tag and 404 bands show their green/blue colour with no active tab.
- Check `prefers-reduced-motion: reduce` and JavaScript-disabled rendering for the homepage.
- Check console errors, failed network requests, broken images and horizontal scrollbars on all inspected pages.
- Re-run the route list: `/`, `/posts`, `/projects`, `/projects/<slug>`, `/posts/<slug>`, `/tags/<tag>`, `/rss.xml`, `/projects.xml`, `/robots.txt`, sitemap and `/404`; check `/feed`, `/about`, `/contact` and `/interests` still return 404.

Watch out: the preview server comes from `pnpm build && pnpm preview --host 127.0.0.1` via `playwright.config.ts`; if a previous preview is already running on port 4321, stop it first so tests do not reuse stale output. Do not commit generated screenshots or `test-results/` artifacts.

Also changes: if visual review reveals spacing or type-size tweaks, change only `src/styles/home.css`, `src/styles/site-chrome.css`, `src/styles/link-list.css`, `src/styles/article.css`, `src/styles/project.css`, `src/styles/not-found.css` or `src/styles/main.css` values; do not weaken requirement tests or reintroduce old markup.

## Decisions already made

- Remove old CSS variable aliases in Phase 4, not earlier — why: Phases 1–3 stay independently shippable while old stylesheets are replaced — rests on: legacy styles reference `--fg`, `--bg`, `--accent`, `--header-font` and related names — reconsider if: all page restyles are merged into one phase.
- Remove `@lucide/astro` and `public/not-found.png` only after all usages are gone — why: keeps the dependency and asset tree clean without breaking intermediate phases — rests on: current lucide imports exist only in `NavBar.astro` and `OutlineNode.astro`; `not-found.png` is referenced only by `src/pages/404.astro` — reconsider if: a later design reuses icons or the 404 image.
- No generated screenshot artifacts are committed — why: the project has no visual snapshot baseline configured and generated images add noise — rests on: `playwright.config.ts` has no `toHaveScreenshot` setup — reconsider if: a screenshot regression suite is added later.
- All requirements become `implemented` only when their matching tests pass — why: the registry must reflect proven behaviour, not intentions — rests on: harness requirements rule that tests prove requirements — reconsider if: a requirement is deliberately deferred and marked `partial`.

## Tests first

- `tests/requirements/registry.test.ts::"requirements registry: every implemented requirement has a test title and index matches area files"` — fails today because `docs/requirements/` does not exist yet; guards completeness at the end.
- All requirement-tagged tests from Phases 1–3 run together in this phase; no new page behaviour tests are added here.

## Risks

- Removing compatibility aliases exposes a missed old variable reference — handled by full `src/` grep and `pnpm build` / visual review before completion.
- `pnpm remove @lucide/astro` changes the lockfile or breaks build — handled by removing only after a zero-import grep and running `pnpm build`, `pnpm test` and `pnpm test:e2e` after the change.
- Stale preview output hides visual regressions — handled by stopping any running preview server before `pnpm test:e2e` and inspecting a fresh build.
- Tests pass but the menubar fillets or dark theme look wrong with real fonts — handled by the explicit light/dark screenshot matrix at five widths and both motion/JS modes.

## Verification record

- `pnpm build` (runs `astro check && astro build`): passed; 55 pages built, sitemap generated.
- `pnpm test`: 7 files, 23 tests passed.
- `pnpm test:e2e` (`pnpm exec playwright test`): 22 tests passed.
- `pnpm lint`: passed with no findings.
- `pnpm format:check`: `No formatter configured` (script is a no-op).
- Automated structural matrix: 7 routes × 5 widths (320, 390, 768, 1440, 1920) × 2 themes = 70 loads; no overflow, wrong active tab, wrong band, wrong body background, broken layout or script/page errors were found. The only console/network noise was the pre-existing Ko-fi iframe embed on `/posts/one-year-of-tab-shelf` (`X-Frame-Options: sameorigin`) and the browser's expected 404 document error on `/does-not-exist`.
- Reduced motion: `.menubar-tab` and shuffle button computed `transition-duration: 0s` under `prefers-reduced-motion: reduce`.
- No JavaScript: homepage keeps 3 readable stanzas, 0 shapes, 0 word wrappers and working menubar links.
- Visual review: screenshots inspected for home, projects, posts, project detail, post detail, tag page and 404 at 320, 390, 768, 1440 and 1920 in light and dark themes; swatches, band merges, fillets, text measure and footer controls look correct.
- Final whole-plan review and Phase 4 review: clean (no blockers or majors).

## Exit checks

- [x] The tests above pass.
- [x] `pnpm build`, `pnpm lint`, `pnpm format:check`, `pnpm test` and `pnpm test:e2e` pass.
- [x] Requirements registry complete, all `implemented`, and checked.
- [x] Visual review completed at 320, 390, 768, 1440 and 1920 widths in light and dark themes.
- [x] `PROGRESS.json` reflects completion and review is clean.
