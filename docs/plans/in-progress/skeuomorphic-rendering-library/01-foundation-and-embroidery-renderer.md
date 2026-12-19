# Phase 1 — Foundation, shared RNG, palette and embroidery renderer

Status: complete
Depends on: none
Requirements: WEB-HOME-005

## Why

The skeuomorphic work was built medium by medium. Before the generators or the stitch/leather code can move into shared modules, the project needs one way for TypeScript library code under `src/lib/` to be imported by both Astro components and Node scripts, one RNG, and one thread palette. The two embroidery components (`src/components/ContactIcon.astro` and `src/components/StitchedLabel.astro`) also currently repeat the complete layer stack — defs, silhouette shadow, underlay, stitch group, shadow path, tone paths and highlight path — so every thread-shading change has to be made twice.

This phase establishes the foundation and removes the most obvious duplication first. It intentionally keeps the generator's digitizer in place until Phase 2 so the visual output can be proven unchanged before the algorithm moves.

## Requirements

- Change: WEB-HOME-005 — from "embroidery layers and thread constants split between `ContactIcon.astro`, `StitchedLabel.astro`, `src/lib/embroidery.ts` and generator-local `TONES`" to "one `src/components/Embroidery.astro` renderer and shared `src/lib/craft/embroidery/palette.ts` + `render.ts` used by both wrappers and the embroidery generator". Update the statement and Code list in `docs/requirements/home-page.md` and the `home-page` row in `docs/requirements/index.md`.
- Drop: none.
- New area, split or move: None. Shared craftsmanship primitives stay in `site-frame` (new requirement arrives in Phase 6 after all primitives exist).

## Before and after

Before: `ContactIcon.astro` and `StitchedLabel.astro` each render their own copy of the embroidery layer stack. Thread constants live in `src/lib/embroidery.ts`; the generator has its own `TONES` array. `createRng` is copied in `scripts/generate-embroidery.mjs` and `scripts/generate-leather-textures.mjs`. `tsconfig.json` does not allow explicit `.ts` import specifiers.

After: both wrappers render `Embroidery.astro`, which reads the shared palette and layer spec from `src/lib/craft/embroidery/`. Both scripts import `createRng` from `src/lib/rng.ts` using a `.ts` specifier (Node type stripping on Node >= 22.23.4). The palette has one definition, consumed by both runtime and generator. Rendered contact-card SVG and generated stitch data are identical to today.

## Changes, in order

### 1. `tsconfig.json` — allow `.ts` relative imports

Why: Node's native type stripping requires explicit `.ts` file extensions in ESM relative imports; the same specifiers must pass `astro check`.

Sketch:
```
{
  "compilerOptions": {
    "allowImportingTsExtensions": true
  }
}
```

Watch out: `tsconfig.json` already has `"noEmit": true`, so TypeScript accepts `allowImportingTsExtensions`. Keep `moduleResolution: "Bundler"`, `isolatedModules: true`, and the existing `include`. Node only strips erasable syntax: shared craft modules must avoid `enum`, namespaces and constructor parameter properties, and must use `import type` for type-only imports. Scripts stay `.mjs` and are not included in `tsconfig.json`.

Also changes: none.

### 2. `src/lib/craft/embroidery/palette.ts`, `types.ts`, `render.ts` — create the shared embroidery core

Why: one palette and one layer specification end the split between renderer components and the generator. Pure types/constants are safe for Astro SSR, browser bundles and Node scripts.

Sketch:
```
// palette.ts
export const THREAD_SHEEN_TONES = ["#b69f78", "#c7b28b", "#d8c4a1", "#e9dcc0", "#f6ebd6", "#fff9ed"] as const;
export const THREAD = THREAD_SHEEN_TONES[3]; // "#e9dcc0"
export const THREAD_UNDERLAY = "#b39d77";
export const THREAD_SHADOW = "#5b4527";
export const THREAD_HIGHLIGHT = "#fff7e4";
export const EMBROIDERY_CAST_SHADOW = "#241608";
export function embroideryIds(prefix: string): { blur: string }; // `embroidery-blur-${prefix}`

// types.ts (expanded in Phase 2)
export type EmbroideryTone = { color: string; d: string };
export type EmbroideryStitches = { width: number; tones: EmbroideryTone[] };

// render.ts
export type EmbroideryLayerSpec = {
  allStitches: string;
  tones: readonly EmbroideryTone[];
  shadow: { color: string; opacity: string; width: number; offset: string };
  highlight: { color: string; opacity: string; width: number; offset: string };
};
export function embroideryLayerSpec(stitches: EmbroideryStitches): EmbroideryLayerSpec;
export const EMBROIDERY_SILHOUETTE = {
  castColor: EMBROIDERY_CAST_SHADOW, castOpacity: "0.30",
  fillCastOffset: "0.12 0.55", cordCastOffset: "0.10 0.55", labelCastOffset: "0.12 0.55",
  iconUnderlayScale: 0.62, labelUnderlayScale: 0.6, cordStrokeWidth: 3.8
} as const;
```

