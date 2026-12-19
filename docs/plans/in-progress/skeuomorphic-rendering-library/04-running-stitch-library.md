# Phase 4 — Running-stitch library and StitchBorder

Status: complete
Depends on: Phase 1 (craft module conventions, `tsconfig` `.ts` imports, shared RNG)
Requirements: WEB-HOME-003, WEB-HOME-005

## Why

The running-stitch border around the contact card and its six tiles is the third separate stitching implementation. Its geometry lives in a 160-line browser script (`src/scripts/home-contact.ts`) that mixes measurement, rounded-rectangle sampling, layer naming and DOM writes. `src/components/StitchBorder.astro` hardcodes eight path slots, and `src/styles/home.css` carries the layer styles with class-name coupling. There is no shared layer contract or pure path builder for other stitched borders to reuse.

This phase moves the sampling algorithm and layer contract into `src/lib/craft/stitching/`, turns `home-contact.ts` into a thin DOM binder, and moves reusable layer styling into `src/styles/stitching.css`, while keeping the rendered paths identical.

## Requirements

- Change: WEB-HOME-005 — update the contact-card code list and mechanism wording so the border is described as `StitchBorder.astro` rendering `STITCH_BORDER_LAYERS` and the bundled `src/scripts/home-contact.ts` calling `buildStitchBorderPaths` from `src/lib/craft/stitching/`, with shared layer CSS in `src/styles/stitching.css`. Update `docs/requirements/home-page.md` and the `home-page` row in `docs/requirements/index.md`.
- Change: WEB-HOME-003 — keep the static/no-shuffle promise and clarify the single bundled `src/scripts/home-contact.ts` module imports the pure running-stitch library and only decorates the contact card. Update its Code list to include `src/lib/craft/stitching/{types,layers,border,index}.ts` and `src/styles/stitching.css` if listed as related code.
- Drop: none.
- New area, split or move: None.

## Before and after

Before: `src/scripts/home-contact.ts` defines `drawStitches()`, constants `THREAD = 1.6`, `DASH = 5`, `GAP = 4`, segment sampling, `createRng(seed * 7919 + 17)` and writes eight `d` paths by CSS class selector. `StitchBorder.astro` manually writes the eight `<path>` elements, with `filter`/`transform` on four/four of them. Layer stroke/width/opacity rules live under `.home-contact-stitch` in `home.css`.

After: `src/lib/craft/stitching/border.ts` exports `buildStitchBorderPaths(options)` (pure, deterministic, returns `StitchPaths | null`); `layers.ts` exports `STITCH_BORDER_LAYERS`; `StitchBorder.astro` renders layers from that descriptor with `data-stitch-layer` and classes; `home-contact.ts` only measures hosts, calls the builder and writes paths; `stitching.css` styles `.stitch-border` layers. `[data-stitch]` count, `.stitch-*` classes, filter/transform attributes and computed colors are unchanged.

## Changes, in order

### 1. `src/lib/craft/stitching/types.ts`, `layers.ts`, `border.ts`, `index.ts` — create the running-stitch library

Why: the geometry and layer contract are pure data/functions; extracting them makes them reusable and testable, and removes class-name coupling from the script.

Sketch:
```
// types.ts
export type StitchLayerId = "dimples" | "pucker-dark" | "pucker-light" | "shadow" | "holes" | "base" | "speckles" | "highlight";
export type StitchPaths = Record<StitchLayerId, string>;
export type StitchBorderOptions = {
  width: number; height: number; radius: number; inset: number; seed: number;
  threadWidth?: number; dash?: number; gap?: number;
};
export type StitchBorderLayer = { id: StitchLayerId; className: string; filter: boolean; transform?: string };

// layers.ts
export const STITCH_BORDER_LAYERS: readonly StitchBorderLayer[] = [
  { id: "dimples", className: "stitch-dimples", filter: true },
  { id: "pucker-dark", className: "stitch-pucker-dark", filter: true },
  { id: "pucker-light", className: "stitch-pucker-light", filter: true },
  { id: "shadow", className: "stitch-shadow", filter: true, transform: "translate(0.25 0.75)" },
  { id: "holes", className: "stitch-holes", filter: false },
  { id: "base", className: "stitch-base", filter: false },
  { id: "speckles", className: "stitch-speckles", filter: false },
  { id: "highlight", className: "stitch-highlight", filter: false, transform: "translate(-0.25 -0.35)" }
];

// border.ts
export function buildStitchBorderPaths(options: StitchBorderOptions): StitchPaths | null;

// index.ts re-exports types/layers/border
```

