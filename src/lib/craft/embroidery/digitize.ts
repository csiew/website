import { createRng } from "../../rng.ts";
import { THREAD_SHEEN_TONES } from "./palette.ts";
import { polylineAngle, polylineLengths, simplify, type Point } from "./geometry.ts";
import { DIRECTION_FIELDS } from "./fields.ts";
import { STITCH_STYLES } from "./styles.ts";
import {
  EMBROIDERY_PAD,
  type EmbroideryArtwork,
  type EmbroideryMask,
  type EmbroideryRecipe,
  type EmbroideryStitches,
  type EmbroideryView
} from "./types.ts";

const STEP = 0.22;
const LIGHT_STRAND_ANGLE = -Math.PI / 4;

type GradientField = { fieldX: Float32Array; fieldY: Float32Array };

type TraceContext = {
  mask: EmbroideryMask;
  recipe: EmbroideryRecipe;
  view: EmbroideryView;
  rng: () => number;
  insideAt: (x: number, y: number) => boolean;
  fieldAt: (x: number, y: number) => [number, number] | null;
};

type EmitContext = Pick<TraceContext, "recipe" | "view" | "rng">;

function edt1d(
  f: Float32Array,
  n: number,
  d: Float32Array,
  v: Int32Array,
  z: Float32Array
) {
  let k = 0;
  v[0] = 0;
  z[0] = -Infinity;
  z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) {
      k--;
      s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    }
    k++;
    v[k] = q;
    z[k] = s;
    z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    const p = v[k];
    d[q] = (q - p) * (q - p) + f[p];
  }
}

export function computeField(mask: EmbroideryMask): GradientField {
  const { width, height, inside } = mask;
  const INF = 1e9;
  const dist = new Float32Array(width * height);
  const rowF = new Float32Array(Math.max(width, height));
  const rowD = new Float32Array(Math.max(width, height));
  const rowV = new Int32Array(Math.max(width, height));
  const rowZ = new Float32Array(Math.max(width, height) + 1);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      rowF[x] = inside[y * width + x] ? INF : 0;
    }
    edt1d(rowF, width, rowD, rowV, rowZ);
    for (let x = 0; x < width; x++) {
      dist[y * width + x] = rowD[x];
    }
  }
  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      rowF[y] = dist[y * width + x];
    }
    edt1d(rowF, height, rowD, rowV, rowZ);
    for (let y = 0; y < height; y++) {
      dist[y * width + x] = Math.sqrt(rowD[y]);
    }
  }

  const fieldX = new Float32Array(width * height);
  const fieldY = new Float32Array(width * height);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * width + x;
      if (!inside[idx]) continue;
      const gx = dist[idx + 1] - dist[idx - 1];
      const gy = dist[idx + width] - dist[idx - width];
      const length = Math.hypot(gx, gy);
      if (length > 0.05) {
        fieldX[idx] = gx / length;
        fieldY[idx] = gy / length;
      }
    }
  }
  return { fieldX, fieldY };
}

function makeContext(
  mask: EmbroideryMask,
  field: GradientField,
  recipe: EmbroideryRecipe,
  view: EmbroideryView
): TraceContext {
  const rng = createRng(recipe.seed * 7919 + 97);
  const insideAt = (x: number, y: number) => {
    const px = x * view.scale + EMBROIDERY_PAD - 0.5;
    const py = y * view.scale + EMBROIDERY_PAD - 0.5;
    if (px < 0 || py < 0 || px > mask.width - 1.001 || py > mask.height - 1.001) return false;
    const x0 = Math.floor(px);
    const y0 = Math.floor(py);
    const fx = px - x0;
    const fy = py - y0;
    const i00 = y0 * mask.width + x0;
    const v00 = mask.inside[i00];
    const v10 = mask.inside[i00 + 1];
    const v01 = mask.inside[i00 + mask.width];
    const v11 = mask.inside[i00 + mask.width + 1];
    const value = v00 * (1 - fx) * (1 - fy) + v10 * fx * (1 - fy) + v01 * (1 - fx) * fy + v11 * fx * fy;
    return value > 0.5;
  };
  const fieldAt = (x: number, y: number): [number, number] | null =>
    DIRECTION_FIELDS[recipe.field](x, y, { view, mask, gradient: field });
  return { mask, recipe, view, rng, insideAt, fieldAt };
}

