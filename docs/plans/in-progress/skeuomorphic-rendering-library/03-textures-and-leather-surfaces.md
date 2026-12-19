# Phase 3 — Procedural textures, leather library and surface CSS

Status: complete
Depends on: Phase 1 (`tsconfig` `.ts` imports, shared `createRng`)
Requirements: WEB-HOME-005

## Why

Leather is currently split between a 342-line generator script that traps generic noise/Worley/crease/shading code, a 31-line CSS variable helper with hardcoded filenames/seeds, and two near-identical leather style blocks in `src/styles/home.css` (card and tile + their sheen `::before` layers). The tile seed range `2..7` appears in the generator, `Home.astro`, `home.css` assumptions and tests. A second leather element would copy all of it again.

This phase turns the procedural texture code into a pure library with a manifest, makes both generator and components read that manifest, and extracts a reusable `.leather-piece` surface CSS primitive while keeping computed styles and texture bytes identical.

## Requirements

- Change: WEB-HOME-005 — from "leather helper `src/lib/leather.ts` emits CSS vars with hardcoded filenames; script owns noise/recipe; card/tile leather CSS duplicated in `home.css`" to "`src/lib/craft/textures/` owns noise, manifest/recipes, pixel renderer and CSS vars; `scripts/generate-leather-textures.mjs` is a thin runner; `src/styles/surfaces.css` owns shared `.leather-piece` formulas with card/tile variants; `Home.astro` composes the classes". Update statement and Code list in `docs/requirements/home-page.md` and the `home-page` row in `docs/requirements/index.md`.
- Drop: none.
- New area, split or move: None.

## Before and after

Before: `scripts/generate-leather-textures.mjs` contains its own `createRng`, `hash2`, `valueNoise`, `fbm`, `worley`, `stampCrease`, `renderLeather`, lighting constants and a fixed `main()` for the card and tile seeds 2–7. `src/lib/leather.ts` computes CSS vars from seed math with hardcoded `/leather-card.webp` and `/leather-tile-${seed}.webp` URLs. `home.css` contains all card/tile texture, bevel, sheen and shadow declarations repeated between two selectors and their `::before` pseudo-elements.

After: `src/lib/craft/textures/noise.ts` and `leather-render.ts` contain the pure algorithms; `leather.ts` exports the typed manifest derived from `CONTACT_LINKS` plus `leatherSurfaceVars`/`leatherCardVars`/`leatherTileVars`; the script only encodes/writes WebP files with `sharp`; `Home.astro` uses `leatherSurfaceVars({ kind: "card" })` / `{ kind: "tile", index }`; `surfaces.css` provides the reusable `.leather-piece` skin; `home.css` keeps only layout/typography/positioning. Generated WebP files stay byte-identical and within existing budgets.

## Changes, in order

### 1. `src/lib/craft/textures/noise.ts` and `leather-render.ts` — move procedural algorithms into pure modules

Why: noise, Worley, crease stamping and lit shading are generic procedural texture building blocks; isolating them makes them testable and reusable by future textures (felt/paper/etc.) without the leather script.

Sketch:
```
// noise.ts
export function hash2(ix: number, iy: number, seed: number): number;
export function valueNoise(x: number, y: number, seed: number): number;
export function fbm(x: number, y: number, seed: number, octaves?: number): number;
export function worley(x: number, y: number, cell: number, seed: number, out: { f1: number; f2: number; id: number }): void;
export function smoothstep(edge0: number, edge1: number, value: number): number;
export function clamp01(value: number): number;

// leather-render.ts
export function renderLeatherTexture(spec: LeatherTextureSpec): Uint8Array;
```

Watch out: move formulas verbatim from `scripts/generate-leather-textures.mjs`: light vector `normalize3(-0.52, -0.72, 0.64)`, `HALF = normalize3(LIGHT.x, LIGHT.y, LIGHT.z + 1)`, `stampCrease` loops/exponential profile, large vs small texture constants (`width > 700`), all `fbm` octave parameters, normal/spec/occlusion formulas, channel output math. `renderLeatherTexture` returns an RGB byte array of length `width * height * 3` (no `sharp`, no filesystem), using `createRng(recipe.seed * 7919 + 17)` from `../../rng.ts`. Preserve operation order and rounding so the regenerated WebP bytes match.

Also changes: none.

### 2. `src/lib/craft/textures/leather.ts` and `index.ts` — manifest, recipes and CSS vars

Why: the filename convention, tile count/seed mapping and leather recipes belong in one typed manifest consumed by both generator and `Home.astro`; no hidden `index + 2` agreement across files.

