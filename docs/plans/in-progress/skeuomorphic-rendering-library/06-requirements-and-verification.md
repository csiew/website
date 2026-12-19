# Phase 6 — Requirements consolidation, cleanup and verification

Status: complete
Depends on: Phases 1–5
Requirements: WEB-FRAME-011, WEB-FRAME-008, WEB-HOME-003, WEB-HOME-005

## Why

Phases 1–5 create the shared libraries and move each medium while keeping existing requirement records valid. This phase records the new shared-primitives requirement (`WEB-FRAME-011`), makes the existing `WEB-HOME-003`, `WEB-HOME-005` and `WEB-FRAME-008` statements/code lists accurately describe the library composition, removes any lingering duplication/obsolete exports, and runs the full verification matrix including regeneration golden checks.

## Requirements

- Add: `WEB-FRAME-011 — Shared craft rendering primitives` — must do — area `site-frame` — Priority P0. Statement: "`src/lib/craft/` provides one shared library per medium: `src/lib/craft/embroidery/` owns the thread palette, typed artwork/recipes, direction-field and stitch-style registries, geometry/tracing digitizer, pure mask builder and layer spec used by `src/components/Embroidery.astro`, `ContactIcon.astro` and `StitchedLabel.astro`; `src/lib/craft/textures/` owns noise/Worley primitives, leather manifest/recipes, pixel renderer and surface CSS variable helpers consumed by `scripts/generate-leather-textures.mjs`, `Home.astro` and `src/styles/surfaces.css`; `src/lib/craft/stitching/` owns the running-stitch layer contract and border path builder used by `StitchBorder.astro`/`src/scripts/home-contact.ts`, with `src/lib/craft/chrome/menubar.ts` owning pure menubar sheet geometry and dashed stitch descriptors used by `MenuBar.astro`/`src/scripts/menubar.ts` and `src/components/FeltDefs.astro` owning felt defs. Generators are thin Node runners over the library with one `createRng` (`src/lib/rng.ts`), no regex source scraping and no duplicated layer stacks, palettes, label geometry or texture recipes; outputs stay deterministic and existing DOM/accessibility/no-JS/budget contracts remain."
  - Code: list all `src/lib/craft/**` files (`embroidery/{types,palette,recipes,artwork,geometry,fields,styles,digitize,mask,render,index}.ts`, `textures/{noise,leather,leather-render,index}.ts`, `stitching/{types,layers,border,index}.ts`, `chrome/menubar.ts`), `src/components/Embroidery.astro`, `src/components/FeltDefs.astro`, `src/components/ContactIcon.astro`, `src/components/StitchedLabel.astro`, `src/components/StitchBorder.astro`, `src/components/MenuBar.astro`, `src/scripts/home-contact.ts`, `src/scripts/menubar.ts`, `src/styles/surfaces.css`, `src/styles/stitching.css`, `scripts/generate-embroidery.mjs`, `scripts/generate-leather-textures.mjs`, `src/lib/rng.ts`, `src/lib/embroidery-stitches.ts`, `src/lib/contact-icons.ts`, `src/lib/contact.ts`.
  - Tests: `tests/rendering/craft-library.test.ts`, `tests/requirements/site-frame.test.ts`, `tests/home/home.test.ts`.
  - Links: related to `WEB-FRAME-001`, `WEB-FRAME-008`, `WEB-FRAME-009`, `WEB-HOME-005`.
- Change: `WEB-FRAME-008` — statement and Code list reflect `FeltDefs.astro`, `src/lib/craft/chrome/menubar.ts` and `src/scripts/menubar.ts` as finalized in Phase 5; keep observable geometry/fallback promises unchanged. Update `docs/requirements/site-frame.md` and `docs/requirements/index.md`.
- Change: `WEB-HOME-005` — finalize statement and Code list including `Embroidery.astro`, craft embroidery/textures/stitching modules, `surfaces.css`, `stitching.css`; remove deleted `src/lib/embroidery.ts` and `src/lib/leather.ts`; keep all visual/DOM/accessibility/no-JS/budget promises. Update `docs/requirements/home-page.md` and `docs/requirements/index.md`.
- Change: `WEB-HOME-003` — update the statement and Code list to state that the single bundled `src/scripts/home-contact.ts` module imports the shared stitching library (`src/lib/craft/stitching/*`) and only decorates the contact card; keep no-shuffle/static/no-JS promises.
- Drop: none.
- New area, split or move: None. `WEB-FRAME-011` lives in existing `site-frame` area because shared visual primitives are owned there (same as `WEB-FRAME-009` glyph library); update `docs/requirements/index.md` site-frame description/table row to mention shared craft rendering primitives.

