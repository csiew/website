// Paper surface manifest, deterministic texture recipes and inline CSS
// custom properties for the generated paper-grain tiles.
export type PaperTheme = "light" | "dark";

export type PaperRecipe = {
  width: number;
  height: number;
  seed: number;
  base: readonly [number, number, number];
  cloudCell: number;
  cloudStrength: number;
  fibreCount: number;
  fibreLength: number;
  fibreStrength: number;
  fleckCount: number;
  fleckStrength: number;
  grainStrength: number;
};

export type PaperTextureSpec = {
  id: PaperTheme;
  fileName: string;
  url: string;
  quality: number;
  recipe: PaperRecipe;
};

export const PAPER_LIGHT: PaperTextureSpec = {
  id: "light",
  fileName: "paper-grain-light.webp",
  url: "/paper-grain-light.webp",
  quality: 70,
  recipe: {
    width: 512,
    height: 512,
    seed: 11,
    base: [244 / 255, 238 / 255, 226 / 255],
    cloudCell: 128,
    cloudStrength: 0.045,
    fibreCount: 260,
    fibreLength: 22,
    fibreStrength: 0.1,
    fleckCount: 180,
    fleckStrength: 0.13,
    grainStrength: 0.045
  }
};

export const PAPER_DARK: PaperTextureSpec = {
  id: "dark",
  fileName: "paper-grain-dark.webp",
  url: "/paper-grain-dark.webp",
  quality: 70,
  recipe: {
    width: 512,
    height: 512,
    seed: 29,
    base: [30 / 255, 26 / 255, 21 / 255],
    cloudCell: 128,
    cloudStrength: 0.2,
    fibreCount: 260,
    fibreLength: 22,
    fibreStrength: 0.38,
    fleckCount: 180,
    fleckStrength: 0.46,
    grainStrength: 0.14
  }
};

export const PAPER_TEXTURES: readonly PaperTextureSpec[] = [PAPER_LIGHT, PAPER_DARK];

export function paperSurfaceVars(): string {
  return [
    `--paper-grain-light:url("${PAPER_LIGHT.url}")`,
    `--paper-grain-dark:url("${PAPER_DARK.url}")`
  ].join(";");
}