Watch out: move the whole algorithm from `src/scripts/home-contact.ts` verbatim:
- Defaults `threadWidth = 1.6`, `dash = 5`, `gap = 4`; `round = (n) => Math.round(n * 100) / 100`.
- Return `null` when `width < 24 || height < 24`, when `x1 - x0 < 10 || y1 - y0 < 10`, or when total perimeter `< 40` (same as current early returns).
- `rr = Math.max(0.5, Math.min(Math.max(0.5, radius - inset), (x1 - x0) / 2, (y1 - y0) / 2))`; `radius` is the host's `borderTopLeftRadius` parsed by the binder (`|| 0`).
- Segments: top line → TR arc → right line → BR arc → bottom line → BL arc → left line → TL arc; `sample`, `n = Math.max(8, Math.round(total / (dash + gap)))`, `period = total / n`, `baseLen = period * (dash / (dash + gap))`, `start = ((seed * 0.37) % 1) * period`, `rand = createRng(seed * 7919 + 17)` from `../../rng.ts`.
- Per-stitch geometry: length clamp `Math.min(period - 1.2, Math.max(2.4, baseLen + (rand() * 2 - 1) * 0.5))`, angle jitter ±2°, `half = Math.max(0.2, (len - threadWidth) / 2)`, highlight `hh = Math.max(0.05, half - 0.35)`, holes/dimples dots, alternating pucker dark/light based on `(i + seed) % 2`, speckles `count = rand() < 0.7 ? 2 : 1`. Output keys map old `base`/`hl`/`holes`/`dimple`/`speck`/`puckerD`/`puckerL` to `base`/`highlight`/`holes`/`dimples`/`speckles`/`pucker-dark`/`pucker-light`.

Also changes: `src/scripts/home-contact.ts` no longer imports `createRng`; it imports `buildStitchBorderPaths` and `StitchLayerId` from `../lib/craft/stitching`.

### 2. `src/components/StitchBorder.astro` — render layers from the descriptor

Why: component should declare the SVG shell/filter and loop the shared layer list, not maintain an eighth-path class-name contract.

Sketch:
```
---
import { STITCH_BORDER_LAYERS } from "../lib/craft/stitching";
interface Props { inset?: number; seed?: number; class?: string; }
const { inset = 8, seed = 1, class: className } = Astro.props;
const softId = `stitch-soft-${seed}`;
---
<svg class:list={["home-contact-stitch", "stitch-border", className]} data-stitch data-inset={inset} data-seed={seed} aria-hidden="true" focusable="false">
  <defs><filter id={softId} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.6"/></filter></defs>
  {STITCH_BORDER_LAYERS.map((layer) => (
    <path class={layer.className} data-stitch-layer={layer.id}
      filter={layer.filter ? `url(#${softId})` : undefined}
      transform={layer.transform} />
  ))}
</svg>
```

Watch out: keep the exact filter `stdDeviation="0.6"`, id pattern `stitch-soft-${seed}`, outer classes including `home-contact-stitch`, attributes `data-stitch`, `data-inset`, `data-seed`, `aria-hidden="true"`, `focusable="false"`. Only the four filtered layers keep `filter`; shadow keeps `translate(0.25 0.75)`; highlight keeps `translate(-0.25 -0.35)`. Preserve paint order (dimples, pucker-dark, pucker-light, shadow, holes, base, speckles, highlight). Adding `stitch-border` class and `data-stitch-layer` is additive and must not break selectors.

Also changes: none.

### 3. `src/scripts/home-contact.ts` — thin DOM controller

Why: keep only measurement/resize/DOM application in the browser script; geometry lives in the library and is unit-tested in Node.

Sketch:
```
import { buildStitchBorderPaths, type StitchLayerId } from "../lib/craft/stitching";