## Before and after

Before: each phase updated affected requirement code paths minimally; no requirement names the shared craft library; tests still contain phase-specific transitional expectations and supporting unit tests without the aggregate requirement title.

After: requirements registry describes the final library-driven architecture with `WEB-FRAME-011` in both `index.md` and `site-frame.md`; all code/test lists exist; `tests/rendering/craft-library.test.ts` includes a `WEB-FRAME-011:` test guarding the architecture; obsolete files/exports are removed; full test/typecheck/lint/build/e2e/generator verification passes with unchanged output and budgets.

## Changes, in order

### 1. `docs/requirements/*.md` — finalize requirement records and index

Why: requirements are the accepted contract; they must describe the shared library and every code/test path must exist for `tests/requirements/registry.test.ts`.

Sketch:
```
docs/requirements/site-frame.md:
  Purpose/Covers/Code prose: mention shared craft rendering primitives + new files
  ### WEB-FRAME-011 — Shared craft rendering primitives
  - Type: must do · Status: implemented · Priority: P0
  - Statement: <paragraph from Requirements above>
  - Why: ...
  - Code: src/lib/craft/..., src/components/Embroidery.astro, src/components/FeltDefs.astro, ...
  - Tests: tests/rendering/craft-library.test.ts, tests/requirements/site-frame.test.ts, tests/home/home.test.ts
  - Links: related to WEB-FRAME-001, WEB-FRAME-008, WEB-FRAME-009, WEB-HOME-005
  Update WEB-FRAME-008 Code/statement; keep 008 links consistent.
docs/requirements/home-page.md:
  Update WEB-HOME-005 statement/Code and WEB-HOME-003 Code if stitching files included.
docs/requirements/index.md:
  site-frame area row/covers and File/Code folders mention craft library;
  add `- WEB-FRAME-011 · Shared craft rendering primitives · must do · implemented` under site-frame requirements;
  add Links line for WEB-FRAME-011; mirror any link test changes;
  home-page row file list updated to final files (no deleted files).
```

Watch out: write every `Code:` path individually in the requirement file (no brace/glob shorthand such as `src/lib/craft/embroidery/{types,palette}.ts`): `parseCodePaths` extracts literal tokens and the registry test fails on nonexistent paths. `tests/requirements/registry.test.ts` parses:
- Index bullets exactly `- <ID> · <title> · <type> · <status>`; area headings exactly `### <ID> — <title>`; meta line exactly `- Type: <type> · Status: <status> · Priority: <priority>`; index and area title/type/status/area must match 1:1.
- Every listed Code path must exist on disk (`parseCodePaths` captures tokens starting `src/` or `public/`, plus `astro.config.mjs`).
- Every listed Tests path ends in `.ts`, exists; every implemented id must have a test title matching `^(it|test)("ID:` somewhere under `tests/`.
- Links must reference known ids; no requirement records may link to plan files.
- Every requirement status must be `implemented` (no planned/partial).
Do not list `tests/rendering/craft-library.test.ts` in Tests until the `WEB-FRAME-011:` test exists in step 2; add both in same change. Requirement titles/type/status must not be renamed unless mirrored in index.

Also changes: no changes to `docs/plans/in-progress/poster-rework/PROGRESS.json`; this plan folder stays in `in-progress` until user says completed.

### 2. `tests/rendering/craft-library.test.ts` — add `WEB-FRAME-011` architecture test

Why: makes the DRY/SOLID consolidation enforceable and satisfies the requirement-test naming registry rule; supporting pure tests from Phases 1–5 stay alongside.

