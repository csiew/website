import { slicePolyline, type Point } from "./geometry.ts";
import type { EmbroideryRecipe, StitchStyleId } from "./types.ts";

export type StitchStyleContext = {
  recipe: EmbroideryRecipe;
  rng: () => number;
  addPolyline: (pts: readonly Point[]) => void;
};
export type StitchStyle = (
  streamline: readonly Point[],
  lengths: readonly number[],
  ctx: StitchStyleContext
) => void;

function satin(streamline: readonly Point[], lengths: readonly number[], ctx: StitchStyleContext): void {
  const total = lengths[lengths.length - 1];
  const trim = ctx.recipe.width * 0.5;
  if (total <= trim * 2 + 0.1) {
    const mid = streamline[Math.floor(streamline.length / 2)];
    const center = slicePolyline(
      streamline,
      lengths,
      Math.max(0, total / 2 - 0.06),
      Math.min(total, total / 2 + 0.06)
    );
    ctx.addPolyline(center.length > 1 ? center : [mid, mid]);
    return;
  }
  const trimmed = slicePolyline(streamline, lengths, trim, total - trim);
  ctx.addPolyline(trimmed);
}

function tatami(streamline: readonly Point[], lengths: readonly number[], ctx: StitchStyleContext): void {
  const recipe = ctx.recipe;
  if (recipe.style !== "tatami") return;
  const total = lengths[lengths.length - 1];
  const width = recipe.width;
  const centerLen = Math.max(0.3, recipe.stitchLength - width);
  const stride = recipe.stitchLength + recipe.stitchGap;
  let start = -ctx.rng() * stride;
  while (start < total) {
    const end = start + centerLen;
    const a = Math.max(0, start);
    const b = Math.min(total, end);
    if (b - a >= 0.28) {
      ctx.addPolyline(slicePolyline(streamline, lengths, a, b));
    }
    start += stride;
  }
}

export const STITCH_STYLES: Record<StitchStyleId, StitchStyle> = {
  satin,
  tatami
};