function build(svg: SVGSVGElement) {
  const host = svg.parentElement; if (!host) return;
  const W = host.clientWidth, H = host.clientHeight; if (W < 24 || H < 24) return;
  const inset = parseFloat(svg.dataset.inset || "8");
  const seed = parseInt(svg.dataset.seed || "1", 10);
  const hostRadius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
  const paths = buildStitchBorderPaths({ width: W, height: H, radius: hostRadius, inset, seed });
  if (!paths) return;
  svg.setAttribute("viewBox", `0 0 ${round(W)} ${round(H)}`);
  for (const el of svg.querySelectorAll<SVGPathElement>("[data-stitch-layer]")) {
    const layer = el.dataset.stitchLayer as StitchLayerId;
    el.setAttribute("d", paths[layer] ?? "");
  }
}
// keep [data-stitch] selection, ResizeObserver observing svg.parentElement, window resize fallback, document.fonts?.ready then run
```

Watch out: keep the `[data-stitch]` selector (existing test checks it), do not add `data-cord-wrap`, keep `drawStitches()` called at module load implicitly via top-level invocation as now. `viewBox` rounding `Math.round(n * 100) / 100` must match old `round`; `build` sets viewBox only when builder returns non-null (old script set it after sample paths built; equivalent). Keep early skip of svg with parent missing. In the builder, old geometry code used `hostRadius = parseFloat(...) || 0` and inset default 8; dataset values come from `StitchBorder.astro` defaults.

Also changes: delete `drawStitches` helper definitions in `home-contact.ts` now moved; file shrinks to roughly 50–65 lines.

### 4. `src/styles/stitching.css`, `src/styles/home.css`, `src/layouts/BaseLayout.astro` — shared stitch layer styling

Why: layer presentation belongs with the stitching primitive, not inside homepage card CSS; reusable by any `.stitch-border` element.

Sketch:
```
/* src/styles/stitching.css */
.stitch-border {
  --thread: color-mix(in srgb, var(--patch, #8a6f4d) 45%, #59422c);
  --thread-hole: color-mix(in srgb, var(--thread) 35%, #1e0f05);
  --thread-shadow: color-mix(in srgb, var(--thread) 55%, #2a1608);
  --thread-light: color-mix(in srgb, var(--thread) 50%, #fff3da);
  position: absolute; inset: 0; z-index: 4; width: 100%; height: 100%;
  overflow: visible; pointer-events: none;
}
.stitch-border path { fill: none; stroke-linecap: round; stroke-linejoin: round; }
.stitch-border .stitch-dimples { ... } /* all eight layer rules moved verbatim from home.css */
```
`home.css` retains only `.home-contact-card > .home-contact-stitch { --thread: color-mix(in srgb, #e9cda0 35%, #5c3f23); }` and removes the moved `.home-contact-stitch`/`.home-contact-stitch path`/layer blocks. `BaseLayout.astro` imports `../styles/stitching.css` before `../styles/home.css`.

Watch out: keep `z-index: 4` (card title/links are z-index 3, leather sheen `::before` z-index 2); keep all color-mix percentages/opacities/widths exactly:
- dimples stroke `var(--thread-hole)`, width 2.4, opacity 0.20
- pucker-dark stroke `var(--thread-hole)`, width 1.4, opacity 0.08
- pucker-light stroke `var(--thread-light)`, width 1.4, opacity 0.09
- shadow stroke `var(--thread-shadow)`, width 1.8, opacity 0.38
- holes stroke `var(--thread-hole)`, width 1.2, opacity 0.62
- base stroke `var(--thread)`, width 1.6
- speckles stroke `color-mix(in srgb, #fff5df 68%, var(--thread))`, width 0.5, opacity 0.55
- highlight stroke `var(--thread-light)`, width 0.55, opacity 0.62
Do not change the tile `--patch` fallback chain: tiles inherit `--patch: #a2693f` from `.leather-piece--tile` (Phase 3); card overrides `--thread` with `.home-contact-card > .home-contact-stitch`.

Also changes: update `tests/home/home.test.ts` if any source assertions read `home.css` for stitch styling (search shows none currently; add new assertions for `stitching.css`/`StitchBorder` as part of step 5).

### 5. Requirements and tests — unit coverage for border builder and layer contract

Why: the browser geometry is now testable in Node and requirement docs must list the new library files.

Sketch:
```
tests/rendering/craft-library.test.ts:
  "craft stitch border is deterministic and returns all eight layer paths"
  "craft stitch border returns null for boxes too small to fit stitches"
  "craft stitch border layers preserve paint order, classes and transforms"
tests/home/home.test.ts (WEB-HOME-005):
  assert StitchBorder.astro maps STITCH_BORDER_LAYERS and data-stitch-layer;
  assert home-contact.ts imports buildStitchBorderPaths and has no local createRng/sampling.
```

Watch out: keep `tests/home/home.e2e.ts` unchanged; its `[data-stitch]` count (7) and computed rendering must pass. Update `docs/requirements/home-page.md` `WEB-HOME-003` and `WEB-HOME-005` code lists/statement and `docs/requirements/index.md` home-page row to include `src/lib/craft/stitching/types.ts`, `src/lib/craft/stitching/layers.ts`, `src/lib/craft/stitching/border.ts`, `src/lib/craft/stitching/index.ts`, `src/styles/stitching.css` as individual paths (registry parser checks literal tokens).

Also changes: `BaseLayout.astro` style import list; no changes to `Home.astro` usage of `<StitchBorder inset={8} seed={seed} />` (still calls same component API).

## Decisions already made

- Layer identity is the semantic `StitchLayerId` (`"pucker-dark"`, etc.), with class names and transforms in `STITCH_BORDER_LAYERS` — why: removes JS/CSS class-name contract coupling and allows renderer/script to iterate layers — rests on: current eight paths/out object keys and home.css selectors — reconsider if: only one consumer remains and descriptor overhead is unwarranted (not expected given library goal).
- Geometry defaults (`threadWidth: 1.6`, `dash: 5`, `gap: 4`) live in `buildStitchBorderPaths` — why: makes builder callable with just box/inset/radius/seed and keeps visual tuneable in one place — rests on: current constants inside `drawStitches` — reconsider if: per-instance stitch density becomes configurable via `data-*` attributes later.
- Keep client-rendered overlay for the contact card instead of server-rendering — why: host width/border radius are layout-dependent and there is no fixed SVG viewBox until measured; no-JS contact links remain fully usable — rests on: `WEB-HOME-003`/`WEB-HOME-005` and current browser delegate — reconsider if: server can know exact host geometry or a CSS-only border is chosen.
- Keep style layer defaults in `stitching.css` rather than inline SVG attributes — why: lets themes/surfaces tune stroke colours via CSS variables while preserving `.stitch-*` class styling — rests on: existing `home.css` rules and e2e computed checks — reconsider if: SVG presentational attributes are needed for portability.

## Tests first

- `tests/rendering/craft-library.test.ts::"craft stitch border is deterministic and returns all eight layer paths"` — calls `buildStitchBorderPaths({ width: 320, height: 180, radius: 12, inset: 8, seed: 3 })` twice, compares deep equality, asserts all eight keys present/non-empty and path strings rounded to 2 decimals; fails today because library module doesn't exist.
- `tests/rendering/craft-library.test.ts::"craft stitch border returns null for boxes too small to fit stitches"` — checks small width/height/inset cases return `null`; fails today.
- `tests/rendering/craft-library.test.ts::"craft stitch border layers preserve paint order, classes and transforms"` — asserts `STITCH_BORDER_LAYERS` ids/classes/filter flags/transforms exact; fails today.
- `tests/home/home.test.ts::"WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links"` — updated source checks for `StitchBorder.astro`/`home-contact.ts`/`stitching.css`; fails after edit until implementation.
- Existing `tests/home/home.e2e.ts::"WEB-HOME-005: ..."` unchanged — guards `[data-stitch]` count and rendered overlay.

## Risks

- Moving algorithm into `border.ts` changes floating rounding/rng draw order — move operations verbatim and compare `d` output for same dimensions/seeds by keeping a temporary baseline during implementation; unit test determinism and rounding.
- `StitchBorder.astro` extra class / changed path order alters stacking or CSS specificity — keep order and `.home-contact-stitch` class; run `home.e2e.ts` checks and visually inspect border layers.
- `home-contact.ts` loses early return semantics or path clearing — mirror early returns (`!paths` do nothing; no viewBox set) and mapping by `data-stitch-layer`; old script set `d` even to empty strings; keep `?? ""`.
- Styling moved out of `home.css` while BaseLayout import order changes colors — import `stitching.css` before `home.css`, retain exact color-mix values, check computed strokes with browser/devtools if e2e doesn't assert each layer.
- Test/requirements stale references — update home-page docs and index row in same change; registry test checks every listed code path exists.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm test`, `pnpm typecheck`, `pnpm lint` and `pnpm build` pass.
- [x] `tests/home/home.e2e.ts` passes unchanged (contact card `[data-stitch]` count 7, computed rendering).
- [x] Requirements (`docs/requirements/home-page.md`, `docs/requirements/index.md`) updated and checked.
- [x] Review is clean.