Sketch:
```
import { existsSync, readFileSync } from "node:fs";
...
it("WEB-FRAME-011: shares craft renderers, generators and DOM binders without duplicated implementation", () => {
  // modules exist and wrappers/scripts import them
  // Embroidery.astro owns layer stack; ContactIcon/StitchedLabel wrappers do not contain
  //   "embroidery-shadow"/"embroidery-highlight"/"data.tones.map"
  // StitchBorder maps STITCH_BORDER_LAYERS; MenuBar lacks getBoundingClientRect/querySelector geometry
  // scripts/generate-embroidery.mjs imports craft/embroidery modules and has no local createRng,
  //   ICON_SOURCE/CONTACT_SOURCE regex scraping or local TONES/label coordinate literals
  // scripts/generate-leather-textures.mjs imports craft/textures modules and has no hash2/worley/stampCrease
  // src/scripts/menubar.ts imports buildMenubarSheetGeometry; src/scripts/home-contact.ts imports buildStitchBorderPaths
  // src/lib/embroidery.ts and src/lib/leather.ts are absent
  // BaseLayout imports surfaces.css and stitching.css; surfaces.css defines .leather-piece
  // only one createRng definition exists under src/ and scripts/ (src/lib/rng.ts)
});
```

Watch out: keep assertions focused on architecture invariants, not brittle line formatting; avoid false failures if comments contain terms (strip comment lines or assert absence of function definitions like `function createRng`/`function stampCrease`). Title must start `WEB-FRAME-011:`. Use `existsSync`/`readFileSync` consistent with existing `tests/home/home.test.ts` helpers.

Also changes: update `tests/home/home.test.ts` only if any final file path/statement changed; verify source checks do not reference deleted files. Add/update `tests/requirements/site-frame.test.ts` if any remaining `WEB-FRAME-008` check still points to old locations.

### 3. Cleanup — remove obsolete files/exports and verify no duplication remains

Why: Boy Scout rule and DRY require no dead facades, duplicate helpers or unused imports after the migration.

Sketch:
```
removed: src/lib/embroidery.ts, src/lib/leather.ts (should already be gone after Phases 1/3)
removed: local createRng from both scripts; local TONES; local label layout literals outside LABEL_LAYOUT;
         local hash2/valueNoise/fbm/worley/stampCrease outside textures/noise.ts + leather-render.ts;
         inline menubar geometry/felt defs outside craft/chrome/menubar.ts + FeltDefs.astro
check: no unused exports/imports via pnpm lint + astro check
```

Watch out: `src/lib/rng.ts` remains the single RNG module and is imported with explicit `.ts` by craft modules imported from scripts; Astro imports from `src/lib/craft/*` remain browser-safe (no `sharp`/Node builtins). Keep `src/components/EmbroideryDefs.astro` only if still imported by `Embroidery.astro`; if unused, delete and remove from requirement Code lists/tests. Keep `public/felt-fibres.svg` and generated assets untouched. Do not touch unrelated `package.json` / `pnpm-lock.yaml` package manager bump.

Also changes: update any module comments/docs that still mention deleted files or old paths.

### 4. Full verification — tests, build, generators, e2e, visual parity

Why: verify that every phase preserved output and contracts across the whole stack, and catch integration regressions that unit tests miss.

Sketch:
```
pnpm test
pnpm typecheck
pnpm lint
pnpm build
pnpm generate:embroidery   # compares before/after checksum: identical to the checked-in generated file from Phase 2
pnpm generate:leather      # regenerated WebPs stay byte-identical to pre-refactor committed files (git diff --exit-code -- public/leather-*.webp)
pnpm test:e2e
```

Watch out: generated `embroidery-stitches.ts` is expected to differ from pre-refactor only in header/type import lines after Phase 2; capture/compare stitch `width`/`color`/`d` data against the pre-Phase-2 committed file or baseline. Leather WebPs must be byte-identical. Run Playwright for home/contact card, site-chrome/menubar (active/inactive tags/404, no-JS fallback, resize), content pages and routes. If e2e shows visual regressions, fix source layout/CSS rather than accepting snapshot drift. Optionally take before/after screenshots at 320/390/1440 widths in light/dark; check budgets (card <180KB, tile <35KB, total <340KB, felt <20KB) still enforced by tests. Verify `git status` shows no unintended changes (including the pre-existing pnpm version diff remaining as-is).

