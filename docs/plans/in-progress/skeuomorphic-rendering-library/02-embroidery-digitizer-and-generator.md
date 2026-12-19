# Phase 2 — Embroidery digitizer, artwork and thin generator

Status: complete
Depends on: Phase 1 (`tsconfig` `.ts` imports, palette/render/types, `Embroidery.astro`)
Requirements: WEB-HOME-005

## Why

`scripts/generate-embroidery.mjs` is 688 lines and mixes source-text scraping, mask SVG rendering, Euclidean distance transforms, direction fields, stitch-style branching, tone shading, preview rendering and file emission. The same icon/label geometry is interpreted again in the wrapper components, and the Instagram dot arc is parsed with regexes. Adding any new embroidered artwork currently means editing the generator, precached source parsing and a component.

This phase moves everything reusable into `src/lib/craft/embroidery/`, makes artwork and recipes typed data, normalizes the cord icon dot to a real circle, and leaves the generator as a thin Node runner. Generated stitch data must stay identical for every icon and label.

## Requirements

- Change: WEB-HOME-005 — from "generator scrapes `contact-icons.ts`/`contact.ts` with regexes and owns label geometry/palette/field logic; components interpret icon kinds" to "`src/lib/craft/embroidery/artwork.ts` and `recipes.ts` are the typed source; `digitize.ts`/`mask.ts` are pure library modules; `scripts/generate-embroidery.mjs` is a thin runner; `Embroidery.astro` renders `EmbroideryArtwork` descriptors". Update statement and Code list in `docs/requirements/home-page.md` and the `home-page` file list in `docs/requirements/index.md`.
- Drop: none.
- New area, split or move: None. `tests/rendering/craft-library.test.ts` gains supporting unit tests now; the `WEB-FRAME-011` requirement/test itself is added in Phase 6 when all mediums exist (registry tests require every listed implemented requirement to have a matching test title).

## Before and after

Before: `scripts/generate-embroidery.mjs` reads `src/lib/contact-icons.ts` and `src/lib/contact.ts` as text, builds masks from regex matches, parses the Instagram dot path, hardcodes label text layout at `x=21`, `y=7.05`, `font-size=7.4` in both generator and `StitchedLabel.astro`, and branches on `style`/`field` strings inline. Cord geometry is understood in `ContactIcon.astro`, the generator mask and the preview separately.

After: `src/lib/craft/embroidery/` owns palette, types, recipes, artwork descriptors, direction-field registry, stitch-style registry, geometry helpers, tracing/digitizer, mask SVG builder and layer spec. `Embroidery.astro` takes one `EmbroideryArtwork` + `EmbroideryStitches`. `ContactIcon.astro`/`StitchedLabel.astro` resolve descriptors from the library. `contact-icons.ts` stores the Instagram dot as `{ cx: 17.4, cy: 8.1, r: 1.5 }`. The generator only reads the font, rasterizes masks with `sharp`, calls the digitizer, optionally renders the preview, and writes `src/lib/embroidery-stitches.ts`. All stitch widths, tone groups and `d` strings are unchanged.

## Changes, in order

### 1. `src/lib/craft/embroidery/types.ts` — complete the shared types

Why: the digitizer, mask builder, generator and renderer need one typed contract for artwork, recipes and masks.

Sketch:
```
export type StitchStyleId = "satin" | "tatami";
export type DirectionFieldId = "normal" | "wave" | "concentric" | "radial";

type RecipeBase = { field: DirectionFieldId; spacing: number; width: number; seed: number };
export type SatinRecipe = RecipeBase & { style: "satin" };
export type TatamiRecipe = RecipeBase & { style: "tatami"; stitchLength: number; stitchGap: number };
export type EmbroideryRecipe = SatinRecipe | TatamiRecipe;

export type EmbroideryView = { width: number; height: number; scale: number };
export type CordDot = { cx: number; cy: number; r: number };
export type EmbroiderySilhouette =
  | { kind: "fill"; d: string }
  | { kind: "cord"; paths: readonly string[]; dot?: CordDot }
  | { kind: "text"; text: string; x: number; y: number; fontSize: number;
      fontFamily: string; fontWeight: number; letterSpacing: number };
export type EmbroideryArtwork = { id: string; view: EmbroideryView; silhouette: EmbroiderySilhouette; recipe: EmbroideryRecipe };
export type EmbroideryMask = { width: number; height: number; inside: Uint8Array; scale: number };
export const EMBROIDERY_PAD = 2;
```

