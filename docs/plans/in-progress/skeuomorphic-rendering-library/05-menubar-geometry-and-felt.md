# Phase 5 — Menubar sheet geometry and felt definitions

Status: complete
Depends on: Phase 1 (`tsconfig` `.ts` imports, craft module conventions), Phase 4 (layer descriptor pattern and shared CSS convention)
Requirements: WEB-FRAME-008

## Why

`src/components/MenuBar.astro` currently contains 149 lines of inline geometry script that measures live tab rectangles, computes cusps and fillets, builds the clip path, per-tab dye regions, active stitch path and inactive stitch loops, writes them to SVG path elements and sets ready flags. Its `<defs>` block embeds felt pattern/gradient/grain/fuzz definitions that are only reusable if copied. This geometry cannot be tested without a browser and adding another die-cut felt shape would mean copying path-building code.

This phase extracts pure geometry into `src/lib/craft/chrome/menubar.ts`, extracts reusable felt definitions into `src/components/FeltDefs.astro`, and leaves `MenuBar.astro` with markup plus a small bundled DOM binder `src/scripts/menubar.ts`. All path outputs, data attributes, ready hooks, resize behaviour and the no-JavaScript fallback stay unchanged.

## Requirements

- Change: WEB-FRAME-008 — keep the page-colour mapping, felt sheet geometry and fallback promises; update the statement and Code list to say geometry is built by `src/lib/craft/chrome/menubar.ts` (`buildMenubarSheetGeometry`), applied by `src/scripts/menubar.ts`, and felt defs rendered by `src/components/FeltDefs.astro`. Update `docs/requirements/site-frame.md` and the `site-frame` row/file list in `docs/requirements/index.md`.
- Drop: none.
- New area, split or move: None.

## Before and after

Before: `MenuBar.astro` has inline `<defs>` (pattern `felt-fibres`, gradient `sheet-light`, filters `sheet-grain-coarse`, `sheet-grain-fine`, `sheet-fuzz`) and an inline `<script is:inline>` with `build()`, `L()`, `tabOutline()`, `dyeShape()`, `bounds()`, `loopFor()`, path writers and ready flags. Stitch attributes (`stroke-width="1.6"`, `stroke-dasharray="6 5"`, colours/opacities/translates) repeat inline for active/inactive paths.

After: `FeltDefs.astro` owns the textured felt `<defs>`; `src/lib/craft/chrome/menubar.ts` owns pure `buildMenubarSheetGeometry(input)` and `MENUBAR_STITCH_LAYERS`; `src/scripts/menubar.ts` measures the DOM, calls the builder and writes paths/ready flags; `MenuBar.astro` renders markup/loops and imports the bundled script. DOM hooks and path geometry are identical.

## Changes, in order

### 1. `src/lib/craft/chrome/menubar.ts` — pure sheet geometry and stitch layer descriptor

Why: geometry is pure math over measured rectangles and should be unit-tested without DOM; stitch layer attributes should live in one descriptor instead of repeated JSX/HTML attributes.

Sketch:
```
export type MenubarTabInput = { key: string; left: number; top: number; right: number; bottom: number };
export type MenubarSheetInput = {
  width: number; height: number; bandTop: number; bandBottom: number;
  radius: number; tabs: readonly MenubarTabInput[]; activeKey: string | null;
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
export const MENUBAR_STITCH_WIDTH = "1.6";
export const MENUBAR_STITCH_DASH = "6 5";
export const MENUBAR_FLARE = 22;
export const MENUBAR_LIFT = 20;
export const MENUBAR_STITCH_INSET = 5;
```

