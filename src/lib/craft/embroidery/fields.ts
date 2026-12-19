import {
  EMBROIDERY_PAD,
  type DirectionFieldId,
  type EmbroideryMask,
  type EmbroideryView
} from "./types.ts";

export type DirectionFieldContext = {
  view: EmbroideryView;
  mask: EmbroideryMask;
  gradient: { fieldX: Float32Array; fieldY: Float32Array };
};
export type DirectionField = (
  x: number,
  y: number,
  ctx: DirectionFieldContext
) => [number, number] | null;

function normal(x: number, y: number, ctx: DirectionFieldContext): [number, number] | null {
  const { view, mask, gradient } = ctx;
  const px = Math.round(x * view.scale + EMBROIDERY_PAD - 0.5);
  const py = Math.round(y * view.scale + EMBROIDERY_PAD - 0.5);
  if (px < 1 || py < 1 || px >= mask.width - 1 || py >= mask.height - 1) return null;
  let bestX = 0;
  let bestY = 0;
  let bestMag = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const idx = (py + oy) * mask.width + (px + ox);
      const fx = gradient.fieldX[idx];
      const fy = gradient.fieldY[idx];
      const mag = fx * fx + fy * fy;
      if (mag > bestMag) {
        bestMag = mag;
        bestX = fx;
        bestY = fy;
      }
    }
  }
  if (bestMag < 0.01) return null;
  const len = Math.sqrt(bestMag);
  return [bestX / len, bestY / len];
}

function wave(x: number, y: number, ctx: DirectionFieldContext): [number, number] {
  const cx = ctx.view.width / 2;
  const cy = ctx.view.height / 2;
  const angle = -0.14 + 0.1 * Math.sin((x - cx) * 0.18) + 0.07 * Math.cos((y - cy) * 0.2);
  return [Math.cos(angle), Math.sin(angle)];
}

function concentric(x: number, y: number, ctx: DirectionFieldContext): [number, number] {
  const cx = ctx.view.width / 2;
  const cy = ctx.view.height / 2;
  const dx = -(y - cy);
  const dy = x - cx;
  const len = Math.hypot(dx, dy);
  if (len < 0.4) return [1, 0];
  return [dx / len, dy / len];
}

function radial(x: number, y: number, ctx: DirectionFieldContext): [number, number] {
  const cx = ctx.view.width / 2;
  const cy = ctx.view.height / 2;
  const dx = x - cx;
  const dy = y - cy;
  const len = Math.hypot(dx, dy);
  if (len < 0.4) return [1, 0];
  return [dx / len, dy / len];
}

export const DIRECTION_FIELDS: Record<DirectionFieldId, DirectionField> = {
  normal,
  wave,
  concentric,
  radial
};