Watch out: use discriminated unions so `TatamiRecipe` has required `stitchLength`/`stitchGap` and `SatinRecipe` does not; no `enum` (Node type stripping). Keep existing exported `EmbroideryTone`/`EmbroideryStitches`.

Also changes: generated `src/lib/embroidery-stitches.ts` will import/re-export these types instead of declaring duplicate aliases.

### 2. `src/lib/craft/embroidery/recipes.ts` and `artwork.ts` — data single sources

Why: recipes and artwork are data; components and generator must consume the same descriptors, never scrape source.

Sketch:
```
// recipes.ts
export const ICON_EMBROIDERY_RECIPES: Record<ContactIconName, EmbroideryRecipe> = {
  LinkedIn: { style: "tatami", field: "wave", spacing: 0.76, width: 0.86, stitchLength: 1.95, stitchGap: 0.2, seed: 11 },
  GitHub:   { style: "tatami", field: "concentric", spacing: 0.78, width: 0.86, stitchLength: 1.9, stitchGap: 0.2, seed: 23 },
  Mastodon: { style: "satin", field: "normal", spacing: 0.68, width: 0.8, seed: 37 },
  Bluesky:  { style: "tatami", field: "radial", spacing: 0.76, width: 0.86, stitchLength: 1.95, stitchGap: 0.2, seed: 41 },
  Threads:  { style: "satin", field: "normal", spacing: 0.68, width: 0.8, seed: 53 },
  Instagram:{ style: "satin", field: "normal", spacing: 0.66, width: 0.78, seed: 67 }
};
export const LABEL_EMBROIDERY_RECIPE = { style: "satin", field: "normal", spacing: 0.46, width: 0.55 } as const;
export function labelRecipe(text: string): SatinRecipe; // seed: 100 + text.length * 17 + text.charCodeAt(0)

// artwork.ts
export const LABEL_LAYOUT = {
  view: { width: 42, height: 9.2, scale: 10 },
  x: 21, y: 7.05, fontSize: 7.4, fontFamily: "Miranda Sans",
  maskFontWeight: 800, maskLetterSpacing: -0.148
} as const;
export const MIRANDA_SANS_FONT_PATH = "public/fonts/miranda-sans-var.woff2";
export const CONTACT_ICON_ARTWORKS: Record<ContactIconName, EmbroideryArtwork>; // view 24x24 scale 8
export const CONTACT_LABEL_ARTWORKS: Record<string, EmbroideryArtwork>;         // CONTACT_LINKS titles
export function contactIconArtwork(name: ContactIconName): EmbroideryArtwork;
export function contactLabelArtwork(text: string): EmbroideryArtwork;
```

Watch out: `artwork.ts` imports `CONTACT_ICONS` from `../../contact-icons.ts` and `CONTACT_LINKS` from `../../contact.ts` with explicit `.ts` extensions (Node loads this graph from the generator). Keep object order (`LinkedIn`, `GitHub`, `Mastodon`, `Bluesky`, `Threads`, `Instagram`) and label order from `CONTACT_LINKS`; generated object key order must stay identical. Keep icon view scale 8, label view scale 10, label coordinates/weight/letter spacing exact (`-0.148` equals CSS `-0.02em` at `7.4px`). Icon artwork silhouette maps fill icon `d` directly and cord icon `cord` paths.

Also changes: `src/lib/contact-icons.ts` changes `CordContactIcon.dot` from `string` to `{ cx: number; cy: number; r: number }` and Instagram value to `{ cx: 17.4, cy: 8.1, r: 1.5 }`; update its header comment. Keep `kind: "cord", cord: [...]` ordering so existing test regex still finds exactly one cord icon.

### 3. `src/lib/craft/embroidery/geometry.ts`, `fields.ts`, `styles.ts` — pure geometry and registries

Why: separate path geometry from tracing/emission; direction fields and stitch styles become open extension points instead of inline `if` chains.

Sketch:
```
// geometry.ts
export type Point = [number, number];
export function polylineLengths(pts: readonly Point[]): number[];
export function slicePolyline(pts: readonly Point[], lengths: readonly number[], start: number, end: number): Point[];
export function simplify(pts: readonly Point[], minDistance = 0.42): Point[];
export function polylineAngle(pts: readonly Point[]): number;

// fields.ts
export type DirectionFieldContext = { view: EmbroideryView; mask: EmbroideryMask; gradient: { fieldX: Float32Array; fieldY: Float32Array } };
export type DirectionField = (x: number, y: number, ctx: DirectionFieldContext) => [number, number] | null;
export const DIRECTION_FIELDS: Record<DirectionFieldId, DirectionField> = { normal, wave, concentric, radial };

// styles.ts
export type StitchStyleContext = { recipe: EmbroideryRecipe; rng: () => number; addPolyline: (pts: readonly Point[]) => void };
export type StitchStyle = (streamline: readonly Point[], lengths: readonly number[], ctx: StitchStyleContext) => void;
export const STITCH_STYLES: Record<StitchStyleId, StitchStyle> = { satin, tatami };
```

