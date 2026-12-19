# Skeuomorphic rendering library — analysis

Date: 2026-12-19

Consolidate the custom skeuomorphic rendering code (stitching, machine embroidery, leather and felt textures, and the stitched menubar sheet) into shared, programmatic primitives so new tactile UI elements compose a recipe with a shared renderer instead of copying layer stacks, geometry scripts, palettes and CSS.

## The ask

**Goal.** Make the project's handmade surface treatments DRY and SOLID through a small internal library. Stitching, embroidery and texture rendering should be usable by any UI element as recipes plus shared renderers, not one-off code written again for each element.

**Expected result.**

- One implementation of machine-embroidery rendering and digitisation, one running-stitch implementation, one procedural leather texture pipeline, one felt texture/filter definition set, and one menubar sheet geometry module.
- Adding a new stitched, embroidered, leather or felt element requires a typed recipe/descriptor and a shared renderer or CSS primitive, not a new layer stack, path-sampling script or duplicated surface CSS.
- Generated assets and generated stitch data stay visually identical. Existing DOM contracts, accessibility, responsive layout and no-JavaScript behaviour stay intact.
- The codebase has a clear good example to follow: `src/lib/glyphs.ts` + `src/components/Glyph.astro` (data + one renderer), now matched by the craft domains.

**What must not change.**

- Homepage copy, layout, typography, colours and visual appearance of the contact card, menubar, footer and content pages. This is a structural refactor, not a redesign.
- DOM contracts asserted by tests: `section#contact.home-contact-card`, `.home-contact-card-title`, `.home-contact-links`, `.home-contact-icon` / `.contact-icon[data-contact-icon="<name>"]`, `.home-contact-label[data-contact-label="<name>"]` with viewBox `0 0 42 9.2`, `.embroidery-thread`, `.embroidery-shadow`, `.embroidery-highlight`, exactly seven `[data-stitch]` elements, `.stitch-*` layer classes, `header.menubar`, `.menubar-sheet[data-ready="true"]`, `[data-menubar-sheet]`, `[data-dye-active]`, `[data-dye-inactive]`, `[data-sheet-stitch-active]`, `[data-sheet-stitch-active-shadow]`, `[data-sheet-stitch-active-highlight]`, `[data-sheet-stitch-tab]`, `[data-stitch-kind]`, `[data-sheet-clip]`, `#felt-fibres` pattern referencing `/felt-fibres.svg`, and the `data-ready` / `data-menubar-ready` hooks.
- Required content: all six contact links in `CONTACT_LINKS` order, external-link attributes (`target="_blank"`, `rel="noreferrer"`), decorative SVG marked `aria-hidden="true"` and `focusable="false"`, home links readable with JavaScript disabled.
- Static Astro output, no client framework, no new runtime dependency. Contact-card embroidery remains server-rendered static SVG, so stitches are visible without JavaScript. The menubar sheet remains hidden until its geometry is built, with CSS tab/band background fallback when JavaScript is unavailable or fails.
- Theme behaviour, focus outlines, reduced-motion behaviour, routes, metadata, RSS, sitemap and private-post handling.
- Values: the shared thread palette (`#b69f78`, `#c7b28b`, `#d8c4a1`, `#e9dcc0`, `#f6ebd6`, `#fff9ed`), `THREAD_UNDERLAY` `#b39d77`, `THREAD_SHADOW` `#5b4527`, `THREAD_HIGHLIGHT` `#fff7e4`, cast shadow `#241608`, natural tan leather `#a2693f` with rim `#70492a`, texture filenames `/leather-card.webp`, `/leather-tile-2.webp` … `/leather-tile-7.webp`, `/felt-fibres.svg`, stitch counts (>80 individual stitches per icon and label, at least two tone groups), label viewBox/coordinate values, and the texture size budgets (`leather-card.webp` < 180,000 bytes, each tile < 35,000 bytes, total < 340,000 bytes, `felt-fibres.svg` < 20,000 bytes).
- The unrelated working-tree change bumping `packageManager` in `package.json` and the matching `pnpm-lock.yaml` hunk.

## Why it is needed

Skeuomorphic rendering was added incrementally through the completed `poster-rework` plan. It works and is tested, but each medium currently carries its own custom code and duplicates parts of the others:

- **Embroidery rendering is duplicated.** `ContactIcon.astro` and `StitchedLabel.astro` each build the same defs, silhouette shadow, thread underlay, stitch group, tone paths, shadow path and highlight path with the same magic numbers. A fix to thread shading or layer offsets must be made twice.
- **Generation knowledge is duplicated three ways.** `scripts/generate-embroidery.mjs` scrapes `src/lib/contact-icons.ts` and `src/lib/contact.ts` with regular expressions, reinterprets the Instagram cord/dot geometry, hardcodes label layout that also lives in `StitchedLabel.astro`, and owns its own thread palette and RNG. The renderer separately interprets the same icon data again.
- **Three unrelated stitching mechanisms exist.** Machine embroidery is offline vector digitisation; the card border is browser-measured rounded-rectangle sampling in `src/scripts/home-contact.ts`; the menubar sheet has another path builder inline in `MenuBar.astro` with repeated stitch attributes. There is no shared layer contract, geometry helper or stitch-style extension point.
- **Leather is a one-off script plus two bespoke CSS selectors.** Procedural noise/Worley/crease code is trapped in `scripts/generate-leather-textures.mjs`; the recipe, filename convention and seed range (`2..7`) are spread across the script, `src/lib/leather.ts`, `Home.astro`, `home.css` and tests. The bevel/sheen/rim/shadow CSS recipe is copied between `.home-contact-card` and `.home-contact-links a` (and their `::before` blocks). A second leather element would copy CSS and script code again.
- **Palette, RNG and label geometry drift risk.** `createRng` exists in three files; the palette is split between generator `TONES` and runtime `THREAD*` constants; `#241608` is hardcoded in two components plus the generator; label coordinates live in two files.

If nothing changes, every new tactile element adds another renderer, script and CSS copy, bugs fixed in one medium stay broken in the others, and the source-scanning tests keep pinning implementation trivia rather than the shared library.

## Decisions from the interview

No live interview was needed for the solution shape because the ask and existing requirements settle the product constraints. These decisions are resolved from the ask and codebase evidence; each could be revisited but the plan below depends on them.

1. **Should visual output change?** — No; preserve pixel/path parity for generated assets and computed DOM/CSS. Why: the ask is consolidation, existing e2e and asset checks already lock the design.
2. **May file names and source-scanning tests change?** — Yes where needed; observable DOM/behaviour contracts stay. Why: several requirements/tests currently name internal generator details that the refactor replaces; keeping those literals would block removing duplication.
3. **Where does the library live?** — Under `src/lib/craft/`, split by medium (`embroidery/`, `textures/`, `stitching/`, `chrome/`). Why: shared, discoverable domain modules with one job each; `src/lib/glyphs.ts` remains the pictogram library.
4. **Which requirement area owns it?** — Existing `site-frame` area (like `WEB-FRAME-009` glyph primitives). Why: it is shared visual infrastructure used by both site chrome and the homepage, not a separate visitor-facing area. No new area or split is needed.
5. **Keep Astro components or replace them?** — Keep `ContactIcon.astro`, `StitchedLabel.astro`, `StitchBorder.astro`, `EmbroideryDefs.astro`, `MenuBar.astro` as public component entry points; add one shared `Embroidery.astro` renderer and `FeltDefs.astro`. Why: minimal page churn and existing selectors/tests keep working; wrappers become thin.
6. **How do Node scripts share TypeScript modules?** — Use native Node type stripping (already supported by the pinned Node `>=22.23.4`; local runtime is 24.15.0), explicit `.ts` relative imports inside `src/lib/craft/`, and `"allowImportingTsExtensions": true` in `tsconfig.json`. Keep shared modules in erasable TypeScript syntax (no `enum`, no constructor parameter properties) and keep Node-only code (`sharp`, filesystem reads) inside `scripts/*.mjs`. Why: one source of truth with no new dependency or build step. Fallback if a CI Node ever lacks type stripping is not needed because `engines.node >=22.23.4`.
7. **Where do the generators stop?** — Scripts become thin runners: read inputs/fonts, rasterize masks with `sharp`, call library functions, encode/write outputs. No regex scraping of source text; they import typed data modules. Why: removes duplicated data interpretation and makes generators testable/readable.
8. **How to handle fonts and masks without making shared modules Node-only?** — Pure SVG mask builders live in `src/lib/craft/embroidery/mask.ts` and accept `fontBase64` as an option; only the script reads the font file and uses `sharp`. Why: keeps `src/lib/craft` browser/SSR-safe and avoids bundling `sharp` into Astro output.
9. **How to remove the duplicated Instagram dot parsing?** — Normalise `src/lib/contact-icons.ts` cord icon data to an explicit circle `{ cx: 17.4, cy: 8.1, r: 1.5 }` instead of a path string parsed with a regex; render a `<circle>` in the shared renderer and mask. Why: one structured source for the dot shape; visual geometry is identical.
10. **How to share CSS?** — Add `src/styles/surfaces.css` (shared `.leather-piece` primitive + card/tile variant token sets) and `src/styles/stitching.css` (shared `.stitch-border` layer styling), imported from `BaseLayout.astro` before `home.css`. Why: removes duplicated leather/stitch rules while keeping computed styles identical; generic styles belong outside `home.css`.
11. **Should the menubar geometry stay inline in `MenuBar.astro`?** — No; move pure geometry to `src/lib/craft/chrome/menubar.ts` and the DOM binder to `src/scripts/menubar.ts`, imported by `<script>` in `MenuBar.astro` (Astro emits a deferred bundled module). Keep all data attributes, ready flags and no-JS fallback. Why: makes geometry unit-testable and removes ~145 lines of custom script from the component; module scripts run before the `load` event and tests already read post-load state.
12. **Should existing tests be preserved untouched?** — Behavioural e2e tests should pass with minimal/no edits; source-scanning unit tests must be updated to assert library structure/data instead of old file locations and generator internals. Why: tests should protect the public contract and the new architecture, not obsolete implementation trivia.
13. **Can generated files be byte-identical?** — Stitch data and WebP pixels must be identical for the same recipes/seeds; the generated `embroidery-stitches.ts` header/type import may change to reuse shared types. Verify by comparing generated stitch path strings and regenerated WebP bytes before/after. Why: guarantees no visual drift while removing duplicate type declarations.