Sketch:
```
export type LeatherRecipe = {
  width: number; height: number; seed: number;
  base: readonly [number, number, number];
  grainCell: number; poreCell: number;
  creaseCount: number; scratchCount: number;
  toneShift?: number; creaseScale?: number;
};
export type LeatherTextureSpec = {
  id: string;          // "card" | `tile-${seed}`
  fileName: string;    // "leather-card.webp" | `leather-tile-${seed}.webp`
  url: string;         // "/leather-card.webp" | ...
  quality: number;     // 72
  recipe: LeatherRecipe;
};
export type LeatherSurface = { kind: "card" } | { kind: "tile"; index: number };
export const LEATHER_CARD: LeatherTextureSpec;
export const LEATHER_TILES: readonly LeatherTextureSpec[]; // built from CONTACT_LINKS, index i -> seed i + 2
export const LEATHER_TEXTURES: readonly LeatherTextureSpec[]; // [LEATHER_CARD, ...LEATHER_TILES]
export function leatherSurfaceVars(surface: LeatherSurface): string;
export function leatherCardVars(): string;
export function leatherTileVars(index: number): string;
```

Watch out: recipes must preserve exact current values:
- Card: `width: 896, height: 896, seed: 1, base: [0xe9/255, 0xcd/255, 0xa0/255], grainCell: 9.2, poreCell: 3.85, creaseCount: 4, scratchCount: 4, creaseScale: 1.3`, `quality: 72`.
- Tile: `width: 448, height: 448`, seed `index + 2`, `base: [0xa2/255, 0x69/255, 0x3f/255], grainCell: 13.6, poreCell: 5.1, creaseCount: 1 + (seed % 2), scratchCount: 1, toneShift: ((seed * 37) % 9 - 4) * 0.006, creaseScale: 1`, `quality: 72`.
- Vars strings exactly preserve current format and math: card `--leather-texture:url("/leather-card.webp");--leather-pos:50% 46%`; tile computes the same `tileCorner(seed, index)` radii strings (`toFixed(3)rem` joined by spaces and `/`), tilt `((((seed * 37) % 11) - 5) / 5) * 0.32` toFixed(3)deg, `posX = 42 + ((seed * 19) % 17)`, `posY = 42 + ((seed * 23) % 17)`, and uses `LEATHER_TILES[index].url`.
- Throw a clear `RangeError` in `leatherSurfaceVars({ kind: "tile", index })` / `leatherTileVars` when `index` has no manifest entry. Import `CONTACT_LINKS` from `../../contact.ts` with explicit extension; index is the contact-link index used by `Home.astro`.

Also changes: delete `src/lib/leather.ts` once Home and tests switch.

### 3. `scripts/generate-leather-textures.mjs` — thin Node runner

Why: generator should contain only I/O/encoding, not algorithms or recipe values.

Sketch:
```
import { LEATHER_TEXTURES } from "../src/lib/craft/textures/leather.ts";
import { renderLeatherTexture } from "../src/lib/craft/textures/leather-render.ts";
async function writeTexture(file, pixels, width, height, quality) { /* sharp(...).webp(...).toFile */ }
for (const spec of LEATHER_TEXTURES) {
  const pixels = renderLeatherTexture(spec);
  const size = await writeTexture(path.join(publicDir, spec.fileName), pixels, spec.recipe.width, spec.recipe.height, spec.quality);
}
```

Watch out: remove `TILE_SEEDS`, `createRng` copy, noise helpers, `renderLeather`, hardcoded card/tile objects. `sharp` encode options stay `{ quality, effort: 5, smartSubsample: true }`; `writeTexture` converts the returned `Uint8Array` with `Buffer.from(pixels)` before passing raw pixels to `sharp`. Log lines can preserve existing file/size format. Verify generated files are byte-identical to the committed WebPs.

Also changes: `scripts/generate-leather-textures.mjs` no longer imports `../src/lib/rng.ts` directly (renderer does).

### 4. `src/styles/surfaces.css` and `src/components/Home.astro` — shared leather surface primitive

Why: card and tile share the same leather construction (cover texture, bevelled rim, inset bevel shadows, diagonal/radial sheen overlay, contact shadows). Tokenized variants remove copy-paste while keeping tuned values exact.