Watch out: move formulas unchanged. `wave`, `concentric` and `radial` replace the literal centre `12` with `ctx.view.width / 2` and `ctx.view.height / 2` (still exactly 12 for 24×24 icons; labels use `normal`). `normal` keeps the current gradient sampling with `Math.round(x * view.scale + EMBROIDERY_PAD - 0.5)`, neighbourhood scan, `bestMag < 0.01` null return. `satin` keeps `trim = recipe.width * 0.5`, the short-stream centre slice `Math.max(0, total / 2 - 0.06)` to `Math.min(total, total / 2 + 0.06)` and `center.length > 1 ? center : [mid, mid]`; `tatami` keeps `centerLen = Math.max(0.3, recipe.stitchLength - width)`, `stride = stitchLength + stitchGap`, `start = -rng() * stride`, and the `b - a >= 0.28` guard. Geometry split out of `digitize.ts` avoids a runtime import cycle between `digitize.ts` and `styles.ts` (a deliberate refinement of the module list in `analysis.md`).

Also changes: none.

### 4. `src/lib/craft/embroidery/digitize.ts`, `mask.ts`, `index.ts` — digitizer and mask builder move into the library

Why: the 688-line script currently carries algorithms and markup builders that are testable without filesystem or `sharp`. The mask builder stays pure by accepting the font bytes as base64 from the caller.

Sketch:
```
// digitize.ts
export function computeField(mask: EmbroideryMask): { fieldX: Float32Array; fieldY: Float32Array };
export function digitizeEmbroidery(artwork: EmbroideryArtwork, mask: EmbroideryMask): EmbroideryStitches;
// moves edt1d, traceDirection, traceStreamline, markCoverage, toneInfo, emitStitches, traceAll;
// matches: recipe.seed * 7919 + 97, STEP 0.22, LIGHT_STRAND_ANGLE -Math.PI/4,
// traceAll jittered grid spacing * 1.15, guard 20000, simplification 0.42

// mask.ts
export function embroideryMaskSvg(
  artwork: EmbroideryArtwork,
  options?: { fontBase64?: string }
): { svg: string; width: number; height: number };

// index.ts
export * from "./types"; export * from "./palette"; export * from "./recipes";
export * from "./artwork"; export * from "./fields"; export * from "./styles";
export * from "./geometry"; export * from "./digitize"; export * from "./mask"; export * from "./render";
```

Watch out: `digitizeEmbroidery` must reproduce current floating-point order exactly: tone classification uses `THREAD_SHEEN_TONES` from palette (same as old `TONES`), `view.width`/`view.height`, jitter `(rng() - 0.5) * 0.5`, `brightness = clamp(0.23 + anisotropic * 0.5 + spatial * 0.22 + jitter)`, `index = Math.round(brightness * (tones.length - 1))`. `embroideryMaskSvg` pixel size is `Math.round(view.width * view.scale) + EMBROIDERY_PAD * 2`; fill mask has white rect + black path; cord mask has white rect + black cord `<g fill="none" stroke="black" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">…</g>` + white circle `r + 0.5` and black circle `r` at dot; label mask requires `fontBase64`, includes `@font-face` Miranda Sans woff2, white rect, and exact `<text x="21" y="7.05" text-anchor="middle" font-family="Miranda Sans" font-weight="800" font-size="7.4" letter-spacing="-0.148" fill="black">${text}</text>`. Keep `index.ts` browser-safe: no `sharp`, `fs` or `path` imports in any `src/lib/craft/**` file.

Also changes: delete now-unused local copies in the generator when step 6 runs.

### 5. `src/components/Embroidery.astro`, `ContactIcon.astro`, `StitchedLabel.astro` — final artwork API and circle dot

Why: renderers should consume the typed artwork descriptors rather than reinterpreting icon kinds or keeping label layout constants.

Sketch:
```
// Embroidery.astro props
interface Props {
  artwork: EmbroideryArtwork;
  stitches: EmbroideryStitches;
  prefix: string;
  class?: string;
  dataAttributes?: Record<string, string>;
}
// viewBox = `0 0 ${artwork.view.width} ${artwork.view.height}`
// silhouette switch renders fill / cord (paths + <circle> dot) / text from artwork.silhouette
// ContactIcon: artwork = contactIconArtwork(name), stitches = ICON_STITCHES[name]
// StitchedLabel: artwork = contactLabelArtwork(text), stitches = LABEL_STITCHES[text]
```