Also changes: none.

## Decisions already made

- Add `WEB-FRAME-011` under existing `site-frame` area with Priority P0 — why: shared craft primitives are cross-page visual infrastructure like glyphs (`WEB-FRAME-009`), not a new visitor-facing area — rests on: `docs/requirements/index.md` area definition and existing glyph requirement pattern — reconsider if: we later split visual primitives into their own requirement area.
- Requirement test for `WEB-FRAME-011` lives in `tests/rendering/craft-library.test.ts` alongside pure library tests — why: groups supporting unit tests and architectural guard; registry test searches all `tests/**/*.test.ts` recursively — rests on: `tests/requirements/registry.test.ts` `collectTestFiles` traversal — reconsider if: architecture tests belong in `tests/requirements/site-frame.test.ts`.
- Keep `WEB-HOME-003`/`WEB-HOME-005`/`WEB-FRAME-008` ids and types; update statements/code lists rather than replacing them — why: preserves requirement history and links; registry enforces matching index/area records — rests on: existing docs/requirements files — reconsider if: a requirement statement's observable promise itself changes (it must not in a behaviour-preserving refactor).
- Finish with a dedicated verification phase rather than folding checks into earlier phases — why: ensures aggregate consistency after five moves and catches cross-phase interactions (CSS order, generated outputs, DOM contracts) — rests on: analysis six-phase plan — reconsider if: work is executed as one small change (but phases keep reviewable increments).

## Tests first

- `tests/rendering/craft-library.test.ts::"WEB-FRAME-011: shares craft renderers, generators and DOM binders without duplicated implementation"` — written at the start of Phase 6 when all modules exist, asserts modules exist/are imported, old files absent, no duplicated RNG/palette/label/geometry implementations, scripts delegate to library and do not scrape source; fails before Phase 6 cleanup if any old file/duplicate remains.
- Supporting tests from Phases 1–5 remain in `tests/rendering/craft-library.test.ts` and all requirement tests in `tests/home/home.test.ts`/`tests/requirements/site-frame.test.ts` pass.
- Existing `tests/home/home.e2e.ts::"WEB-HOME-005: ..."` and `tests/site-chrome.e2e.ts::"WEB-FRAME-008: ..."` unchanged, verify rendered behaviour after final cleanup.

## Risks

- Registry test failure from tiny doc mismatch (title/type/status/index bullet/code path/test path/link) — edit area file and index together; run `pnpm test` after doc changes; ensure every Code path exists and `WEB-FRAME-011` test title exists before adding docs.
- Architecture test too brittle (asserting exact formatting/comments) — assert imports, absence of duplicated function definitions and key markup hooks rather than line counts; strip comments when checking forbidden identifiers.
- Generated output diff confusion between intentional type-import header change and unintended digitizer change — compare stitch data lines/paths before Phase 2 and after; for leather compare WebP bytes; document any intentional header diff in phase notes.
- E2E deferred-script race for menubar — `tests/site-chrome.e2e.ts` reads geometry after `page.goto` load; module script runs before load; verify all pages including no-JS context; if flaky wait for `[data-menubar-ready]` in test, not runtime change.
- Unrelated dirty files (`package.json`/`pnpm-lock.yaml` packageManager bump) accidentally included — leave untouched; check `git status`.
- Visual regression not caught by source tests — run home and site-chrome e2e fully, inspect key computed styles; optional screenshot comparison before/after phases; keep exact CSS values from old files.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build` and `pnpm test:e2e` pass.
- [x] Regenerated embroidery stitch data and leather WebPs match expected output/budgets; no unintended diffs.
- [x] Requirements registry passes with `WEB-FRAME-011` added and `WEB-FRAME-008`, `WEB-HOME-003`, `WEB-HOME-005`, index and all code/test paths checked; no new area/split/move needed.
- [x] Review is clean.