function traceDirection(
  ctx: TraceContext,
  startX: number,
  startY: number,
  startDirX: number,
  startDirY: number
) {
  const { insideAt, fieldAt, view } = ctx;
  const pts: Point[] = [[startX, startY]];
  let x = startX;
  let y = startY;
  let tx = startDirX;
  let ty = startDirY;
  let closed = false;
  const maxSteps = Math.ceil(140 / STEP);
  for (let i = 0; i < maxSteps; i++) {
    const nx = x + tx * STEP;
    const ny = y + ty * STEP;
    if (!insideAt(nx, ny)) {
      let loX = x;
      let loY = y;
      let hiX = nx;
      let hiY = ny;
      for (let b = 0; b < 4; b++) {
        const mx = (loX + hiX) / 2;
        const my = (loY + hiY) / 2;
        if (insideAt(mx, my)) {
          loX = mx;
          loY = my;
        } else {
          hiX = mx;
          hiY = my;
        }
      }
      if (Math.hypot(loX - x, loY - y) > 0.02) pts.push([loX, loY]);
      break;
    }
    const f = fieldAt(nx, ny);
    if (f) {
      let fx = f[0];
      let fy = f[1];
      if (fx * tx + fy * ty < 0) {
        fx = -fx;
        fy = -fy;
      }
      const ntx = tx * 0.62 + fx * 0.38;
      const nty = ty * 0.62 + fy * 0.38;
      const len = Math.hypot(ntx, nty) || 1;
      tx = ntx / len;
      ty = nty / len;
    }
    x = nx;
    y = ny;
    if (i % 2 === 0) pts.push([x, y]);
    if (i > 12 && Math.hypot(x - startX, y - startY) < STEP * 1.4) {
      closed = true;
      pts.push([startX, startY]);
      break;
    }
    if (x < -view.width || y < -view.height || x > view.width * 2 || y > view.height * 2) break;
  }
  return { pts, closed };
}

function traceStreamline(ctx: TraceContext, x: number, y: number): Point[] {
  const seedField = ctx.fieldAt(x, y);
  let tx = seedField ? seedField[0] : 1;
  let ty = seedField ? seedField[1] : 0;
  if (Math.hypot(tx, ty) < 0.1) {
    tx = 1;
    ty = 0;
  }
  const forward = traceDirection(ctx, x, y, tx, ty);
  if (forward.pts.length < 2 && !forward.closed) return [];
  if (forward.closed) {
    const points = forward.pts;
    points[points.length - 1] = points[0];
    return points;
  }
  const backward = traceDirection(ctx, x, y, -tx, -ty);
  const pts = [...backward.pts.slice(1).reverse(), ...forward.pts];
  return pts;
}

function markCoverage(ctx: TraceContext, pts: readonly Point[], covered: Uint8Array) {
  const { mask, recipe, view } = ctx;
  const radius = recipe.spacing * view.scale;
  const radiusCeil = Math.ceil(radius);
  const radiusSq = radius * radius;
  for (let i = 0; i < pts.length; i++) {
    const [ux, uy] = pts[i];
    const cx = ux * view.scale + EMBROIDERY_PAD - 0.5;
    const cy = uy * view.scale + EMBROIDERY_PAD - 0.5;
    const minX = Math.max(0, Math.floor(cx - radiusCeil));
    const maxX = Math.min(mask.width - 1, Math.ceil(cx + radiusCeil));
    const minY = Math.max(0, Math.floor(cy - radiusCeil));
    const maxY = Math.min(mask.height - 1, Math.ceil(cy + radiusCeil));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= radiusSq) covered[py * mask.width + px] = 1;
      }
    }
  }
}

