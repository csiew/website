// Leather surface manifest, deterministic texture recipes and inline CSS
// custom properties for each rendered leather piece.
import { CONTACT_LINKS } from "../../contact.ts";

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
  id: string;
  fileName: string;
  url: string;
  quality: number;
  recipe: LeatherRecipe;
};

export type LeatherSurface = { kind: "card" } | { kind: "tile"; index: number };

export const LEATHER_CARD: LeatherTextureSpec = {
  id: "card",
  fileName: "leather-card.webp",
  url: "/leather-card.webp",
  quality: 72,
  recipe: {
    width: 896,
    height: 896,
    seed: 1,
    base: [0xe9 / 255, 0xcd / 255, 0xa0 / 255],
    grainCell: 9.2,
    poreCell: 3.85,
    creaseCount: 4,
    scratchCount: 4,
    creaseScale: 1.3
  }
};

export const LEATHER_TILES: readonly LeatherTextureSpec[] = CONTACT_LINKS.map((_link, index) => {
  const seed = index + 2;
  return {
    id: `tile-${seed}`,
    fileName: `leather-tile-${seed}.webp`,
    url: `/leather-tile-${seed}.webp`,
    quality: 72,
    recipe: {
      width: 448,
      height: 448,
      seed,
      base: [0xa2 / 255, 0x69 / 255, 0x3f / 255],
      grainCell: 13.6,
      poreCell: 5.1,
      creaseCount: 1 + (seed % 2),
      scratchCount: 1,
      toneShift: ((seed * 37) % 9 - 4) * 0.006,
      creaseScale: 1
    }
  };
});

export const LEATHER_TEXTURES: readonly LeatherTextureSpec[] = [LEATHER_CARD, ...LEATHER_TILES];

const rem = (value: number): string => `${value.toFixed(3)}rem`;

function tileCorner(seed: number, index: number): number {
  const unit = (((seed * (17 + index * 13) + index * 29) % 9) - 4) / 4;
  return 0.5 + unit * 0.06;
}

export function leatherCardVars(): string {
  return [
    `--leather-texture:url("${LEATHER_CARD.url}")`,
    "--leather-pos:50% 46%"
  ].join(";");
}

export function leatherTileVars(index: number): string {
  if (!Number.isInteger(index) || index < 0 || index >= LEATHER_TILES.length) {
    throw new RangeError(`Leather tile index ${index} is out of range`);
  }
  const spec = LEATHER_TILES[index];
  const seed = spec.recipe.seed;
  const horizontal = [1, 2, 3, 4].map((slot) => rem(tileCorner(seed, slot))).join(" ");
  const vertical = [5, 6, 7, 8].map((slot) => rem(tileCorner(seed, slot))).join(" ");
  const tilt = ((((seed * 37) % 11) - 5) / 5) * 0.32;
  const posX = 42 + ((seed * 19) % 17);
  const posY = 42 + ((seed * 23) % 17);

  return [
    `--leather-texture:url("${spec.url}")`,
    `--leather-pos:${posX}% ${posY}%`,
    `--tile-tilt:${tilt.toFixed(3)}deg`,
    `--tile-radius:${horizontal} / ${vertical}`
  ].join(";");
}

export function leatherSurfaceVars(surface: LeatherSurface): string {
  if (surface.kind === "card") return leatherCardVars();
  if (surface.kind === "tile") return leatherTileVars(surface.index);
  throw new RangeError(`Unknown leather surface kind: ${String((surface as { kind?: unknown }).kind)}`);
}