Watch out: cord dot shadow is `<circle cx={dot.cx} cy={dot.cy} r={dot.r} fill={EMBROIDERY_CAST_SHADOW} fill-opacity="0.30" transform="translate(0.10 0.55)" filter=...>` and underlay is `<circle ... fill={THREAD_UNDERLAY} stroke={THREAD_UNDERLAY} stroke-width={width * 0.62}/>` (the old path dot rendered with the same center/radius). Label text in renderer keeps existing `<text x={artwork.silhouette.x + 0.12} y={artwork.silhouette.y + 0.55} text-anchor="middle" font-size={...} fill={EMBROIDERY_CAST_SHADOW} fill-opacity="0.30" filter=...>` shadow and underlay `<text x y text-anchor="middle" font-size fill={THREAD_UNDERLAY} stroke={THREAD_UNDERLAY} stroke-width={width * 0.6} stroke-linejoin="round">` markup. Preserve wrapper class/data attribute names and generated `data-contact-icon` / `data-contact-label` placement.

Also changes: `Embroidery.astro` uses `embroideryLayerSpec` from `render.ts` for shadow/highlight paths and `joinEmbroideryStitches`/spec for `allStitches`; no local width/opacity/transform literals.

### 6. `scripts/generate-embroidery.mjs` — become a thin runner

Why: no source scraping, no duplicated geometry/palette/layer code, preview shares the library spec so it cannot drift.

Sketch:
```
import { CONTACT_ICON_ARTWORKS, CONTACT_LABEL_ARTWORKS, MIRANDA_SANS_FONT_PATH } from "../src/lib/craft/embroidery/artwork.ts";
import { embroideryMaskSvg } from "../src/lib/craft/embroidery/mask.ts";
import { digitizeEmbroidery } from "../src/lib/craft/embroidery/digitize.ts";
import { embroideryLayerSpec } from "../src/lib/craft/embroidery/render.ts";
// own only: readFileSync(font path).toString("base64"), sharp mask rasterization/loadMask,
// formatData/writeFileSync("src/lib/embroidery-stitches.ts"), optional EMBROIDERY_PREVIEW rendering
```

Watch out: generated file should start with existing comment header, import/re-export types from `./craft/embroidery/types`, and emit the same `ICON_STITCHES` / `LABEL_STITCHES` keys and every `width`, `color`, `d` value as today. The only acceptable generated-file diff is the header/type import/re-export lines; compare with `git diff --word-diff` or a path-data dump. Keep logging lines and optional `EMBROIDERY_PREVIEW` env behaviour. Do not move `sharp` or font file reads into `src/lib/craft`.

Also changes: file should drop from ~688 lines to roughly 150–190 lines; remove now-unused helper functions entirely.

### 7. Requirements and tests — library-shape assertions and new unit tests

Why: tests must guard the new contract (typed artwork, registries, deterministic digitizer) instead of old generator internals, and requirement code lists must stay valid.

Sketch:
```
tests/home/home.test.ts       # WEB-HOME-005: read Embroidery.astro + craft recipes/fields/styles;
                              # generator imports library and no longer reads contact source as text;
                              # keep palette membership, >80 stitches, tone count >= 2, anti-pattern checks
tests/rendering/craft-library.test.ts
  "craft embroidery recipes and artwork keep icon and label layout values"
  "craft embroidery direction field registry covers normal, wave, concentric and radial"
  "craft embroidery stitch style registry covers satin and tatami"
  "craft embroidery digitizes a synthetic mask deterministically"
```

Watch out: tests previously read `src/lib/embroidery.ts` and checked literal strings in the generator (`style: "satin"`, `field: "wave"`, `public/fonts/miranda-sans-var.woff2`, `const TONES = [`). Point them at `recipes.ts`/`fields.ts`/`styles.ts`/`artwork.ts` and imported values instead; keep `tests/home/home.e2e.ts` unchanged. Add generator source guard that it has no `ICON_SOURCE`/`CONTACT_SOURCE`/`matchAll` source scraping and no local `createRng`. In requirement Code lists write every new file path individually (no brace expansion).

Also changes: rewrite sections of `docs/requirements/home-page.md` `WEB-HOME-005` and `docs/requirements/index.md` home-page file list to include `types.ts`, `recipes.ts`, `artwork.ts`, `geometry.ts`, `fields.ts`, `styles.ts`, `digitize.ts`, `mask.ts`, `index.ts`.