## What the project promises today

Read from `docs/requirements/index.md`, `docs/requirements/site-frame.md`, `docs/requirements/home-page.md`, and `docs/requirements/content-pages.md`.

**Relevant current promises.**

- `WEB-FRAME-001` — shared visual tokens in `src/styles/main.css`, palette, fonts, `--display-size`, radii, band height; glyph helpers.
- `WEB-FRAME-002` — global `MenuBar` with Home/Projects/Posts tabs, active state, parent-tab activation.
- `WEB-FRAME-007` — focus visibility, selectable text, reduced-motion handling.
- `WEB-FRAME-008` — page colours; `MenuBar` draws one compact path-grouped `/felt-fibres.svg` patterned die-cut sheet whose clip path, per-tab dye regions, active tab+band region and inset stitch paths are measured from live tab boxes on load/resize; sheet shown only after paths are built (`header.menubar[data-menubar-ready]`); CSS tab/band backgrounds remain the no-JS fallback; same tab heights/padding.
- `WEB-FRAME-009` — flat pictogram glyph library `src/lib/glyphs.ts` + `Glyph.astro`, the existing data-plus-renderer example.
- `WEB-FRAME-010` — centered content column and aligned chrome.
- `WEB-HOME-003` — static homepage, no shuffle; one bundled `src/scripts/home-contact.ts` module draws the decorative contact-card SVG paths; content readable with JavaScript disabled.
- `WEB-HOME-005` — homepage contact card: six external links with `ContactIcon`, `StitchedLabel`, `StitchBorder`, `leatherVars`; raster `/leather-card.webp` and seeded `/leather-tile-2.webp` … `/leather-tile-7.webp` generated by `scripts/generate-leather-textures.mjs`; hand-cut corner radii, tilts, thickness, bevels, lighting and shadows; tan leather `#a2693f` with rim `#70492a`; machine-embroidered logos/labels from individual stitches generated by `scripts/generate-embroidery.mjs` into `src/lib/embroidery-stitches.ts` (satin/tatami styles, direction fields wave/concentric/radial/normal, underlay, angle sheen from shared thread palette, shadow/highlight, no `<pattern>`, no clip masks); no-JS links still visible.
- `WEB-CONTENT-001`…`006` — index/article presentation, unaffected except they must stay green.

**Gaps.**

- There is no requirement for shared skeuomorphic/rendering primitives themselves. `WEB-HOME-005` and `WEB-FRAME-008` describe specific files and inline component scripts, so moving logic into `src/lib/craft/` and a menubar script requires editing their Code lists and source-scanning tests.
- No requirement currently covers generator architecture (typed data vs regex scraping), shared palette/geometry or `src/styles/surfaces.css` / `src/styles/stitching.css`. A new `WEB-FRAME-011` closes this.

## What exists today

### Files and responsibilities

| File(s) | Current role | Size / coupling |
|---|---|---|
| `src/lib/embroidery.ts` | `THREAD`, `THREAD_UNDERLAY`, `THREAD_SHADOW`, `THREAD_HIGHLIGHT`, `embroideryIds(prefix)` | 10 lines; palette split from generator |
| `scripts/generate-embroidery.mjs` | RNG, regex source scraping, SVG mask builders, `sharp` mask loading, Euclidean distance transform, direction fields, streamline tracing, coverage, satin/tatami emission, sheen tones, preview SVG, TS code emission | 688 lines, monolithic; regex reads `src/lib/contact-icons.ts`, `src/lib/contact.ts`; duplicates label layout; hardcodes field centers at 12 |
| `src/lib/embroidery-stitches.ts` | Generated `ICON_STITCHES`, `LABEL_STITCHES`, tone path strings | Generated; imports `ContactIcon`/`StitchedLabel` |
| `src/components/ContactIcon.astro` | Cord/fill silhouette, shadow, underlay, stitch layers | Duplicates layer stack/magic numbers; interprets `ContactIconData` |
| `src/components/StitchedLabel.astro` | Label silhouette `text` elements, shadow, underlay, stitch layers | Duplicates layer stack; hardcodes `x=21, y=7.05, fontSize=7.4`, viewBox `42×9.2` |
| `src/components/EmbroideryDefs.astro` | Blur filter `<filter id="embroidery-blur-<prefix>">` | Shared by both renderers |
| `src/lib/leather.ts` | `leatherVars(seed, {card})` emits CSS custom properties using implicit filename convention and seed math | 31 lines; hardcodes card URL/position and tile URL template |
| `scripts/generate-leather-textures.mjs` | RNG duplicate, hash/value noise/fbm/Worley/crease stamping/lit leather renderer, fixed `main()` for card + tiles 2..7, `sharp` WebP writing | 342 lines; generic procedural code trapped in script |
| `src/styles/home.css` | All contact-card layout plus leather card/tile texture/bevel/sheen/shadow CSS (duplicated between card and tile, lines 40–188), stitch layer rules (lines 190–259), label/icon sizing | 285 lines; `--leather-texture: url("/leather-card.webp")` duplicated at line 42; layer rules dominate |
| `src/components/StitchBorder.astro` | SVG wrapper with blur filter and eight fixed empty paths (`.stitch-dimples`, `.stitch-pucker-dark`, `.stitch-pucker-light`, `.stitch-shadow`, `.stitch-holes`, `.stitch-base`, `.stitch-speckles`, `.stitch-highlight`) | Path slot contract lives in class names |
| `src/scripts/home-contact.ts` | Browser script finds `[data-stitch]`, measures parent/radius, builds rounded-rect segments, samples irregular stitches with `createRng`, outputs eight path strings into class selectors, ResizeObserver/fonts | 160 lines; duplicates `createRng` import is shared already, geometry not reusable; no export/unit tests |
| `src/components/MenuBar.astro` | Header markup, inline `<defs>` (felt pattern, gradient, coarse/fine grain filters, fuzz filter, clip path), inline 149-line script measuring tabs, building cusp/dye/clip/active-stitch/inactive-loop path strings, writing `d`, setting ready flags; repeated stitch attributes | 238 lines; geometry not testable; felt defs not reusable; script is custom per element |
| `src/styles/site-chrome.css` | Menubar sheet/tab/band and footer styles | 128 lines; no stitch attribute tokens |
| `src/components/Home.astro` | Poster, glyphs, contact card markup; imports `leatherVars` | Calls `leatherVars(1,{card:true})`, `leatherVars(index+2)`, `StitchBorder`, `ContactIcon`, `StitchedLabel` |
| `src/lib/contact-icons.ts` | `CONTACT_ICONS` typed fill/cord data; Instagram dot is an SVG path string containing arc center/radius implicitly | Generator and preview parse the dot path text |
| `src/lib/rng.ts` | `createRng(seed)` | Correct shared implementation, but two scripts define identical copies |
| `public/felt-fibres.svg` | Static felt fibre texture tile | Used by inline menubar pattern |
| `src/lib/glyphs.ts`, `src/components/Glyph.astro` | Pictogram data + single renderer | Good existing pattern |
| `docs/requirements/*.md` | Requirement registry with code/test lists parsed by `tests/requirements/registry.test.ts` | Code paths must exist; implemented ids need matching test titles |