Sketch:
```
/* src/styles/surfaces.css */
.leather-piece {
  position: relative; isolation: isolate;
  background-color: var(--leather-base);
  background-image: var(--leather-texture, none);
  background-size: cover; background-position: var(--leather-pos, 50% 50%);
  background-repeat: no-repeat; border: 0;
  border-radius: var(--leather-radius, 0.55rem);
  box-shadow: var(--leather-shadow);
}
.leather-piece::before {
  content: ""; position: absolute; inset: 0; z-index: 2; border-radius: inherit;
  background-image: var(--leather-sheen, none);
  box-shadow: var(--leather-sheen-inset, none);
  pointer-events: none;
}
.leather-piece--card {
  --rim: #c89558; --leather-base: #e9cda0;
  --leather-radius: 0.58rem 0.48rem 0.54rem 0.62rem / 0.5rem 0.58rem 0.62rem 0.52rem;
  --leather-shadow: /* existing card box-shadow list, verbatim */;
  --leather-sheen: /* existing card radial + linear gradients, verbatim */;
  --leather-sheen-inset: /* existing card inset sheen shadows, verbatim */;
}
.leather-piece--tile {
  --patch: #a2693f; --rim: #70492a; --leather-base: var(--patch);
  --leather-radius: var(--tile-radius, 0.55rem);
  --leather-shadow: /* existing tile box-shadow list, verbatim */;
  --leather-sheen: /* existing tile radial + linear gradients, verbatim */;
  --leather-sheen-inset: /* existing tile inset sheen shadows, verbatim */;
}
```
```
---
// Home.astro
import { leatherSurfaceVars } from "../lib/craft/textures";
const cardLeather = leatherSurfaceVars({ kind: "card" });
---
<section id="contact" class="home-contact-card leather-piece leather-piece--card" style={cardLeather}>
  ...
  {CONTACT_LINKS.map((link, index) => (
    <li>
      <a ... class="leather-piece leather-piece--tile" style={leatherSurfaceVars({ kind: "tile", index })}>
```

Watch out: keep `position: relative; isolation: isolate` from old card/tile rules in `.leather-piece`; keep `transform: rotate(-1.5deg)` on card and `transform: rotate(var(--tile-tilt, 0deg))` + hover translate/filter on tile in `home.css` (shared class must not set transform). Keep `--rim` card `#c89558` available for card color-mix shadow expressions inside `--leather-shadow`; tile `--rim: #70492a` must be on the anchor so e2e `getComputedStyle(link).getPropertyValue("--rim")` and `--patch` still return values. Remove hardcoded `--leather-texture: url("/leather-card.webp")` from `.home-contact-card`; inline style supplies it. Do not leave duplicate `background-image`/`box-shadow`/`::before` declarations in `home.css`. Keep `background-size: cover` in shared class so e2e computed `backgroundSize` remains `cover`. Exact sheen z-index/order: `::before` stays above background and below card children (`z-index: 2`), card children `.home-contact-card-title`/links z-index 3, stitch overlay z-index 4.

Also changes:
- `src/styles/home.css` removes leather declarations moved to `surfaces.css` and `.home-contact-links li` duplicate `--patch`/`--rim`; keeps layout, typography, hover/focus, transforms, sizing, stitch positioning override.
- `src/layouts/BaseLayout.astro` imports `../styles/surfaces.css` before `../styles/home.css` (order matters for layout overrides).
- `src/components/Home.astro` import changes from `../lib/leather` to `../lib/craft/textures`.

### 5. Requirements and tests — manifest, pure renderer, shared CSS

Why: tests and requirement docs must describe the manifest/library rather than nonexistent script internals and `src/lib/leather.ts`.

Sketch:
```
tests/home/home.test.ts (WEB-HOME-005):
  import { LEATHER_CARD, LEATHER_TILES, LEATHER_TEXTURES, leatherSurfaceVars } from "../../src/lib/craft/textures";
  assert manifest filenames reflect /leather-card.webp and /leather-tile-2..7.webp;
  assert surfaces.css has .leather-piece--card / --tile and home.css has no duplicated leather recipe;
  assert generator imports craft/textures and has no local noise/recipe/RNG code;
  keep texture byte budgets and palette assertions.
tests/rendering/craft-library.test.ts:
  "craft leather manifest follows contact links and emits stable texture urls"
  "craft leather renderer is deterministic and validates tile indices"
  "craft leather surface vars match card and tile seed geometry"
```

Watch out: existing assertions read `src/lib/leather.ts` and regex `home.css` for `.home-contact-card { background-image... }`, `.home-contact-card::before ... radial-gradient`, `.home-contact-links a { background-image... }`, `--patch`/`--rim` literals in home.css. Move those expectations to `src/lib/craft/textures/leather.ts` and `src/styles/surfaces.css`; keep the "no brand colours", no `--grain`/`--mottle`/`--creases`/`--sheen`, budget and e2e computed style checks. Update `docs/requirements/home-page.md` `WEB-HOME-005` statement/code list and `docs/requirements/index.md` home-page row to remove `src/lib/leather.ts` and add `src/lib/craft/textures/noise.ts`, `src/lib/craft/textures/leather.ts`, `src/lib/craft/textures/leather-render.ts`, `src/lib/craft/textures/index.ts`, `src/styles/surfaces.css` as individual paths.