Watch out: exact values must match today. `embroideryLayerSpec` returns shadow `{ color: THREAD_SHADOW, opacity: "0.38", width: width * 0.85, offset: "0.16 0.22" }`, highlight `{ color: THREAD_HIGHLIGHT, opacity: "0.65", width: width * 0.34, offset: "-0.14 -0.19" }`, and `allStitches` = tone `d` strings joined in order. Keep `THREAD` equal to `#e9dcc0`; tests that imported literal constants now import the exported values.

Also changes: delete `src/lib/embroidery.ts` after all importers move (`EmbroideryDefs.astro`, `ContactIcon.astro`, `StitchedLabel.astro`). Update `src/components/EmbroideryDefs.astro` to import `embroideryIds` from `../lib/craft/embroidery/palette` (or the folder index added in Phase 2).

### 3. `src/components/Embroidery.astro` and wrappers — render the layer stack once

Why: `ContactIcon.astro:26-53` and `StitchedLabel.astro:20-33` duplicate the whole embroidery renderer; one component owns the layer order, classes and transforms.

Sketch:
```
---
interface Props {
  viewBox: string;                    // e.g. "0 0 24 24" or "0 0 42 9.2"
  silhouette: EmbroiderySilhouette;   // fill | cord | text, defined in craft types
  stitches: EmbroideryStitches;
  prefix: string;
  class?: string;
  dataAttributes?: Record<string, string>;
}
---
<svg class:list={[className]} {...dataAttributes} viewBox={viewBox} aria-hidden="true" focusable="false">
  <defs><EmbroideryDefs prefix={prefix} /></defs>
  {silhouette.kind === "fill" && /* cast shadow path + underlay path */}
  {silhouette.kind === "cord" && /* cord paths + optional dot cast shadow/underlay */}
  {silhouette.kind === "text" && /* shadow text + underlay text */}
  <g class="embroidery-stitches" fill="none" stroke-linecap="round" stroke-linejoin="round">
    <path class="embroidery-shadow" ... />
    {stitches.tones.map((tone) => <path class="embroidery-thread" ... />)}
    <path class="embroidery-highlight" ... />
  </g>
</svg>
```

Phase 1 silhouette shape (Phase 2 replaces this with the final `EmbroideryArtwork` descriptor):
```
type EmbroiderySilhouette =
  | { kind: "fill"; d: string }
  | { kind: "cord"; paths: readonly string[]; dotPath?: string }
  | { kind: "text"; text: string; x: number; y: number; fontSize: number; fontFamily?: string };
```

- `ContactIcon.astro` keeps its `Props { name: ContactIconName; class?: string }`, resolves `icon = CONTACT_ICONS[name]`, `data = ICON_STITCHES[name]`, builds the silhouette from `icon.kind`, renders `<Embroidery viewBox="0 0 24 24" ... prefix={`icon-${slug}`} dataAttributes={{ "data-contact-icon": name }} />`.
- `StitchedLabel.astro` keeps `Props { text: string; class?: string }`, resolves `LABEL_STITCHES[text]`, uses its existing layout values (`x = 21`, `y = 7.05`, `fontSize = 7.4`) to build the text silhouette, renders `<Embroidery viewBox="0 0 42 9.2" ... prefix={`label-${text.toLowerCase()}`} dataAttributes={{ "data-contact-label": text }} />`.
- Keep `EmbroideryDefs.astro` as a shared filter component used by `Embroidery.astro`.

Watch out: preserve every observable detail asserted in `tests/home/home.e2e.ts:408-597` and `tests/home/home.test.ts:245-402`: outer classes `.contact-icon` / `.home-contact-label`, data attributes on the SVG, `viewBox` strings, thread classes `.embroidery-thread`, `.embroidery-shadow`, `.embroidery-highlight`, cast-shadow fill/opacity/translates, underlay strokes, tone ordering, `stroke-width`, `stroke-opacity`, `aria-hidden="true"`, `focusable="false"`. Keep the label `<text>` elements as real text nodes with the same fill/stroke attributes; font family/weight stay inherited from `.home-contact-label text` in `home.css`.

Also changes: wrappers stop importing `THREAD*` constants, `EmbroideryDefs` and generated tone types directly except through `Embroidery`.

### 4. `scripts/generate-embroidery.mjs` and `scripts/generate-leather-textures.mjs` — use shared RNG and palette

Why: `createRng` is byte-for-byte duplicated in both scripts, and the generator's `TONES` duplicates the runtime palette. Importing typed TS from Node proves the library foundation end to end.

Sketch:
```
// scripts/generate-embroidery.mjs
import { createRng } from "../src/lib/rng.ts"; // remove local createRng
import { THREAD_SHEEN_TONES as TONES } from "../src/lib/craft/embroidery/palette.ts";

// scripts/generate-leather-textures.mjs
import { createRng } from "../src/lib/rng.ts"; // remove local createRng
```

Watch out: use the exact relative path from `scripts/` (`../src/lib/rng.ts`). `THREAD_SHEEN_TONES` is `readonly`; keep indexing/`.length` usage valid (or alias `const TONES = THREAD_SHEEN_TONES`). Do not change stitch/pixel algorithms yet. Run `pnpm generate:embroidery` and `pnpm generate:leather` after the edit: generated stitch data and WebP files must have no content diff.