## Decisions already made

- Direction fields and stitch styles are registry maps, not conditionals in the emitter — why: new fields/styles should be one entry with no emitter edit (open/closed) — rests on: current `fieldAt` if-chain and `recipe.style` satin/tatami branches — reconsider if: only these exact variants are ever needed and indirection hurts readability (unlikely given library goal).
- Geometry helpers live in `geometry.ts` — why: both `digitize.ts` and `styles.ts` need polyline length/slice/simplify; a separate module avoids a runtime cycle — rests on: current helper functions in `generate-embroidery.mjs` have no dependency on tracing state — reconsider if: all helpers end up used by only one module.
- Cord dot becomes structured `{ cx, cy, r }` and renders as `<circle>` — why: removes the arc-path parser duplicated in mask and preview code — rests on: `contact-icons.ts` Instagram dot is a circle `M17.4 6.6a1.5 1.5 0 1 0 0 3…` -> center 17.4, 8.1 radius 1.5 — reconsider if: a future cord icon needs a non-circular dot (then widen the type deliberately).
- Mask SVG builder stays in the pure library and receives `fontBase64`; `sharp` stays in the script — why: keeps Astro/SSR bundles free of Node-only dependencies and lets mask strings be unit tested — rests on: `sharp` already only imported by `.mjs` scripts — reconsider if: a build tool other than `sharp` replaces rasterization.
- Generated `embroidery-stitches.ts` imports/re-exports shared types from craft — why: removes duplicate type declarations; data stays generated — rests on: generated file is consumed by Astro/Vitest, never directly by Node generators — reconsider if: tests/generators need a standalone generated file with no imports.

## Tests first

- `tests/home/home.test.ts::"WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links"` — updated to assert wrappers resolve `contactIconArtwork`/`contactLabelArtwork`, `Embroidery.astro` consumes `EmbroideryArtwork`/`embroideryLayerSpec`, recipes/fields/styles registries exist, generator has no source scraping; fails today because those modules/APIs do not exist.
- `tests/rendering/craft-library.test.ts::"craft embroidery recipes and artwork keep icon and label layout values"` — asserts exact recipe values/seeds, `LABEL_LAYOUT`, label seeds, icon/label views, Instagram dot.
- `tests/rendering/craft-library.test.ts::"craft embroidery direction field registry covers normal, wave, concentric and radial"` — asserts keys and sample vectors/center generalization.
- `tests/rendering/craft-library.test.ts::"craft embroidery stitch style registry covers satin and tatami"` — invokes strategies on a synthetic streamline and checks emitted polyline slices/counts.
- `tests/rendering/craft-library.test.ts::"craft embroidery digitizes a synthetic mask deterministically"` — builds a small artwork/mask, checks same seed yields identical stitches, widths/tones valid.
- Existing `tests/home/home.e2e.ts::"WEB-HOME-005: ..."` unchanged — proves rendered stitch counts, computed colours/fonts, labels and no-JS output remain intact.

## Risks

- Any change in numeric operation order changes stitch paths — keep algorithm code moved verbatim, run `pnpm generate:embroidery`, and require zero diff in all tone `width`/`color`/`d` data; only header/type lines may differ.
- Node type stripping fails on the `artwork.ts` import graph (e.g. extensionless `../contact` import) — use explicit `.ts` specifiers in all craft modules that import `contact.ts`/`contact-icons.ts`; verify `node scripts/generate-embroidery.mjs` runs.
- View centre generalization changes existing outputs — verify `view.width / 2 === 12` and `view.height / 2 === 12` for icon views, or keep literal 12 if float behaviour differs; golden stitch diff catches it.
- Instagram dot change alters mask or e2e underlay path checks — masks/markup must use same center/radius; e2e checks underlay by scanning `path` elements but cord paths remain `<path>` elements, so dot circle does not remove the underlay signal; verify e2e.
- Label text dimensions/render differ if renderer attributes change — keep the exact `<text>` attributes and CSS-driven font family/weight; compare computed font/width/height in `home.e2e.ts`.
- Registration/test docs out of sync — update `home-page.md` and `index.md` in the same change as file additions/deletions; registry test fails on missing paths.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm test`, `pnpm typecheck`, `pnpm lint` and `pnpm build` pass.
- [x] `pnpm generate:embroidery` produces identical stitch widths/colors/path data to the pre-phase baseline; `tests/home/home.e2e.ts` passes unchanged.
- [x] Requirements (`docs/requirements/home-page.md`, `docs/requirements/index.md`) updated and checked.
- [x] Review is clean.