Also changes: `tests/home/home.e2e.ts` stays unchanged (computed background/color/texture/radius/tilt assertions should still pass).

## Decisions already made

- Leather manifest derived from `CONTACT_LINKS.length` (tiles index `i` → seed `i + 2`) — why: removes the duplicated seed range in generator, Home, tests, and avoids stale tiles when links change without regeneration being noticed — rests on: current `Home.astro` uses `index + 2` and `CONTACT_LINKS` has six entries — reconsider if: leather tiles should exist independently of contact links (then move seeds to explicit manifest).
- Keep `leatherCardVars` / `leatherTileVars` / `leatherSurfaceVars` explicit functions rather than a generic `leatherVars(seed, options)` — why: type-safe surface descriptor prevents calling card mode with an arbitrary seed or tile mode with missing index — rests on: existing callers only need card and tile — reconsider if: many surface kinds share one helper signature.
- Shared `.leather-piece` CSS uses custom-property token sets per variant rather than duplicating selectors — why: one structural rule set, tuned recipes remain data-ish variables; preserves exact computed styles — rests on: computed e2e assertions on custom props `--patch`, `--rim`, `--tile-radius`, `--tile-tilt` and pseudo-element gradients — reconsider if: CSS variable indirection makes values hard to inspect; then keep variant rules explicit but grouped.
- `renderLeatherTexture` returns `Uint8Array` and never touches `sharp`/fs — why: pure pixel function is testable/deterministic and reusable; script owns encoding — rests on: script currently returns `Buffer` from `renderLeather` only to pass to `sharp` — reconsider if: a future generator needs streaming/I/O inside the renderer.

## Tests first

- `tests/home/home.test.ts::"WEB-HOME-005: renders the hybrid leather contact card with digitally embroidered external links"` — updated to read new manifest/library/surfaces.css and assert generator has no duplicated RNG/noise/recipes; fails today because new modules/classes don't exist.
- `tests/rendering/craft-library.test.ts::"craft leather manifest follows contact links and emits stable texture urls"` — asserts `LEATHER_TILES.length === CONTACT_LINKS.length`, seeds 2..7, file names/urls, uniqueness, budgets metadata.
- `tests/rendering/craft-library.test.ts::"craft leather renderer is deterministic and validates tile indices"` — calls `renderLeatherTexture` on a small card/tile spec twice and compares bytes; invalid tile index throws `RangeError`.
- `tests/rendering/craft-library.test.ts::"craft leather surface vars match card and tile seed geometry"` — asserts exact card/tile CSS variable strings/radii/tilts for known seeds.
- Existing `tests/home/home.e2e.ts::"WEB-HOME-005: ..."` — unchanged; guards computed `--leather-texture`, `backgroundColor`, `backgroundImage`, `backgroundSize`, `--tile-radius`, `--tile-tilt`, `transform` and no-JS assertions.

## Risks

- Generated WebP bytes change from moving math — move functions verbatim and compare regenerated files byte-for-byte before/after; if a byte differs, inspect operation order/anisotropic formulas before accepting.
- CSS specificity/order changes break e2e computed styles — import `surfaces.css` before `home.css`; keep layout rules in `home.css` and skin tokens in shared classes; do not move `transform`/hover/dimensions into `.leather-piece`; verify all `home.e2e.ts` computed checks.
- Pseudo-element stacking changes sheen/z-index — keep `position: relative; isolation: isolate`, `::before` z-index 2, content z-index 3 and stitch z-index 4 unchanged.
- `--rim`/`--patch` no longer visible on computed style if moved off element — `.leather-piece--tile` must declare them on the anchor itself; check `home.e2e.ts` custom property assertions.
- Adding/removing contact links without regenerating textures leaves missing files — manifest-derived count helps future edits; tests check every manifest entry has an existing file and generator exit checks regenerate all; `RangeError` catches bad index at build/browser? `Home.astro` build-time call will fail fast.
- `src/lib/leather.ts` deleted while some import remains — search confirms only `Home.astro` and `tests/home/home.test.ts` reference it; update both and `docs/requirements` code lists in same commit/change.

## Exit checks

- [x] The tests above pass.
- [x] `pnpm test`, `pnpm typecheck`, `pnpm lint` and `pnpm build` pass.
- [x] `pnpm generate:leather` produces byte-identical WebP files within the existing budgets; `tests/home/home.e2e.ts` passes unchanged.
- [x] Requirements (`docs/requirements/home-page.md`, `docs/requirements/index.md`) updated and checked.
- [x] Review is clean.