Also changes: none beyond the two scripts (Phase 2 further slims the embroidery generator).

### 5. Requirements and tests — follow the moved files

Why: `tests/requirements/registry.test.ts` requires every `Code:` path in the requirement docs to exist, and the tests named for `WEB-HOME-005` are the guard for this area.

Sketch:
```
docs/requirements/home-page.md  # WEB-HOME-005 statement + Code list: remove src/lib/embroidery.ts,
                                # add src/components/Embroidery.astro, src/lib/craft/embroidery/{palette,render,types}.ts
docs/requirements/index.md      # home-page row code-file list mirrors the same change
```

Watch out: update requirement docs in the same change that deletes `src/lib/embroidery.ts`; never leave a listed path missing, and write each Code path individually (no brace/glob shorthand) because `tests/requirements/registry.test.ts` checks each parsed token exists on disk. Do not add `WEB-FRAME-011` yet — it is introduced in Phase 6 when all three mediums and the menubar geometry exist.

Also changes: update `tests/home/home.test.ts` `WEB-HOME-005` assertions to read `src/components/Embroidery.astro`, craft palette/render and the wrappers' new imports; add `tests/rendering/craft-library.test.ts` for pure palette/render checks. Keep `tests/home/home.e2e.ts` untouched as the visual/behaviour guard.

## Decisions already made

- Shared TypeScript imported directly by Node runners via `.ts` type stripping — why: single source of truth without a new dependency or separate build step — rests on: `package.json` `engines.node >= 22.23.4`, local Node 24.15.0, `tsconfig` `noEmit: true` — reconsider if: the Node floor is lowered below native type-stripping support.
- One renderer component, wrappers stay — why: fixes the duplicated layer stack with minimal page/selector churn — rests on: e2e selectors target wrapper outer SVG classes/data attributes, not component filenames — reconsider if: the wrappers acquire unrelated behaviour beyond resolving data.
- Phase 1 `Embroidery.astro` accepts `viewBox` + `silhouette` props; Phase 2 switches it to `artwork: EmbroideryArtwork` — why: keeps each phase small and testable while avoiding creating the artwork model before its recipes/mask code moves — rests on: analysis phase order (artwork descriptors in Phase 2) — reconsider if: moving artwork/model into Phase 1 is cheaper during implementation.
- Palette as one exported array plus derived `THREAD = THREAD_SHEEN_TONES[3]` — why: makes the base thread colour provably part of the sheen palette — rests on: existing `TONES` index 3 is `#e9dcc0` — reconsider if: the palette order is meant to change independently of the base thread colour.
- Keep `src/components/EmbroideryDefs.astro` as a small shared filter component — why: filter IDs are shared by all embroidered SVGs and can be reused by future elements — rests on: `embroideryIds(prefix)` currently lives in `src/lib/embroidery.ts` — reconsider if: only `Embroidery.astro` ever needs the blur filter.

## Tests first

- `tests/home/home.test.ts::"WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links"` — updated to read `Embroidery.astro` + craft palette/render rather than two duplicate layer stacks or `src/lib/embroidery.ts`; fails after the assertion edit until the renderer and palette modules exist.
- `tests/rendering/craft-library.test.ts::"craft embroidery palette and layer spec keep the shared thread values and stroke ratios"` — imports `palette.ts`/`render.ts` and checks `THREAD`, underlay/shadow/highlight, offsets and width ratios; fails today because the craft modules do not exist.
- Existing `tests/home/home.e2e.ts::"WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links"` — unchanged, guards rendered SVG/computed styles and no-JS output through the refactor.

## Risks

- Node type stripping fails on a TS feature or missing `.ts` extension — keep craft modules to erasable syntax with explicit `.ts` imports; Phase 1 immediately runs both generator scripts to prove execution.
- Removing `src/lib/embroidery.ts` breaks an unsearched import — search confirmed only `EmbroideryDefs.astro`, `ContactIcon.astro`, `StitchedLabel.astro` and tests import it; update all in the same change.
- Layer transform/width rounding drifts when moved into `render.ts` — assert exact numeric values via unit tests and compare generated/rendered e2e behavior; keep `width * 0.85` / `width * 0.34` arithmetic and numeric-string attributes identical.
- Generator script import of `.ts` breaks on Node versions without default stripping — the project pins Node 22 (`.nvmrc`, `.node-version`) and `engines.node >= 22.23.4`; verify with `node --version` before running scripts.
- Existing source-scanning test asserts literal `THREAD = "#e9dcc0"` — replace with imported-value assertions; do not weaken the palette membership/value checks.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm test`, `pnpm typecheck`, `pnpm lint` and `pnpm build` pass.
- [x] `pnpm generate:embroidery` and `pnpm generate:leather` complete with no generated stitch/WebP content change.
- [x] Requirements (`docs/requirements/home-page.md`, `docs/requirements/index.md`) updated and checked.
- [x] Review is clean.