Watch out: move the current math verbatim:
- `tab` rects are already relative to header top-left (binder converts with `left - headerRect.left`, `top - headerRect.top`, `right - headerRect.left`, `bottom - headerRect.top`; keep `right`/`bottom` absolute relative offsets, not width/height).
- `cusps[i-1]` for tab index i = `{ x: ((tabs[i - 1].right + FLARE) + (tabs[i].left - FLARE)) / 2, y: bandTop - 6 }` using exact current expression order.
- `bounds(i)`: `lx = i === 0 ? tab.left - FLARE : cusps[i - 1].x`, `ly = i === 0 ? bandTop : cusps[i - 1].y`, `rx = last ? tab.right + FLARE : cusps[i].x`, `ry = last ? bandTop : cusps[i].y`.
- `radius` is `Rc` = parsed computed top-left radius with fallback 18 (binder parses; builder uses `Math.max(radius - inset, 2)` for inset `iR`; outer arcs use `radius`).
- Clip path: combined silhouette composition with `M 0 H L 0 bandTop`, each tab top arc + flares + cusps, closing `L W bandTop L W H Z` exactly as current script.
- `dyeShape(i, skirt)`: active uses `skirt=true` (`bottom = bandBottom`), inactive uses `bandTop`; active index found via `activeKey` among `tabs`; `activeDye` null if no match; `inactiveDyes` map entries for every tab key that is not the active key (old script applies them to existing inactive path elements). All numeric formatting uses `f = (n) => Math.round(n * 10) / 10` for coordinates and `Math.round(n * 10) / 10`? Current script defines `const f = (n) => Math.round(n * 10) / 10;` and uses `f(t.x + inset)` etc. Move this helper into builder; do not round strokes that weren't rounded (e.g. `f(Rc)` only where current code used `f`; verify exact path strings by comparing before/after in tests).
- Active stitch: when `activeIdx < 0`, `M IN (H - IN) L IN (bandTop + IN) L (W - IN) (bandTop + IN) L (W - IN) (H - IN) Z`; otherwise current inset path around active tab + bar, including `tabOutline(t, IN)` and final `Z`. `tabStitches` for every tab key uses current `loopFor(i)` closed loop (including arcs and `Z`).
- Note `MENUBAR_FLARE`, `MENUBAR_LIFT`, `MENUBAR_STITCH_INSET` constants; existing script uses local `FLARE = 22`, `LIFT = 20`, `IN = 5`. Keep `bandTop - 6` cusp y literal.

Also changes: none.

### 2. `src/components/FeltDefs.astro` — reusable felt definitions

Why: felt fibre pattern, light gradient, coarse/fine grain and fuzz filters are reusable texture definitions, not menubar geometry; extracting them removes inline noise from `MenuBar.astro`.

Sketch:
```
---
interface Props { prefix?: string }
const { prefix = "" } = Astro.props;
const id = (name: string) => (prefix ? `${prefix}-${name}` : name);
---
<defs>
  <pattern id={id("felt-fibres")} width="240" height="240" patternUnits="userSpaceOnUse">
    <image href="/felt-fibres.svg" width="240" height="240"/>
  </pattern>
  <linearGradient id={id("sheet-light")} x1="0" y1="0" x2="0" y2="1"> ...3 stops exact... </linearGradient>
  <filter id={id("sheet-grain-coarse")} ...> ... feTurbulence baseFrequency="0.012 0.018" numOctaves="3" seed="5" ... </filter>
  <filter id={id("sheet-grain-fine")} ...> ... feTurbulence baseFrequency="0.9" numOctaves="2" seed="3" ... </filter>
  <filter id={id("sheet-fuzz")} ...> ... feTurbulence baseFrequency="0.35" numOctaves="2" seed="7" ... feDisplacementMap scale="2.2" ... </filter>
</defs>
```

Watch out: with default `prefix=""`, IDs must remain exactly `felt-fibres`, `sheet-light`, `sheet-grain-coarse`, `sheet-grain-fine`, `sheet-fuzz` so `MenuBar` references and `tests/site-chrome.e2e.ts` (`#felt-fibres image`, pattern href `/felt-fibres.svg`) stay unchanged. Copy every attribute/value from current `MenuBar.astro:24-45` (matrix values, rect sizes, operators, x/y/width/height percentages) verbatim. The component renders only `<defs>` for felt/grain/filters; clipPath `sheet-clip` stays in `MenuBar.astro` because its child path is populated by script.

Also changes: none.

### 3. `src/scripts/menubar.ts` — DOM measurement/apply binder

Why: separate DOM mutation and measurement from pure geometry; keep same ready-flag and no-JS contract.