### Recent commits and earlier plans

- `973084e` ("Rework site with poster homepage, stitched chrome and content pages (#119)") introduced the poster homepage, stitched menubar, leather contact card and embroidery.
- `docs/plans/in-progress/poster-rework/PROGRESS.json` records the completed phases and follow-ups including the leather pass, embroidery pass, natural tan leather dye and Miranda Sans font switch. Its plan is complete; it is historical context, not active work.
- `docs/plans/in-progress/outliner-overhaul/ANALYSIS.md` is an unrelated earlier analysis for a different homepage direction; not active code.

### Test coupling today

- `tests/home/home.test.ts:245-402` reads source files and asserts literal generator/component/CSS strings: `src/lib/embroidery.ts` constants, `ContactIcon.astro` containing `ICON_STITCHES` and `data.tones.map`, `StitchedLabel.astro` containing `LABEL_STITCHES`, `EmbroideryDefs.astro` containing `embroideryIds`, generator containing `style: "satin"`, `field: "wave"`, `public/fonts/miranda-sans-var.woff2`, etc.; leather generator/`leather.ts` strings; `home.css` regexes for selectors and gradients; palette hex list; texture file sizes/existence; stitch JSON shape/counts/tone membership.
- `tests/home/home.e2e.ts:408-597` asserts rendered DOM and computed styles: card/links, tile textures/colours/custom props, labels text/shadow/thread counts, icon thread counts/underlay, no `<pattern>`/`clipPath`, no-JS visibility. These are the main behavioural guard and should stay intact.
- `tests/requirements/site-frame.test.ts:271-345` reads `MenuBar.astro` and `site-chrome.css` and asserts data attributes, `href="/felt-fibres.svg"`, ready flags (`header.dataset.menubarReady`, `svg.dataset.ready`), CSS classes/tokens and felt file budget.
- `tests/site-chrome.e2e.ts` asserts menubar geometry output counts (3 active stitch paths, 6/9 inactive stitch paths), dye styles, equal tab heights/padding, no-js fallback, viewBox resize.
- `tests/requirements/registry.test.ts` parses `docs/requirements/*.md`: every code path must exist, every implemented requirement id must have a test title starting with that id, and index/area records must match.
- Baseline observed during this analysis: `pnpm test` 7 files / 27 tests passed; `astro check` 0 errors. Playwright suite not run during analysis.

## Reference findings

None external. Internal reference points:

- `WEB-FRAME-009` / `src/lib/glyphs.ts` + `Glyph.astro` show the target shape: typed data + one thin renderer.
- Completed `poster-rework` log entries define the intended tactile behaviour already encoded in requirements: procedural raster leather textures replacing inline SVG recipes, per-element machine embroidery with satin/tatami and direction fields, shared thread palette, natural tan leather dye, static no-JS contact card, felt sheet with CSS fallback.
- Existing e2e tests are the visual/DOM reference contract.

## Everything else that must change

| Path | Change | Reason |
|---|---|---|
| `src/lib/craft/embroidery/{palette,types,render,recipes,artwork,geometry,fields,styles,digitize,mask,index}.ts` | New modules (details below) | Shared embroidery library |
| `src/lib/craft/textures/{noise,leather,leather-render,index}.ts` | New modules | Shared procedural texture/leather library |
| `src/lib/craft/stitching/{types,layers,border,index}.ts` | New modules | Shared running-stitch library |
| `src/lib/craft/chrome/menubar.ts` | New module | Pure menubar sheet geometry + dashed stitch descriptors |
| `src/components/Embroidery.astro` | New shared SVG renderer | Remove duplicated renderer stacks in `ContactIcon`/`StitchedLabel` |
| `src/components/FeltDefs.astro` | New `<defs>` component extracted from `MenuBar.astro` | Reusable felt/grain/fuzz definitions |
| `src/components/ContactIcon.astro` | Thin wrapper resolving artwork + `ICON_STITCHES` + `data-contact-icon`, rendering `Embroidery` | Preserve component/selector contract |
| `src/components/StitchedLabel.astro` | Thin wrapper resolving label artwork + `LABEL_STITCHES` + `data-contact-label`, rendering `Embroidery` | Preserve component/selector contract |
| `src/components/EmbroideryDefs.astro` | Kept, used by `Embroidery.astro` | Shared blur filter id helper |
| `src/components/StitchBorder.astro` | Loop `STITCH_BORDER_LAYERS`; add `data-stitch-layer` and `stitch-border` class; keep existing classes/filter/transforms | One layer contract shared with script/CSS |
| `src/components/MenuBar.astro` | Use `FeltDefs`; render stitch paths from `MENUBAR_STITCH_LAYERS`; import `../scripts/menubar`; keep all selectors/attributes/classes | Remove inline defs and 149-line inline geometry script |
| `src/components/Home.astro` | Import new leather helper; add `leather-piece leather-piece--card` / `--tile` classes; keep `style={...}` and child components | Use shared surface CSS/API |
| `src/styles/surfaces.css` | New shared leather primitive + card/tile variable recipes; imported by `BaseLayout.astro` before `home.css` | Remove duplicated leather CSS; reusable skin |
| `src/styles/stitching.css` | New shared `.stitch-border` layer styling; imported by `BaseLayout.astro` | Move stitch layer CSS out of `home.css`; reusable |
| `src/styles/home.css` | Remove leather recipe/layer definitions moved above; retain layout, typography, positioning, color-variable override for card stitch | No duplicated recipe CSS |
| `src/layouts/BaseLayout.astro` | Add `import "../styles/surfaces.css"; import "../styles/stitching.css";` before `home.css` | Load shared styles in consistent cascade order |
| `src/scripts/home-contact.ts` | Thin controller: query `[data-stitch]`, read dataset, call `buildStitchBorderPaths`, write `[data-stitch-layer]` paths, ResizeObserver/fonts; keep `[data-stitch]` selector and no `data-cord-wrap` | Remove inline algorithm; preserve `[data-stitch]` test check |
| `src/scripts/menubar.ts` | New browser controller: measure header/tabs/band, call `buildMenubarSheetGeometry`, apply paths, set `svg.dataset.ready`/`header.dataset.menubarReady`, resize/fonts | DOM binding separate from pure geometry |
| `src/lib/contact-icons.ts` | Cord `dot` becomes `{ cx: 17.4, cy: 8.1, r: 1.5 }`; update comment | One structured dot definition; removes arc-path parsing |
| `src/lib/embroidery.ts` | Delete; replaced by `src/lib/craft/embroidery/` | Avoid duplicate palette/ids module |
| `src/lib/leather.ts` | Delete; replaced by `src/lib/craft/textures/` | Avoid duplicate texture helper |
| `src/lib/rng.ts` | Keep; imported by both scripts via `../src/lib/rng.ts` and by craft modules via explicit `.ts` path; remove local copies in scripts | Single RNG implementation |
| `scripts/generate-embroidery.mjs` | Thin runner over craft modules; keep optional `EMBROIDERY_PREVIEW` behaviour; output `src/lib/embroidery-stitches.ts` with shared type import | No source scraping/duplicated logic |
| `scripts/generate-leather-textures.mjs` | Thin runner over `LEATHER_TEXTURES` + `renderLeatherTexture`; keep `sharp` encode/logging | No duplicated noise/recipe logic |
| `tsconfig.json` | Add `"allowImportingTsExtensions": true` | Let `src/lib/craft` TS files import each other with explicit `.ts` extensions for Node type stripping while staying typechecked |
| `tests/home/home.test.ts` | Import new modules; read `Embroidery.astro`, craft modules, `surfaces.css`, `stitching.css`, thin scripts; replace generator-internal assertions with library/recipe/architecture assertions; keep all asset budgets, palette, stitch counts, anti-pattern/no-clip checks | Tests follow new structure and guard DRY/SOLID contract |
| `tests/requirements/site-frame.test.ts` | Update `WEB-FRAME-008` source checks to expect `MenuBar.astro` markup hooks + geometry in `src/lib/craft/chrome/menubar.ts` + binder in `src/scripts/menubar.ts`; add/adjust `WEB-FRAME-011` test if placed here | Registry and requirement tests must match new files |
| `tests/rendering/craft-library.test.ts` | New vitest file with pure-function tests and `WEB-FRAME-011` requirement test | Unit coverage for digitizer/fields/styles, leather manifest/render determinism, border builder, menubar geometry, architecture guards |
| `tests/home/home.e2e.ts`, `tests/site-chrome.e2e.ts`, content/integration/route tests | Expected unchanged; only adjust if a selector changes (plan keeps all existing selectors), otherwise use as regression proof | Observable behaviour must be preserved |
| `docs/requirements/index.md` | Site-frame area description/code list; add `WEB-FRAME-011` bullet and link records | Registry integrity and new shared-primitives requirement |
| `docs/requirements/site-frame.md` | Update `WEB-FRAME-008` code/statement for extracted files; add `WEB-FRAME-011` | Same |
| `docs/requirements/home-page.md` | Update `WEB-HOME-005` statement/code list (new craft files, shared renderer/surface CSS; remove deleted `src/lib/embroidery.ts`, `src/lib/leather.ts`); keep observable behaviour wording | Same |
| `docs/plans/in-progress/poster-rework/PROGRESS.json` | No change | Historical completed plan |
| `package.json`, `pnpm-lock.yaml` | No change for this work; leave existing unrelated `packageManager` diff alone | Avoid mixing unrelated changes |