function toneInfo(ctx: EmitContext, pts: readonly Point[], view: EmbroideryView) {
  const mid = pts[Math.floor(pts.length / 2)] ?? pts[0];
  const angle = polylineAngle(pts);
  const anisotropic = 0.5 + 0.5 * Math.cos(2 * (angle - LIGHT_STRAND_ANGLE));
  const nx = mid[0] / view.width;
  const ny = mid[1] / view.height;
  const spatial = Math.max(0, Math.min(1, 0.5 - (nx - 0.35) * 0.45 - (ny - 0.35) * 0.55));
  const jitter = (ctx.rng() - 0.5) * 0.12;
  const brightness = Math.max(0, Math.min(1, 0.23 + anisotropic * 0.5 + spatial * 0.22 + jitter));
  const index = Math.max(
    0,
    Math.min(THREAD_SHEEN_TONES.length - 1, Math.round(brightness * (THREAD_SHEEN_TONES.length - 1)))
  );
  return { index, color: THREAD_SHEEN_TONES[index] };
}

function emitStitches(ctx: EmitContext, streamlines: readonly Point[][]) {
  const { recipe, view, rng } = ctx;
  const groups: { color: string; coords: string[] }[] = THREAD_SHEEN_TONES.map((color) => ({
    color,
    coords: []
  }));

  const addPolyline = (pts: readonly Point[]) => {
    if (pts.length < 2) return;
    const simplified = simplify(pts);
    const tone = toneInfo(ctx, simplified, view);
    const parts: string[] = [];
    for (let i = 0; i < simplified.length; i++) {
      const px = simplified[i][0].toFixed(1);
      const py = simplified[i][1].toFixed(1);
      parts.push(`${i === 0 ? "M" : "L"}${px} ${py}`);
    }
    groups[tone.index].coords.push(parts.join(""));
  };

  for (const streamline of streamlines) {
    if (streamline.length < 2) continue;
    const lengths = polylineLengths(streamline);
    const total = lengths[lengths.length - 1];
    if (total < 0.16) continue;
    STITCH_STYLES[recipe.style](streamline, lengths, { recipe, rng, addPolyline });
  }

  return groups
    .map((group) => ({ color: group.color, d: group.coords.join("") }))
    .filter((group) => group.d.length > 0);
}

function traceAll(ctx: TraceContext): EmbroideryStitches["tones"] {
  const { mask, recipe, view, insideAt, rng } = ctx;
  const covered = new Uint8Array(mask.width * mask.height);
  const streamlines: Point[][] = [];

  const addFrom = (x: number, y: number) => {
    const stream = traceStreamline(ctx, x, y);
    if (stream.length < 2) return false;
    markCoverage(ctx, stream, covered);
    streamlines.push(stream);
    return true;
  };

  const jitteredGrid = (spacing: number) => {
    const points: Point[] = [];
    for (let y = 0; y <= view.height; y += spacing) {
      for (let x = 0; x <= view.width; x += spacing) {
        const jitterX = (rng() - 0.5) * spacing * 0.5;
        const jitterY = (rng() - 0.5) * spacing * 0.5;
        points.push([x + jitterX, y + jitterY]);
      }
    }
    return points;
  };

  const points = jitteredGrid(recipe.spacing * 1.15);
  for (const [x, y] of points) {
    if (!insideAt(x, y)) continue;
    const idx =
      Math.round(y * view.scale + EMBROIDERY_PAD - 0.5) * mask.width +
      Math.round(x * view.scale + EMBROIDERY_PAD - 0.5);
    if (covered[idx]) continue;
    addFrom(x, y);
  }

  let guard = 0;
  while (guard < 20000) {
    guard++;
    let found = false;
    for (let py = EMBROIDERY_PAD; py < mask.height - EMBROIDERY_PAD; py++) {
      for (let px = EMBROIDERY_PAD; px < mask.width - EMBROIDERY_PAD; px++) {
        const idx = py * mask.width + px;
        if (!mask.inside[idx] || covered[idx]) continue;
        const x = (px - EMBROIDERY_PAD + 0.5) / view.scale;
        const y = (py - EMBROIDERY_PAD + 0.5) / view.scale;
        if (addFrom(x, y)) {
          found = true;
          break;
        }
        covered[idx] = 1;
      }
      if (found) break;
    }
    if (!found) break;
  }

  return emitStitches(ctx, streamlines);
}

export function digitizeEmbroidery(artwork: EmbroideryArtwork, mask: EmbroideryMask): EmbroideryStitches {
  const field = computeField(mask);
  const ctx = makeContext(mask, field, artwork.recipe, artwork.view);
  const tones = traceAll(ctx);
  return { width: artwork.recipe.width, tones };
}
