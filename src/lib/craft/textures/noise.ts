// Pure procedural noise primitives shared by raster texture renderers.
export type WorleyCell = { f1: number; f2: number; id: number };

export function hash2(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const smooth = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

export function valueNoise(x: number, y: number, seed: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const a = hash2(ix, iy, seed);
  const b = hash2(ix + 1, iy, seed);
  const c = hash2(ix, iy + 1, seed);
  const d = hash2(ix + 1, iy + 1, seed);
  const u = smooth(fx);
  const v = smooth(fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function fbm(x: number, y: number, seed: number, octaves = 3): number {
  let amplitude = 0.5;
  let frequency = 1;
  let total = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    total += amplitude * (valueNoise(x * frequency, y * frequency, seed + i * 37) * 2 - 1);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2.03;
  }
  return total / norm;
}

export const clamp01 = (value: number): number => (value < 0 ? 0 : value > 1 ? 1 : value);

export const smoothstep = (edge0: number, edge1: number, value: number): number => {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

export function worley(
  x: number,
  y: number,
  cell: number,
  seed: number,
  out: WorleyCell
): void {
  const gx = Math.floor(x / cell);
  const gy = Math.floor(y / cell);
  let f1 = Infinity;
  let f2 = Infinity;
  let id = 0;
  for (let oy = -1; oy <= 1; oy++) {
    for (let ox = -1; ox <= 1; ox++) {
      const cx = gx + ox;
      const cy = gy + oy;
      const px = (cx + 0.12 + 0.76 * hash2(cx, cy, seed)) * cell;
      const py = (cy + 0.12 + 0.76 * hash2(cx, cy, seed + 101)) * cell;
      const d = Math.hypot(x - px, y - py) / cell;
      if (d < f1) {
        f2 = f1;
        f1 = d;
        id = hash2(cx, cy, seed + 211);
      } else if (d < f2) {
        f2 = d;
      }
    }
  }
  out.f1 = f1;
  out.f2 = f2;
  out.id = id;
}

const wrapIndex = (value: number, period: number): number => ((value % period) + period) % period;

export function periodicValueNoise(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number
): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const x0 = wrapIndex(ix, periodX);
  const x1 = wrapIndex(ix + 1, periodX);
  const y0 = wrapIndex(iy, periodY);
  const y1 = wrapIndex(iy + 1, periodY);
  const a = hash2(x0, y0, seed);
  const b = hash2(x1, y0, seed);
  const c = hash2(x0, y1, seed);
  const d = hash2(x1, y1, seed);
  const u = smooth(fx);
  const v = smooth(fy);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export function periodicFbm(
  x: number,
  y: number,
  periodX: number,
  periodY: number,
  seed: number,
  octaves = 3
): number {
  let amplitude = 0.5;
  let frequency = 1;
  let total = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const octavePeriodX = periodX * frequency;
    const octavePeriodY = periodY * frequency;
    if (!Number.isInteger(octavePeriodX) || !Number.isInteger(octavePeriodY)) {
      break;
    }
    total +=
      amplitude *
      (periodicValueNoise(
        x * frequency,
        y * frequency,
        octavePeriodX,
        octavePeriodY,
        seed + i * 37
      ) *
        2 -
        1);
    norm += amplitude;
    amplitude *= 0.5;
    frequency *= 2;
  }
  return norm === 0 ? 0 : total / norm;
}