Search confirms no other source or test imports these modules: references are confined to `Home.astro`, the six components above, the two scripts, `home.test.ts`, `home.e2e.ts`, `site-chrome.e2e.ts`, `site-frame.test.ts`, and the three requirement docs.

## What is missing

- All new `src/lib/craft/**` modules and `src/styles/surfaces.css`, `src/styles/stitching.css`, `src/components/Embroidery.astro`, `src/components/FeltDefs.astro`, `src/scripts/menubar.ts`, and `tests/rendering/craft-library.test.ts`.
- `tsconfig.json` option `allowImportingTsExtensions` and the switch of generators to import `.ts` modules via Node type stripping. Everything else needed already exists: `sharp` is an existing devDependency; Node `>=22.23.4` supports stripping; fonts and felt asset exist; no new npm packages or assets are needed.

## Requirement changes

- **Add `WEB-FRAME-011`** — "Shared craft rendering primitives" — type: `must do` — area: `site-frame`:
  - Statement: `src/lib/craft/` provides one library per medium (embroidery, textures, stitching) plus `src/lib/craft/chrome/menubar.ts`: a single `Embroidery.astro` renderer driven by typed artwork/palette/recipes and a pure digitizer that imports typed contact data rather than regex-scraping source; a procedural texture library owning noise, leather manifest/recipes/pixel rendering and CSS variable helpers with shared leather surface CSS; a stitching library owning the eight-layer running-stitch contract, border path builder and pure menubar sheet geometry used by thin browser binders; and shared felt definitions in `FeltDefs.astro`. `scripts/generate-embroidery.mjs` and `scripts/generate-leather-textures.mjs` are thin Node runners over the library, with one `createRng` implementation, one thread palette and one source for label geometry. Existing generated stitch data, texture files, DOM contracts, accessibility and no-JS fallbacks remain unchanged.
  - Code: list new `src/lib/craft/**` files, `src/components/Embroidery.astro`, `src/components/FeltDefs.astro`, `src/scripts/menubar.ts`, `src/styles/surfaces.css`, `src/styles/stitching.css`, scripts, generated file/assets as appropriate.
  - Tests: `tests/rendering/craft-library.test.ts`, `tests/requirements/site-frame.test.ts`, `tests/home/home.test.ts`.
  - Links: related to `WEB-FRAME-001`, `WEB-FRAME-008`, `WEB-FRAME-009`, `WEB-HOME-005`.
- **Change `WEB-HOME-005`** — keep all visual/behavioural contract text; replace file-specific mechanism text with shared-library composition: `Embroidery.astro` + craft embroidery modules/recipes/palette/artwork; leather surface helper/manifest + `surfaces.css`; `StitchBorder` + craft stitching modules; wrappers retain `ContactIcon`/`StitchedLabel`; generated data path `src/lib/embroidery-stitches.ts` and texture files/budgets remain. Update Code list to add new files and remove deleted `src/lib/embroidery.ts`, `src/lib/leather.ts`. Type/status unchanged (`must do`, `implemented`).
- **Change `WEB-FRAME-008`** — keep statement's observable geometry/fallback promises; clarify geometry lives in `src/lib/craft/chrome/menubar.ts` with binder `src/scripts/menubar.ts` and felt definitions in `FeltDefs.astro`; update Code list accordingly. Type/status unchanged.
- **Change `docs/requirements/index.md`** area map: `site-frame` covers shared craft rendering primitives; add `WEB-FRAME-011` under site-frame requirements; add related link entries.
- **No new area/split/move.** Shared rendering primitives stay in `site-frame` because that area already owns shared visual tokens, chrome and glyph primitives.
- `WEB-FRAME-001` may optionally add `surfaces.css`/`stitching.css` to its code list only if treating them as shared visual tokens; otherwise they belong to `WEB-FRAME-011` and `WEB-HOME-005`. Keep requirement links/records consistent so `tests/requirements/registry.test.ts` passes.

## Solution

### Architecture

Keep Astro's static rendering and progressive enhancement. Separate four concerns for every medium:

1. **Recipes/descriptors (data)** — typed values (artwork geometry, stitch recipes, texture recipes, manifests, palette, layer descriptors).
2. **Pure generators/algorithms** — no DOM, no `sharp`, no filesystem; browser/SSR/Node safe and unit-testable.
3. **Renderers/binders** — Astro components for static SVG/CSS, small browser controllers for DOM-measured geometry, thin Node scripts for file generation.
4. **Skin CSS primitives** — shared classes/tokens for leather surface and stitch layers.

Dependency direction is one way: components/scripts → library; scripts → library; library never imports components or Node-only packages. Adding a new tactile element is data + composition; adding a new stitch style or direction field is a registry entry.

### Target module map

```text
src/lib/craft/
  embroidery/
    types.ts       EmbroideryTone, EmbroideryStitches, recipe/artwork/mask/view types, EMBROIDERY_PAD
    palette.ts     THREAD_SHEEN_TONES, THREAD, THREAD_UNDERLAY, THREAD_SHADOW,
                   THREAD_HIGHLIGHT, EMBROIDERY_CAST_SHADOW, embroideryIds(prefix)
    recipes.ts     ICON_EMBROIDERY_RECIPES, LABEL_EMBROIDERY_RECIPE, labelRecipe(text)
    artwork.ts     LABEL_LAYOUT, CONTACT_ICON_ARTWORKS, CONTACT_LABEL_ARTWORKS,
                   contactIconArtwork(name), contactLabelArtwork(text),
                   MIRANDA_SANS_FONT_PATH
    fields.ts      DIRECTION_FIELDS registry: normal, wave, concentric, radial
    styles.ts      STITCH_STYLES registry: satin, tatami
    geometry.ts    polylineLengths, slicePolyline, simplify, polylineAngle
    digitize.ts    EDT, tracing, tone classification, emitStitches,
                   digitizeEmbroidery(artwork, mask)
    mask.ts        embroideryMaskSvg(artwork, { fontBase64? }) — pure SVG string builder
    render.ts      embroideryLayerSpec(stitches) shared layer numbers/colours;
                   silhouette underlay widths
    index.ts       public re-exports for Astro/Vitest
  textures/
    noise.ts       hash2, valueNoise, fbm, worley, smoothstep, clamp01
    leather.ts     LeatherRecipe, LeatherTextureSpec, LEATHER_CARD, LEATHER_TILES,
                   LEATHER_TEXTURES, leatherSurfaceVars(surface), leatherCardVars, leatherTileVars
    leather-render.ts  renderLeatherTexture(spec): Uint8Array (RGB pixels)
    index.ts
  stitching/
    types.ts       StitchLayerId, StitchPaths, StitchBorderOptions, layer type
    layers.ts      STITCH_BORDER_LAYERS (id, className, filter, transform)
    border.ts      buildStitchBorderPaths(options): StitchPaths | null
    index.ts
  chrome/
    menubar.ts     buildMenubarSheetGeometry(input), MENUBAR_STITCH_LAYERS,
                   MENUBAR_GEOMETRY constants
src/scripts/
  home-contact.ts  DOM binder for StitchBorder
  menubar.ts       DOM binder for MenuBar sheet
```

Use explicit `.ts` extensions for relative imports inside `src/lib/craft/**` (e.g. `import { createRng } from "../../rng.ts";`, `import type { Mask } ...`). Keep syntax erasable for Node type stripping: types/interfaces, `as const`, `satisfies`, type-only imports (`import type`), no enums or parameter properties.

### Detailed API contracts

#### Embroidery

`src/lib/craft/embroidery/types.ts`:

```ts
export type EmbroideryTone = { color: string; d: string };
export type EmbroideryStitches = { width: number; tones: EmbroideryTone[] };

export type StitchStyleId = "satin" | "tatami";
export type DirectionFieldId = "normal" | "wave" | "concentric" | "radial";

type RecipeBase = {
  field: DirectionFieldId;
  spacing: number;
  width: number;
  seed: number;
};
export type SatinRecipe = RecipeBase & { style: "satin" };
export type TatamiRecipe = RecipeBase & {
  style: "tatami";
  stitchLength: number;
  stitchGap: number;
};
export type EmbroideryRecipe = SatinRecipe | TatamiRecipe;

export type EmbroideryView = { width: number; height: number; scale: number };

export type EmbroiderySilhouette =
  | { kind: "fill"; d: string }
  | { kind: "cord"; paths: readonly string[]; dot?: { cx: number; cy: number; r: number } }
  | {
      kind: "text";
      text: string;
      x: number;
      y: number;
      fontSize: number;
      fontFamily: string;
      fontWeight: number;
      letterSpacing: number;
    };

export type EmbroideryArtwork = {
  id: string;
  view: EmbroideryView;
  silhouette: EmbroiderySilhouette;
  recipe: EmbroideryRecipe;
};

export type EmbroideryMask = {
  width: number;
  height: number;
  inside: Uint8Array;
  scale: number;
};
```

- `palette.ts` holds the single palette: `THREAD_SHEEN_TONES = ["#b69f78","#c7b28b","#d8c4a1","#e9dcc0","#f6ebd6","#fff9ed"] as const`, `THREAD = THREAD_SHEEN_TONES[3]`, `THREAD_UNDERLAY = "#b39d77"`, `THREAD_SHADOW = "#5b4527"`, `THREAD_HIGHLIGHT = "#fff7e4"`, `EMBROIDERY_CAST_SHADOW = "#241608"`, `embroideryIds(prefix)` unchanged.
- `recipes.ts` moves existing `RECIPES.icons` numbers/seeds per icon exactly and label defaults `{ spacing: 0.46, width: 0.55, style: "satin", field: "normal" }`; `labelRecipe(text)` adds `seed: 100 + text.length * 17 + text.charCodeAt(0)` as today.
- `artwork.ts`:
  - `LABEL_LAYOUT = { view: { width: 42, height: 9.2, scale: 10 }, x: 21, y: 7.05, fontSize: 7.4, fontFamily: "Miranda Sans", maskFontWeight: 800, maskLetterSpacing: -0.148 } as const`.
  - Icon view `{ width: 24, height: 24, scale: 8 }`; `CONTACT_ICON_ARTWORKS` built from `CONTACT_ICONS` (`fill` → `{kind:"fill", d}`; `cord` → `{kind:"cord", paths: cord, dot}`) + recipes, preserving key order.
  - `CONTACT_LABEL_ARTWORKS` built from `CONTACT_LINKS.map(link => link.title)`, each with `{ kind:"text", text, x:21, y:7.05, fontSize:7.4, fontFamily:"Miranda Sans", fontWeight:800, letterSpacing:-0.148 }` and `labelRecipe(text)`.
- `fields.ts`: `DIRECTION_FIELDS` maps id to a function `(x, y, ctx) => [fx, fy] | null`, where `ctx` has `view`, `mask`, and `field` (gradient field). Move existing formulas unchanged; replace hardcoded `12` centers with `view.width / 2` and `view.height / 2` (still exactly 12 for 24×24 icons; labels use `normal`). `normal` uses the existing gradient fallback; `wave`, `concentric`, `radial` move verbatim. Adding a new field = add one registry entry.
- `geometry.ts`: `polylineLengths`, `slicePolyline`, `simplify` and `polylineAngle` moved from the script with the same signatures; separated from `digitize.ts` so `styles.ts` can reuse slicing without a runtime import cycle.
- `styles.ts`: `STITCH_STYLES` maps `satin` / `tatami` to `(streamline, lengths, ctx) => void`, moving the two branches of current `emitStitches` verbatim. `emitStitches` iterates streamlines and dispatches via `STITCH_STYLES[recipe.style]`; tone classification uses `THREAD_SHEEN_TONES` and `-Math.PI / 4` light angle from `palette`/`render` constants. Adding a stitch style = add one registry entry.
- `digitize.ts`: `digitizeEmbroidery(artwork, mask): EmbroideryStitches` reproduces current flow (`createRng(recipe.seed * 7919 + 97)`, `computeField`, `traceAll`, `emitStitches`) with no source scraping and no Node/DOM dependencies. Export pure helpers (`computeField`, `slicePolyline`, `simplify`) for unit tests.
- `mask.ts`: `embroideryMaskSvg(artwork, options?)` returns `{ svg, width, height }` for `sharp`; pixel size `Math.round(view.width * view.scale) + PAD * 2` with `PAD = 2`; white background rect; fill icon black path; cord icon black stroked paths width `3.8` round caps/joins plus white circle radius `r + 0.5` and black circle radius `r`; label `<text x=21 y=7.05 text-anchor="middle" font-family="Miranda Sans" font-weight="800" font-size="7.4" letter-spacing="-0.148" fill="black">` inside SVG with embedded `@font-face` from the supplied `fontBase64` (throw clear error if missing). Mask markup stays numerically identical to current generator.
- `render.ts`: `embroideryLayerSpec(stitches)` returns `allStitches` joined `d`, `tones`, and exact layer values: shadow `{ color: THREAD_SHADOW, opacity: 0.38, width: width * 0.85, offset: "0.16 0.22" }`; highlight `{ color: THREAD_HIGHLIGHT, opacity: 0.65, width: width * 0.34, offset: "-0.14 -0.19" }`; underlay width factors: icon fill/cord `width * 0.62`, label text `width * 0.6`, cord stroke base `3.8`. Used by both `Embroidery.astro` and the generator's optional preview so preview layers cannot drift.
- Generated `src/lib/embroidery-stitches.ts` keeps exporting `ICON_STITCHES`/`LABEL_STITCHES` with identical `width` and tone `color`/`d` data. It imports `EmbroideryStitches` from `./craft/embroidery/types` (and re-exports the two embroidery types for compatibility) instead of redeclaring them. Stitch data lines must match today's file; verify by diff after regeneration.

`src/components/Embroidery.astro` props:

```ts
interface Props {
  artwork: EmbroideryArtwork;
  stitches: EmbroideryStitches;
  prefix: string;
  class?: string;
  dataAttributes?: Record<string, string>;
}
```

It renders one `<svg>` with `viewBox="0 0 ${artwork.view.width} ${artwork.view.height}"`, `aria-hidden="true"`, `focusable="false"`, spread `dataAttributes`, `<defs><EmbroideryDefs prefix={prefix}/></defs>`, a silhouette switch for `fill` / `cord` / `text` reproducing current `ContactIcon.astro` / `StitchedLabel.astro` markup (including cast shadow filter translate `0.12 0.55` / `0.10 0.55` for cord / label, underlay strokes, cord dot `<circle>`), then the shared `.embroidery-stitches` group with shadow path, tone paths and highlight path from `embroideryLayerSpec`. Wrappers:

- `ContactIcon.astro`: resolves `contactIconArtwork(name)`, `ICON_STITCHES[name]`, prefix `icon-${name.toLowerCase()}`, class list unchanged, `dataAttributes={{ "data-contact-icon": name }}`.
- `StitchedLabel.astro`: resolves `contactLabelArtwork(text)`, `LABEL_STITCHES[text]`, prefix `label-${text.toLowerCase()}`, class `home-contact-label`, `dataAttributes={{ "data-contact-label": text }}`.
- A new silhouette kind gets one branch in `Embroidery.astro`; no new layer code in callers.

`scripts/generate-embroidery.mjs` after refactor:

1. Read font file from `MIRANDA_SANS_FONT_PATH`.
2. For each artwork in `CONTACT_ICON_ARTWORKS`/`CONTACT_LABEL_ARTWORKS`: build mask SVG via `embroideryMaskSvg`, load mask with local `sharp` helper, call `digitizeEmbroidery`, store result.
3. Optional `EMBROIDERY_PREVIEW` writes preview PNG using `embroideryLayerSpec` and artwork descriptors.
4. Format and write `src/lib/embroidery-stitches.ts`; log per-item stitch/char counts as today.

#### Textures and leather surfaces

`src/lib/craft/textures/leather.ts`:

```ts
export type LeatherRecipe = {
  width: number;
  height: number;
  seed: number;
  base: readonly [number, number, number];
  grainCell: number;
  poreCell: number;
  creaseCount: number;
  scratchCount: number;
  toneShift?: number;
  creaseScale?: number;
};
export type LeatherTextureSpec = {
  id: string;         // "card" | "tile-2" ...
  fileName: string;   // "leather-card.webp" | "leather-tile-2.webp"
  url: string;        // "/leather-card.webp" ...
  quality: number;    // 72
  recipe: LeatherRecipe;
};
export type LeatherSurface = { kind: "card" } | { kind: "tile"; index: number };

export const LEATHER_CARD: LeatherTextureSpec;
export const LEATHER_TILES: readonly LeatherTextureSpec[]; // index 0..CONTACT_LINKS.length-1 -> seed index+2
export const LEATHER_TEXTURES: readonly LeatherTextureSpec[]; // [LEATHER_CARD, ...LEATHER_TILES]
export function leatherSurfaceVars(surface: LeatherSurface): string;
export function leatherTileVars(index: number): string;
export function leatherCardVars(): string;
```

- Card recipe keeps current values (`width:896, height:896, seed:1, base:[0xe9/255,0xcd/255,0xa0/255], grainCell:9.2, poreCell:3.85, creaseCount:4, scratchCount:4, creaseScale:1.3, quality:72`).
- Tile recipes built per `CONTACT_LINKS` entry with `seed = index + 2`, current values (`width:448, height:448, base:[0xa2/255,0x69/255,0x3f/255], grainCell:13.6, poreCell:5.1, creaseCount:1+(seed%2), scratchCount:1, toneShift:((seed*37)%9-4)*0.006, creaseScale:1, quality:72`). Importing `CONTACT_LINKS` from `../../contact.ts` makes the tile count single-source; if links change, regenerate textures. Tests can import manifest instead of hardcoding seed range.
- `leatherSurfaceVars({kind:"card"})` returns exact `--leather-texture:url("/leather-card.webp");--leather-pos:50% 46%`; `{kind:"tile", index}` throws `RangeError` for invalid index and emits the existing `--leather-texture`, `--leather-pos`, `--tile-tilt`, `--tile-radius` format using manifest URL and the same `tileCorner`/tilt formulas. Offers named helpers while keeping one implementation.
- `noise.ts` and `leather-render.ts` move `hash2`, `smoothstep`, `valueNoise`, `fbm`, `worley`, `clamp01`, lighting vectors and `renderLeather` logic verbatim from the script. `renderLeatherTexture(spec: LeatherTextureSpec): Uint8Array` (RGB, `width * height * 3`) uses `createRng(spec.recipe.seed * 7919 + 17)` from `../../rng.ts`; the script encodes with `sharp` using `spec.recipe.width/height` and `spec.quality` and writes `public/${spec.fileName}`.

`src/styles/surfaces.css` shared leather primitive (no layout overrides):

- `.leather-piece`: `position: relative; isolation: isolate; background-color: var(--leather-base); background-image: var(--leather-texture, none); background-size: cover; background-position: var(--leather-pos, 50% 50%); background-repeat: no-repeat; border: 0; border-radius: var(--leather-radius, 0.55rem); box-shadow: var(--leather-shadow);`
- `.leather-piece::before`: `content: ""; position: absolute; inset: 0; z-index: 2; border-radius: inherit; background-image: var(--leather-sheen, none); box-shadow: var(--leather-sheen-inset, none); pointer-events: none;`
- `.leather-piece--card`: sets `--leather-base: #e9cda0; --leather-radius: 0.58rem 0.48rem 0.54rem 0.62rem / 0.5rem 0.58rem 0.62rem 0.52rem; --leather-shadow: <card shadow list moved verbatim>; --leather-sheen: <card radial+linear gradients moved verbatim>; --leather-sheen-inset: <card inset shadows moved verbatim>;`.
- `.leather-piece--tile`: sets `--patch: #a2693f; --rim: #70492a; --leather-base: var(--patch); --leather-radius: var(--tile-radius, 0.55rem); --leather-shadow: <tile shadow list moved verbatim incl. 0 1px 1px rgba(24, 12, 4, 0.45)>; --leather-sheen: <tile gradients moved verbatim>; --leather-sheen-inset: <tile inset shadows moved verbatim>;`.
- `home.css` retains card/tile layout (widths, padding, grid, transforms using `var(--tile-tilt)`, hover/focus, typography, z-index of children), removes duplicate texture/bevel/sheen/shadow declarations, and removes hardcoded `--leather-texture` fallback from `.home-contact-card`.
- `Home.astro` renders `<section class="home-contact-card leather-piece leather-piece--card" style={leatherSurfaceVars({ kind: "card" })}>` and `<a class="leather-piece leather-piece--tile" style={leatherSurfaceVars({ kind: "tile", index })}>`; computed `backgroundImage`, `backgroundColor`, `--leather-texture`, `--tile-radius`, `--tile-tilt`, transform and shadow all stay equivalent.

`scripts/generate-leather-textures.mjs` after refactor: loop `LEATHER_TEXTURES`, call `renderLeatherTexture`, write `public/${spec.fileName}` via `sharp`, log file name/size. No recipe/RNG/noise definitions inside the script.

#### Stitching

`src/lib/craft/stitching/layers.ts`:

```ts
export type StitchLayerId =
  | "dimples" | "pucker-dark" | "pucker-light" | "shadow"
  | "holes" | "base" | "speckles" | "highlight";

export type StitchPaths = Record<StitchLayerId, string>;

export const STITCH_BORDER_LAYERS = [
  { id: "dimples", className: "stitch-dimples", filter: true },
  { id: "pucker-dark", className: "stitch-pucker-dark", filter: true },
  { id: "pucker-light", className: "stitch-pucker-light", filter: true },
  { id: "shadow", className: "stitch-shadow", filter: true, transform: "translate(0.25 0.75)" },
  { id: "holes", className: "stitch-holes", filter: false },
  { id: "base", className: "stitch-base", filter: false },
  { id: "speckles", className: "stitch-speckles", filter: false },
  { id: "highlight", className: "stitch-highlight", filter: false, transform: "translate(-0.25 -0.35)" }
] as const;
```

`border.ts`:

```ts
export type StitchBorderOptions = {
  width: number;
  height: number;
  radius: number;
  inset: number;
  seed: number;
  threadWidth?: number; // default 1.6
  dash?: number;        // default 5
  gap?: number;         // default 4
};
export function buildStitchBorderPaths(options: StitchBorderOptions): StitchPaths | null;
```

Move the whole current sampling algorithm from `src/scripts/home-contact.ts` into this pure function, preserving early returns (`null` when width/height < 24, inset bounds < 10, or total perimeter < 40), segment math, rounding, RNG seed `seed * 7919 + 17`, counts and path strings. `home-contact.ts` becomes:

```ts
const svgs = [...document.querySelectorAll<SVGSVGElement>("[data-stitch]")];
function build(svg) {
  // find host, read clientWidth/Height, parse dataset.inset/seed, host radius
  const paths = buildStitchBorderPaths({ width: W, height: H, radius: hostRadius, inset, seed });
  if (!paths) return;
  svg.setAttribute("viewBox", ...);
  for (const el of svg.querySelectorAll<SVGPathElement>("[data-stitch-layer]")) {
    const id = el.dataset.stitchLayer as StitchLayerId;
    el.setAttribute("d", paths[id] ?? "");
  }
}
// ResizeObserver + fonts.ready wiring unchanged
```

