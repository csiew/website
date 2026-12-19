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
export type CordDot = { cx: number; cy: number; r: number };
export type EmbroiderySilhouette =
  | { kind: "fill"; d: string }
  | { kind: "cord"; paths: readonly string[]; dot?: CordDot }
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
export const EMBROIDERY_PAD = 2;