Sketch:
```
import { buildMenubarSheetGeometry } from "../lib/craft/chrome/menubar";
const header = document.querySelector(".menubar");
const svg = header?.querySelector("[data-menubar-sheet]");
const band = header?.querySelector(".menubar-band");
const tabs = header ? [...header.querySelectorAll(".menubar-tab")] : [];
if (!header || !svg || !(band instanceof HTMLElement) || tabs.length === 0) return;
const clipPath = svg.querySelector("[data-sheet-clip]");
const activeStitchEls = svg.querySelectorAll("[data-sheet-stitch-active], [data-sheet-stitch-active-shadow], [data-sheet-stitch-active-highlight]");
// measure header rect, tab rects relative to header, and band relative top/bottom:
//   rel(r) = { left: r.left - hr.left, top: r.top - hr.top, right: r.right - hr.left, bottom: r.bottom - hr.top }
//   tabs = tabEls.map((t) => ({ key: t.dataset.tabKey, ...rel(t.getBoundingClientRect()) }))
// radius = parseFloat(getComputedStyle(tabEls[0]).borderTopLeftRadius) || 18
// activeKey = tabs.find((tab) => tab.getAttribute("aria-current") === "page")?.dataset.tabKey ?? null
const geometry = buildMenubarSheetGeometry({ width: W, height: H, bandTop: bandRect.top - hr.top, bandBottom: bandRect.bottom - hr.top, radius, tabs, activeKey });
// set viewBox `0 0 ${f(W)} ${f(H)}`; clipPath d; activeDye if element+value; inactive dyes by key; active stitch d; tab stitches by key
svg.dataset.ready = "true"; header.dataset.menubarReady = "true";
// build(); window.addEventListener("resize", build); document.fonts?.ready.then(build).catch(() => {})
```