`StitchBorder.astro` maps `STITCH_BORDER_LAYERS` to `<path class={layer.className} data-stitch-layer={layer.id} filter={layer.filter ? `url(#${softId})` : undefined} transform={layer.transform} />`, keeping `class:list={["home-contact-stitch", "stitch-border", className]}` and `data-stitch`, `data-inset`, `data-seed`. `src/styles/stitching.css` owns the shared `.stitch-border` positioning/stacking (`position:absolute; inset:0; width:100%; height:100%; z-index:4; overflow:visible; pointer-events:none`), token chain and reusable layer presentation (round caps/joins, `.stitch-dimples`, `.stitch-pucker-dark`, `.stitch-pucker-light`, `.stitch-shadow`, `.stitch-holes`, `.stitch-base`, `.stitch-speckles`, `.stitch-highlight` rules using `var(--thread*)`). `home.css` keeps only the card-specific `.home-contact-card > .home-contact-stitch { --thread: ... }` override. Layer computed strokes match current values.

#### Menubar sheet geometry and felt defs

`src/lib/craft/chrome/menubar.ts`:

```ts
export type MenubarTabInput = {
  key: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
};
export type MenubarSheetInput = {
  width: number;
  height: number;
  bandTop: number;
  bandBottom: number;
  radius: number;
  tabs: readonly MenubarTabInput[];
  activeKey: string | null;
};
export type MenubarSheetGeometry = {
  clipPath: string;
  activeDye: string | null;
  inactiveDyes: Record<string, string>;
  activeStitch: string;
  tabStitches: Record<string, string>;
};
export function buildMenubarSheetGeometry(input: MenubarSheetInput): MenubarSheetGeometry;

export const MENUBAR_STITCH_LAYERS = [
  { kind: "shadow", activeAttribute: "data-sheet-stitch-active-shadow", stroke: "#000000", strokeOpacity: "0.16", transform: "translate(0.8 1)" },
  { kind: "highlight", activeAttribute: "data-sheet-stitch-active-highlight", stroke: "#ffffff", strokeOpacity: "0.18", transform: "translate(-0.6 -0.6)" },
  { kind: "main", activeAttribute: "data-sheet-stitch-active", stroke: "#2a1c0e", strokeOpacity: "0.55" }
] as const;
```

- Builders move verbatim from `MenuBar.astro` inline script: constants `FLARE = 22`, `LIFT = 20`, `IN = 5`; `tabOutline`, cusp calculation, combined silhouette clip path, `dyeShape` (active skirt + inactive), active stitch path (including no-active rectangle branch), per-tab closed loop. Input `radius` is the parsed computed border-top-left radius with default `18` (parse in binder or builder? binder parses `parseFloat(...) || 18` and passes number; builder stays pure). `inactiveDyes` returns entries for every tab key; binder only applies to existing `[data-dye-inactive]` elements by key. `tabStitches` for every tab key; binder applies to existing `[data-sheet-stitch-tab]`.
- `MenuBar.astro` keeps `<svg class="menubar-sheet" data-menubar-sheet viewBox="0 0 900 72" ...>`, renders `<FeltDefs />` (or its `<defs>` content) plus clipPath `<path data-sheet-clip/>`, full-size `<rect fill="var(--page-colour)">`, active dye path, active stitch paths from `MENUBAR_STITCH_LAYERS`, inactive dye paths per `inactiveTabs`, texture/grain/light rects, inactive stitch path loops from `MENUBAR_STITCH_LAYERS` with `data-sheet-stitch-tab={tab.key}` and `data-stitch-kind={layer.kind}`. Attribute values identical to current markup (`fill="none"`, `stroke-width="1.6"`, `stroke-dasharray="6 5"`, `stroke-linecap="round"`). Then nav/tabs/band markup unchanged, and `<script>import "../scripts/menubar";</script>` replaces inline script.
- `src/components/FeltDefs.astro`: props `{ prefix?: string }` default `""`; helper in library or component creates IDs: default ids stay exactly `felt-fibres`, `sheet-light`, `sheet-grain-coarse`, `sheet-grain-fine`, `sheet-fuzz` (already asserted by e2e `#felt-fibres image` and pattern href `/felt-fibres.svg`). Contains current `<pattern>`, `<linearGradient>`, three `<filter>` definitions with exact seeds/frequencies/values. Supported future reuse with optional prefix to avoid duplicate ids.
- `src/scripts/menubar.ts`: measures `header`, `svg`, `band`, `tabs`, computes relative rects (`L(r)`) and `cusp` inputs, calls `buildMenubarSheetGeometry`, applies `d` to `[data-sheet-clip]`, `[data-dye-active]` (if active exists), `[data-dye-inactive]` by key, all three active stitch elements (selector stays `[data-sheet-stitch-active], [data-sheet-stitch-active-shadow], [data-sheet-stitch-active-highlight]`), `[data-sheet-stitch-tab]` by key, sets `svg.dataset.ready = "true"` and `header.dataset.menubarReady = "true"`, wires `resize` and `document.fonts?.ready`. If width/height are zero or elements missing, bail as today.

### Data flow after refactor

- **Contact card (build time):** `contact.ts` + `contact-icons.ts` → `craft/embroidery/artwork.ts` + `recipes.ts` → `scripts/generate-embroidery.mjs` (sharp mask + `digitizeEmbroidery` + `mask.ts`) → `src/lib/embroidery-stitches.ts` → `ContactIcon`/`StitchedLabel` wrappers → `Embroidery.astro` + `render.ts`/`palette.ts` → static HTML. No client work for embroidery.
- **Leather (build time):** `craft/textures/leather.ts` manifest → `scripts/generate-leather-textures.mjs` (`noise.ts` + `leather-render.ts` + sharp) → `public/leather*.webp`; `Home.astro` uses same manifest's `leatherSurfaceVars` + `.leather-piece--*` classes in `surfaces.css`.
- **Stitch border (browser, decorative):** `StitchBorder.astro` outputs slots from `STITCH_BORDER_LAYERS`; bundled `home-contact.ts` measures and calls `buildStitchBorderPaths` → sets path `d`; CSS in `stitching.css`/`home.css`.
- **Menubar (browser, enhancement):** `MenuBar.astro` + `FeltDefs.astro` + `MENUBAR_STITCH_LAYERS` → bundled `menubar.ts` measures and calls `buildMenubarSheetGeometry` → writes paths/ready flags. No-JS: hidden sheet, CSS tabs/band visible.

### Options rejected and why

- **Extract helpers only inside `scripts/` as `.mjs`.** Rejected: components and client scripts could not share typed recipes/geometry/palette; would keep duplicate renderer stacks and lose typechecking/testability.
- **Keep monolithic generators, only dedupe components.** Rejected: leaves regex source scraping, duplicated palette/label geometry/cord parsing and non-reusable texture code; new elements still require generator edits.
- **Use SVG `<pattern>`/filter-only fake stitches or borders instead of individual paths.** Rejected: conflicts with `WEB-HOME-005` and guard tests (no `<pattern>`, individual stitch counts/tone groups, machine-embroidery look) and would change visuals.
- **Generate textures/embroidery at runtime in the browser (canvas/WebGL or SVG filters).** Rejected: breaks no-JS visibility, increases client bundle/CPU, and violates raster texture/static SVG contracts and size/perf expectations.
- **Move to a React/Vue component framework or generic runtime design system.** Rejected: Astro static components plus small bundled enhancement scripts already fit; extra hydration/framework cost is unnecessary (KISS).
- **Keep `src/lib/embroidery.ts` and `src/lib/leather.ts` as re-export facades alongside new folders.** Rejected: permanent indirection and duplicate API surface; phases update imports/tests/docs directly.
- **Split the library by stitch algorithm only (e.g. all stitch code in one file).** Rejected: mixes Node/pure/browser concerns and recipe data with algorithms; domain folders with one reason to change are clearer (SRP/OCP).
- **Move only pure menubar math and leave the DOM script inline in `MenuBar.astro`.** Rejected: component still carries element-specific measurement/apply code; `src/scripts/menubar.ts` keeps the component declarative and matches the existing bundled `home-contact.ts` pattern. Deferred module timing is verified by e2e; if a load race appeared, the binder would keep the same ready flags and tests wait/poll post-load state.
- **Keep leather CSS duplicated in `home.css` and just append shared classes.** Rejected: home-specific stylesheet remains the only home for reusable skin primitives; moving to `surfaces.css` with variant token sets removes copy-paste without changing computed styles.

## Phases and order

Each phase leaves the project working and tested: generators regenerate identical outputs (except the intentional type-import header in phase 2), requirements code lists stay valid, and `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, and relevant Playwright tests pass at the end of the phase.

1. **Phase 1 — Foundation, shared RNG and embroidery renderer**
   - Add `allowImportingTsExtensions` to `tsconfig.json`.
   - Update `scripts/generate-embroidery.mjs` and `scripts/generate-leather-textures.mjs` to import `createRng` from `../src/lib/rng.ts` and remove both local copies. This proves Node type-stripped TS imports in the actual toolchain.
   - Create `src/lib/craft/embroidery/palette.ts`, `types.ts` (tone/stitches and transitional silhouette types) and `render.ts`; move constants/`embroideryIds` from `src/lib/embroidery.ts` and delete it.
   - Create `src/components/Embroidery.astro` accepting `viewBox` + `silhouette` props; make `ContactIcon.astro` and `StitchedLabel.astro` wrappers; keep `EmbroideryDefs.astro`.
   - Update `tests/home/home.test.ts` renderer/palette assertions; keep behavioural e2e unchanged.
   - Leaves: identical rendered embroidery and generated data; one renderer, one palette, one RNG. Needs: nothing. Shares with later phases: palette/render spec/library notation, Node TS import pattern.

2. **Phase 2 — Embroidery digitizer, recipes, artwork and thin generator**
   - Extend `types.ts` with recipe/view/artwork/mask types; add `recipes.ts`, `artwork.ts`, `fields.ts`, `styles.ts`, `geometry.ts`, `digitize.ts`, `mask.ts`, `index.ts` under `src/lib/craft/embroidery/`; switch `Embroidery.astro` to the final `EmbroideryArtwork` prop.
   - Normalise `src/lib/contact-icons.ts` cord dot to `{ cx: 17.4, cy: 8.1, r: 1.5 }`; use `<circle>` in `Embroidery.astro` and mask builder.
   - Rewrite `scripts/generate-embroidery.mjs` as thin sharp/mask/write/preview runner; emit generated file importing shared types; label layout from `LABEL_LAYOUT` everywhere; recipes contain current satin/tatami/field/seed values verbatim.
   - Update `tests/home/home.test.ts` generator assertions to read craft recipes/fields/styles/script; add pure tests in `tests/rendering/craft-library.test.ts` (label layout, field registry outputs, style registry selection, deterministic digitize on a small synthetic mask, generator has no source-scraping regex/local RNG/palette copies).
   - Verify regenerated stitch `width`/`color`/`d` data equals current committed data (diff only expected header/type-import change) and stitch counts/e2e pass.
   - Leaves: generator thin, typed data single source. Needs phase 1; shares library layout/types with later phases.

3. **Phase 3 — Texture/leather library and shared surface CSS**
   - Add `src/lib/craft/textures/{noise,leather,leather-render,index}.ts`; delete `src/lib/leather.ts`; rewrite `scripts/generate-leather-textures.mjs` as thin runner over `LEATHER_TEXTURES`/`renderLeatherTexture`.
   - Add `src/styles/surfaces.css`; update `Home.astro` styles/classes, `home.css`, `BaseLayout.astro`; tests read new files and assert manifest/helpers; add unit tests for deterministic pixel output, manifest filenames/count from `CONTACT_LINKS`, CSS var generation and out-of-range tile error.
   - Verify regenerated WebP files are byte-identical to committed files and within budgets; contact card e2e passes.
   - Leaves: one leather pipeline and one reusable leather CSS primitive. Needs phase 1's RNG import/config; shares surface tokens with `WEB-HOME-005`.

4. **Phase 4 — Running-stitch library and StitchBorder**
   - Add `src/lib/craft/stitching/{types,layers,border,index}.ts`; add `src/styles/stitching.css`; simplify `StitchBorder.astro` and `src/scripts/home-contact.ts`; update `BaseLayout.astro` and `home.css`; test imports in `home.test.ts` stay valid.
   - Add unit tests for `buildStitchBorderPaths` (determinism, null on tiny boxes, layer keys/paths) and keep card-border e2e (7 `[data-stitch]`, computed visual behavior).
   - Leaves: shared running-stitch contract/CSS; DOM binder minimal. Needs phase 1 only; shares layer/geometry style with phase 5.

5. **Phase 5 — Menubar sheet geometry and felt definitions**
   - Add `src/components/FeltDefs.astro`, `src/lib/craft/chrome/menubar.ts`, `src/scripts/menubar.ts`; simplify `MenuBar.astro`; update `site-frame.test.ts` source assertions; add unit tests for `buildMenubarSheetGeometry` (clip/dye/stitch paths for active and no-active tab sets, per-tab loops, determinism) and layer descriptors.
   - Verify `site-chrome.e2e.ts` menubar geometry/fallback tests pass with deferred module; keep all data hooks/ready flags.
   - Leaves: component declarative, geometry testable, felt defs reusable. Needs phases 1 & 4 patterns; shares `WEB-FRAME-008` test updates.

6. **Phase 6 — Final integration, requirements and verification**
   - Add `WEB-FRAME-011` and update `WEB-FRAME-008`, `WEB-HOME-005`, `index.md` area map/code lists/links; ensure registry test passes (all code paths exist, new test title `WEB-FRAME-011:` present).
   - Remove any remaining obsolete files/exports; audit for duplicate palette/RNG/label geometry/layer stacks; update README-comments in new modules briefly describing recipe/renderer pattern.
   - Run full verification: `pnpm test`, `pnpm typecheck`, `pnpm lint`, `pnpm build`, `pnpm test:e2e`; regenerate both asset sets and confirm no unintended diffs/budget regressions; optionally capture before/after contact card/menubar screenshots across light/dark and 320/390/1440 widths for visual confirmation.
   - Leaves: complete DRY/SOLID consolidation with docs/tests aligned. Needs all earlier phases.

**Order rationale.** Foundation and renderer dedupe first because they are low-risk and establish the shared vocabulary/import pattern. The digitizer and texture phases are the riskiest algorithmic moves, each protected by deterministic golden-output checks. Stitching then menubar extract progressively more browser-side geometry; the menubar goes last because its inline script timing/no-JS fallback is the most sensitive DOM change. The final phase only aligns docs/tests and verifies the whole matrix.

## Risks and edge cases

- **Node TS type stripping incompatibility** (e.g. accidental `enum`, parameter property, extensionless relative import in a module imported by a script): keep shared library files to erasable syntax and explicit `.ts` relative imports; phase 1 proves generator execution. `astro check` catches type errors; `tsconfig` has `noEmit: true` so `allowImportingTsExtensions` is valid.
- **Generated data drift:** moving digitizer/algorithms must preserve operation order and floating-point calculations; compare regenerated `src/lib/embroidery-stitches.ts` stitch data and `public/leather-*.webp` bytes against the committed baseline, plus existing stitch-count/tone/budget tests. Do not reorder palette/tone logic or RNG call order.
- **SSR importing Node/sharp:** never import `sharp` or filesystem modules from `src/lib/craft/**`; keep mask rasterization/WebP encoding in `scripts/*.mjs` (pure mask SVG builder accepts font base64). Verify `pnpm build` and home e2e (homepage static SVG present with JavaScript off).
- **Menubar module script timing:** Astro bundles `<script>import "../scripts/menubar"</script>` as a deferred module; existing tests inspect after page load and expect ready flags/live geometry. Preserve `svg.dataset.ready = "true"` and `header.dataset.menubarReady = "true"` exactly (requirement/tests check `header.menubar[data-menubar-ready]` CSS). If a race appears, tests/behaviour rely on ready flags; do not switch to hiding the header. Re-run `tests/site-chrome.e2e.ts` no-JS fallback and resize/viewBox cases.
- **CSS cascade/specificity after splitting stylesheets:** import `surfaces.css` and `stitching.css` before `home.css` in `BaseLayout.astro`; keep layout properties (display/position/size/padding/z-index) in `home.css` and skin properties in shared files. Verify computed style assertions in `home.e2e.ts` (background image/size/color, custom props, shadows not directly asserted but gradients/leather regex updated; thread strokes, label font/fill/weight, no pattern/clip).
- **Cord dot markup change:** replacing dot `<path>` with `<circle>` must keep same center/radius, shadow/underlay colors and stroke widths; e2e's underlay scan looks at `path` elements but cord paths remain paths, and label/icon thread counts derive from embroidery layers. Verify Instagram mask output/stitch data unchanged.
- **Tile manifest tied to contact links:** deriving `LEATHER_TILES` from `CONTACT_LINKS.length` means adding/removing links requires regenerating textures; throw a clear `RangeError` in `leatherSurfaceVars` if index missing, and tests should verify manifest covers every `CONTACT_LINKS` index. Current six links/seeds 2..7 remain exactly.
- **Requirement registry rules:** `tests/requirements/registry.test.ts` checks code paths exist, test paths exist and every implemented id has a matching test title. Update `docs/requirements/*.md` in the same phase that moves/deletes files; title new requirement test `it("WEB-FRAME-011: ...")`; avoid referencing plan files in requirements.
- **Source-scanning tests becoming brittle again:** replace old literal assertions with checks on public library behavior and a few architecture invariants (no duplicate renderer layers, generators don't read source files as text, one palette/RNG definition, manifests used by both script and component), while leaving behavioral e2e assertions intact.
- **Unrelated dirty files:** `package.json`/`pnpm-lock.yaml` already carry a `packageManager` bump; do not stage/include them in this refactor and do not add dependencies.
- **Label typography:** keep `LABEL_LAYOUT` values equal to mask font `<text>` attributes and existing CSS (`font-family`/weight/letter-spacing) so computed font/width/height e2e checks and mask-regenerated stitch paths remain unchanged. The mask letter-spacing `-0.148` equals CSS `-0.02em` at `7.4px`; keep both unless intentionally changing visuals.
- **Dead exports/imports after deletions:** deleting `src/lib/embroidery.ts` and `src/lib/leather.ts` requires updating every import (`ContactIcon`, `StitchedLabel`, `EmbroideryDefs`, `Home`) and requirement tests/docs in the same phase; search confirms no other importers.