Watch out: convert DOM rects to header-relative `{ left: r.left - hr.left, top: r.top - hr.top, right: r.right - hr.left, bottom: r.bottom - hr.top }` (the old `L()` helper's `{ x, y, r, b }` maps to `{ left, top, right, bottom }`); band input uses `bandRect.top - hr.top` / `bandRect.bottom - hr.top`. `svg.setAttribute("viewBox", ...)` uses the old one-decimal `f` helper on W/H. For inactive dyes, loop `svg.querySelectorAll("[data-dye-inactive]")` and look up `geometry.inactiveDyes[el.dataset.dyeInactive]`; do not write `d` when undefined. For active stitch elements, write `geometry.activeStitch` to all three paths (or all matching elements). For tab stitches, select `svg.querySelectorAll("[data-sheet-stitch-tab]")`, look up by `dataset.sheetStitchTab`; write `geometry.tabStitches[key] ?? ""`. Set ready flags only after all writes, exactly as now. Keep no top-level waits that delay initial build.

Also changes: `MenuBar.astro` removes inline is:inline script and adds `<script>import "../scripts/menubar";</script>` after markup (Astro bundles and defers module; existing tests run after page load; `header.dataset.menubarReady` and `svg.dataset.ready` still set).

### 4. `src/components/MenuBar.astro` — render defs/layers via shared modules and simplify markup

Why: component becomes declarative markup plus derived tab list; repeated stitch attributes are replaced by looping `MENUBAR_STITCH_LAYERS`.

Sketch:
```
---
import { MENU_TABS, PAGE_META, type PageKey } from "../lib/pages";
import FeltDefs from "./FeltDefs.astro";
import { MENUBAR_STITCH_LAYERS, MENUBAR_STITCH_DASH, MENUBAR_STITCH_WIDTH } from "../lib/craft/chrome/menubar";
const { page } = Astro.props;
const meta = PAGE_META[page];
const inactiveTabs = MENU_TABS.filter((tab) => tab.key !== meta.activeTab);
---
<svg class="menubar-sheet" data-menubar-sheet viewBox="0 0 900 72" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <FeltDefs />
  <defs><clipPath id="sheet-clip"><path data-sheet-clip/></clipPath></defs>
  <g clip-path="url(#sheet-clip)" filter="url(#sheet-fuzz)">
    <rect width="100%" height="100%" style="fill:var(--page-colour)"/>
    {meta.activeTab && <path data-dye-active style="fill:var(--page-colour)"/>}
    {MENUBAR_STITCH_LAYERS.map((layer) => (
      <path {...{ [layer.activeAttribute]: "" }} fill="none" stroke={layer.stroke}
        stroke-opacity={layer.strokeOpacity} stroke-width={MENUBAR_STITCH_WIDTH}
        stroke-dasharray={MENUBAR_STITCH_DASH} stroke-linecap="round" transform={layer.transform} />
    ))}
    {inactiveTabs.map((tab) => <path data-dye-inactive={tab.key} style={`fill:${tab.colour}`}/>)}
    {/* grain/fibre/light rects unchanged: url(#sheet-grain-coarse), #sheet-grain-fine, #felt-fibres, #sheet-light */}
    {inactiveTabs.map((tab) => (
      <>
        {MENUBAR_STITCH_LAYERS.map((layer) => (
          <path data-sheet-stitch-tab={tab.key} data-stitch-kind={layer.kind} fill="none"
            stroke={layer.stroke} stroke-opacity={layer.strokeOpacity} stroke-width={MENUBAR_STITCH_WIDTH}
            stroke-dasharray={MENUBAR_STITCH_DASH} stroke-linecap="round" transform={layer.transform} />
        ))}
      </>
    ))}
  </g>
</svg>
<nav ...unchanged...>
<div class="menubar-band" ... />
<script>import "../scripts/menubar";</script>
```

Watch out: DOM attribute names/order semantics must match old markup: active paths have `data-sheet-stitch-active` (fulfill empty attr via spread/key mechanism that emits the attribute, e.g. `data-sheet-stitch-active={layer.kind === "main" ? "" : undefined}` plus shadow/highlight conditionals, or helper `attributesFor(layer)` returning `{}` with exact key), tests select `[data-sheet-stitch-active], [data-sheet-stitch-active-shadow], [data-sheet-stitch-active-highlight]` and expect count 3. Inactive paths keep `data-sheet-stitch-tab={tab.key}` and `data-stitch-kind="shadow" | "highlight" | "main"` and count 6 (active page) or 9 (no active page). Keep `data-dye-active` only when `meta.activeTab`; keep `style="fill:var(--page-colour)"`; keep `style={`fill:${tab.colour}`}` on inactive dyes. Keep pattern/gradient/filter references and `data-sheet-clip`. Verify Astro renders spread attributes correctly; avoid adding wrapper elements that change CSS selectors.

Also changes: remove `FLARE`, `LIFT`, `IN`, `cusps`, `bounds`, `tabOutline`, `dyeShape`, `loopFor`, `build()` from `MenuBar.astro`; component drops from 238 lines to roughly 100–130 lines.

### 5. Requirements and tests — update `WEB-FRAME-008` source checks and add geometry tests

Why: old test reads `MenuBar.astro` for ready flags/geometry that now live in the library/binder; tests should assert pure geometry plus preserved DOM hooks.

Sketch:
```
tests/requirements/site-frame.test.ts (WEB-FRAME-008):
  MenuBar.astro: keep checks for data-menubar-sheet, data-dye-active, data-dye-inactive,
    data-sheet-stitch-active, data-sheet-stitch-tab, aria-current markup, --tab-colour, --page-colour,
    felt-fibres href and FeltDefs/script import;
  craft/chrome/menubar.ts: check buildMenubarSheetGeometry, MENUBAR_STITCH_LAYERS;
  scripts/menubar.ts: check header.dataset.menubarReady, svg.dataset.ready, buildMenubarSheetGeometry usage;
  site-chrome.css: keep existing selectors/rules assertions; felt file budget unchanged.
tests/rendering/craft-library.test.ts:
  "craft menubar geometry builds clip, dyes and stitch paths for active and no-active pages"
  "craft menubar geometry is deterministic and preserves tab loop keys"
  "craft menubar stitch layers keep colors, offsets and paint order"
```

Watch out: `tests/requirements/site-frame.test.ts` currently requires literal `"header.dataset.menubarReady"` and `"svg.dataset.ready"` in `menuBar` source; move those assertions to the binder file rather than deleting coverage. Keep all e2e geometry counts (`activeStitchCount === 3`, inactive 6/9), viewBox width/height checks, computed colours/band, and no-JS fallback tests; if deferred module timing causes a race in `site-chrome.e2e.ts`, verify via polling/wait for ready state but do not change runtime fallback behaviour.

Also changes: `docs/requirements/site-frame.md` `WEB-FRAME-008` Code list add `src/components/FeltDefs.astro`, `src/lib/craft/chrome/menubar.ts`, `src/scripts/menubar.ts` as individual paths; `index.md` site-frame row file list add the same. No requirement text in plan files.

## Decisions already made

- Menubar geometry is pure and takes measured rectangles/band/radius/activeKey; DOM measurement stays in `src/scripts/menubar.ts` — why: geometry unit-testable in Node, binder small and mirrors `home-contact.ts` — rests on: current script operates only on already-computed `hr`/`bandR`/`trs`/`Rc` values — reconsider if: geometry needs live DOM measurement (unlikely).
- `activeKey` comes from DOM `aria-current="page"` tab in binder, matching old script — why: geometry input is independent of page metadata and works for any rendered tab set — rests on: current script's `tabs.findIndex(t => t.getAttribute("aria-current") === "page")` — reconsider if: geometry should accept active index from page meta instead (DOM is single source for layout).
- Keep module script via Astro `<script>import "../scripts/menubar"</script>` instead of inline code — why: bundles shared TS module with Astro/Vite, keeps component declarative; existing CSS hides `.menubar-sheet` until `data-menubar-ready`, so deferred execution has no flash — rests on: `site-chrome.e2e.ts` waits after `page.goto` load and no-JS fallback test disables JS — reconsider if: module timing causes a measured regression, then use an inline module loading the same binder (not duplicated logic).
- `FeltDefs.astro` defaults to empty prefix with exact existing IDs — why: preserves e2e `#felt-fibres` and pattern references while optional prefix supports future multiple felt elements — rests on: current single menubar sheet and `tests/site-chrome.e2e.ts` selector — reconsider if: multiple felt surfaces exist on one page (then pass prefix everywhere).
- Stitch layer constants are shared descriptors (`MENUBAR_STITCH_LAYERS`) with inline stroke attrs rather than CSS classes — why: menubar stitching uses dashed stitches with inline shadow/highlight offsets that don't share `.stitch-border`'s running-stitch layer visual; descriptor removes repeated literals without changing DOM/CSS — rests on: current MenuBar inline attributes and site-chrome e2e counts — reconsider if: menubar stitch styling should move into `stitching.css` classes later.

## Tests first

- `tests/rendering/craft-library.test.ts::"craft menubar geometry builds clip, dyes and stitch paths for active and no-active pages"` — calls builder with sample 3-tab geometry (active `"projects"` and `activeKey: null`), checks clip starts `M0` / includes `Z`, activeDye set/null, inactiveDyes keys, activeStitch/inset-rectangle branch, tabStitches keys; fails today because module doesn't exist.
- `tests/rendering/craft-library.test.ts::"craft menubar geometry is deterministic and preserves tab loop keys"` — same input twice deep-equal, loops present for each tab key, all coordinates finite/rounded as expected; fails today.
- `tests/rendering/craft-library.test.ts::"craft menubar stitch layers keep colors, offsets and paint order"` — asserts `MENUBAR_STITCH_LAYERS` values/order and active attributes; fails today.
- `tests/requirements/site-frame.test.ts::"WEB-FRAME-008: maps each page key to a page colour and renders the SVG felt menubar geometry"` — updated to read `FeltDefs.astro`, craft menubar module and `src/scripts/menubar.ts` for moved hooks; fails after test edit until implementation.
- `tests/site-chrome.e2e.ts::"WEB-FRAME-008: colours tabs and the active band from MenuBar SVG geometry with a no-JS fallback"` — unchanged; must keep passing for geometry counts, computed styles, resize viewBox and no-JS fallback.

## Risks

- Deferred module script vs old inline timing: `page.goto` waits for load and module scripts execute before load; no-JS fallback hides sheet via CSS. Risk of a geometry race if fonts/tabs resize after load — binder keeps immediate `build()`, `resize` listener and `document.fonts.ready.then(build)`, same as inline script; verify e2e.
- Path-output drift from moving math: copy arithmetic/formatting exact; compare generated path strings before/after for representative rects in tests or a temporary script; keep `f` rounding placement identical.
- DOM attribute rendering differences in Astro loops/spreads (boolean/empty data attributes may be omitted) — explicitly produce `data-sheet-stitch-active`, `data-sheet-stitch-active-shadow`, `data-sheet-stitch-active-highlight` attributes (e.g. map layer to attribute object or conditional attributes), verify e2e count 3 active / 6 or 9 inactive. If spread doesn't emit attribute reliably, use three explicit branches or a helper returning a key with empty string.
- FeltDefs duplicate IDs if prefix used elsewhere — only menubar renders default prefix; future reuse passes prefix and consumers must build matching `url(#...)` ids; document in component comment.
- `MenuBar.astro` imports `MENUBAR_STITCH_LAYERS` from TS module during Astro SSR/build; module must be browser-safe pure constants (no DOM/Node imports) — keep `src/lib/craft/chrome/menubar.ts` pure.
- Existing tests reading `MenuBar.astro` for ready flags/geometry — move those specific assertions to `src/scripts/menubar.ts`/`src/lib/craft/chrome/menubar.ts` rather than deleting coverage; keep e2e DOM coverage primary.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm test`, `pnpm typecheck`, `pnpm lint` and `pnpm build` pass.
- [x] `tests/site-chrome.e2e.ts` passes unchanged, including no-JS fallback and geometry counts.
- [x] Requirements (`docs/requirements/site-frame.md`, `docs/requirements/index.md`) updated and checked.
- [x] Review is clean.
