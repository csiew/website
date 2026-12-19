// Procedurally renders leather diffuse textures for the homepage contact card:
// one large backing sheet and one unique patch per social link. Run with
// `pnpm generate:leather` after changing the recipe.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const TILE_SEEDS = [2, 3, 4, 5, 6, 7];
const LIGHT = normalize3(-0.52, -0.72, 0.64);
const HALF = normalize3(LIGHT.x, LIGHT.y, LIGHT.z + 1);

function normalize3(x, y, z) {
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
}

function createRng(seed) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(ix, iy, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 144665);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}

const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);

function valueNoise(x, y, seed) {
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

function fbm(x, y, seed, octaves = 3) {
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

const clamp01 = (value) => (value < 0 ? 0 : value > 1 ? 1 : value);
const smoothstep = (edge0, edge1, value) => {
  const t = clamp01((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
};

function worley(x, y, cell, seed, out) {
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

function stampCrease(height, occlusion, scratch, width, heightPx, rng, options) {
  const {
    length,
    radius,
    depth,
    curvature,
    darken = 0.45,
    points = 1,
    lighten = 0
  } = options;
  for (let p = 0; p < points; p++) {
    let x = rng() * width;
    let y = rng() * heightPx;
    let angle = rng() * Math.PI * 2;
    let curve = (rng() * 2 - 1) * curvature;
    const steps = Math.max(4, Math.round(length * (0.65 + 0.35 * rng())));
    const reach = Math.ceil(radius * 3.2);
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1);
      const taper = 0.35 + 0.65 * Math.sin(Math.PI * t);
      const r = Math.max(0.45, radius * taper * (0.7 + 0.6 * valueNoise(i * 0.07, p * 9.1, 77)));
      const minX = Math.max(0, Math.floor(x - reach));
      const maxX = Math.min(width - 1, Math.ceil(x + reach));
      const minY = Math.max(0, Math.floor(y - reach));
      const maxY = Math.min(heightPx - 1, Math.ceil(y + reach));
      for (let py = minY; py <= maxY; py++) {
        for (let px = minX; px <= maxX; px++) {
          const d2 = (px - x) ** 2 + (py - y) ** 2;
          const profile = Math.exp(-d2 / (2 * r * r));
          const idx = py * width + px;
          height[idx] -= depth * profile;
          occlusion[idx] += darken * profile;
          if (lighten) scratch[idx] += lighten * profile;
        }
      }
      x += Math.cos(angle);
      y += Math.sin(angle);
      angle += curve / steps + (rng() - 0.5) * 0.045;
      curve *= 0.997;
      if (x < -20 || x > width + 20 || y < -20 || y > heightPx + 20) break;
    }
  }
}

function renderLeather({
  width,
  height,
  seed,
  base,
  grainCell,
  poreCell,
  creaseCount,
  scratchCount,
  toneShift = 0,
  creaseScale = 1
}) {
  const pixelCount = width * height;
  const heightMap = new Float32Array(pixelCount);
  const occlusion = new Float32Array(pixelCount);
  const scratch = new Float32Array(pixelCount);
  const baseR = new Float32Array(pixelCount);
  const baseG = new Float32Array(pixelCount);
  const baseB = new Float32Array(pixelCount);
  const [baseRValue, baseGValue, baseBValue] = base;
  const grain = { f1: 0, f2: 0, id: 0 };
  const pore = { f1: 0, f2: 0, id: 0 };

  const large = width > 700;
  const baseFrequency = large ? 0.0052 : 0.0085;
  const midFrequency = large ? 0.014 : 0.024;
  const mottleSeedA = seed * 97 + 13;
  const mottleSeedB = seed * 193 + 71;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;

      const broad = fbm(x * baseFrequency + seed * 13.7, y * baseFrequency - seed * 7.9, mottleSeedA, 4);
      const medium = fbm(x * midFrequency - seed * 4.1, y * midFrequency + seed * 9.3, mottleSeedB, 3);

      worley(x, y, grainCell, seed * 31 + 5, grain);
      const border = 1 - smoothstep(0, 0.18, grain.f2 - grain.f1);
      const dome = 1 - Math.min(1, grain.f1 / 0.62);
      const grainHeight = 0.17 * dome - 0.33 * border;

      worley(x, y, poreCell, seed * 53 + 19, pore);
      const poreChance = smoothstep(0.42, 0.95, pore.id);
      const poreProfile = poreChance * Math.exp(-((pore.f1 / 0.16) ** 2));

      const micro = valueNoise(x * 0.37, y * 0.37, seed * 17 + 3) * 2 - 1;
      const micro2 = valueNoise(x * 0.82, y * 0.82, seed * 29 + 11) * 2 - 1;

      heightMap[idx] =
        broad * 0.85 +
        medium * 0.26 +
        grainHeight +
        poreProfile * 0.55 +
        micro * 0.04 +
        micro2 * 0.025;

      occlusion[idx] += poreProfile * 0.5;

      const tone = (1 + toneShift) * (1 + broad * 0.105 + medium * 0.05 + micro2 * 0.012);
      baseR[idx] = baseRValue * tone * (1 + broad * 0.035);
      baseG[idx] = baseGValue * tone;
      baseB[idx] = baseBValue * tone * (1 - broad * 0.045);
    }
  }

  const rng = createRng(seed * 7919 + 17);
  const scale = creaseScale;
  const creaseDepth = large ? 0.38 : 0.5;
  const creaseDarken = large ? 0.28 : 0.45;
  const creaseRadius = large ? 1.7 : 1;
  const scratchDepth = large ? 0.45 : 0.55;
  const scratchDarken = large ? 0.3 : 0.45;
  const scratchLighten = large ? 0.7 : 0.8;
  for (let i = 0; i < creaseCount; i++) {
    stampCrease(heightMap, occlusion, scratch, width, height, rng, {
      length: (large ? 150 : 70) * scale * (0.5 + 0.7 * rng()),
      radius: (1.5 + 1.4 * rng()) * scale * creaseRadius,
      depth: (0.1 + 0.16 * rng()) * creaseDepth,
      curvature: 0.075,
      darken: (0.14 + 0.12 * rng()) * creaseDarken,
      points: 1
    });
  }
  for (let i = 0; i < scratchCount; i++) {
    stampCrease(heightMap, occlusion, scratch, width, height, rng, {
      length: (large ? 62 : 30) * scale * (0.5 + 0.7 * rng()),
      radius: 0.36 + 0.16 * rng(),
      depth: (0.025 + 0.03 * rng()) * scratchDepth,
      curvature: 0.035,
      darken: 0.025 * scratchDarken,
      lighten: (0.1 + 0.07 * rng()) * scratchLighten,
      points: 1
    });
  }

  const buffer = Buffer.alloc(pixelCount * 3);
  const flatDot = LIGHT.z;
  const ambient = 0.68;
  const normalStrength = large ? 1.95 : 2.4;
  const diffuseNorm = ambient + (1 - ambient) * flatDot;

  for (let y = 0; y < height; y++) {
    const yUp = Math.max(0, y - 1);
    const yDown = Math.min(height - 1, y + 1);
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const xLeft = Math.max(0, x - 1);
      const xRight = Math.min(width - 1, x + 1);
      const dx = (heightMap[y * width + xRight] - heightMap[y * width + xLeft]) * 0.5 * normalStrength;
      const dy = (heightMap[yDown * width + x] - heightMap[yUp * width + x]) * 0.5 * normalStrength;
      const invLen = 1 / Math.hypot(dx, dy, 1);
      const nx = -dx * invLen;
      const ny = -dy * invLen;
      const nz = invLen;

      const diffuse = Math.max(0, nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z);
      const shade = (ambient + (1 - ambient) * diffuse) / diffuseNorm;

      const rough = clamp01(
        0.62 +
          fbm(x * 0.022 + seed * 5.1, y * 0.022 - seed * 3.7, seed * 43 + 29, 2) * 0.28 -
          occlusion[idx] * 0.35
      );
      const halfDot = Math.max(0, nx * HALF.x + ny * HALF.y + nz * HALF.z);
      const broadSpec = halfDot ** 10 * 0.055 * rough;
      const tightSpec = halfDot ** 38 * 0.075 * rough;
      const spec = broadSpec + tightSpec;

      const darken = 1 / (1 + occlusion[idx] * 0.62);
      const grainNoise = (hash2(x, y, seed * 7 + 5) - 0.5) * 0.022;
      const mark = scratch[idx];

      const lit = (value) => {
        const baseValue = value * darken + grainNoise + mark * 0.22;
        const shaded = baseValue * shade;
        return clamp01(shaded + spec + mark * 0.09);
      };

      const output = idx * 3;
      buffer[output] = Math.round(lit(baseR[idx]) * 255);
      buffer[output + 1] = Math.round((lit(baseG[idx]) - spec * 0.04) * 255);
      buffer[output + 2] = Math.round((lit(baseB[idx]) - spec * 0.11) * 255);
    }
  }

  return buffer;
}

async function writeTexture(file, pixels, width, height, quality) {
  const image = sharp(pixels, { raw: { width, height, channels: 3 } }).webp({
    quality,
    effort: 5,
    smartSubsample: true
  });
  const { data, info } = await image.toBuffer({ resolveWithObject: true });
  await writeFile(file, data);
  return info.size;
}

async function main() {
  const publicDir = path.resolve(import.meta.dirname, "..", "public");
  await mkdir(publicDir, { recursive: true });

  const start = Date.now();
  const card = renderLeather({
    width: 896,
    height: 896,
    seed: 1,
    base: [0xe9 / 255, 0xcd / 255, 0xa0 / 255],
    grainCell: 9.2,
    poreCell: 3.85,
    creaseCount: 4,
    scratchCount: 4,
    creaseScale: 1.3
  });
  const cardSize = await writeTexture(path.join(publicDir, "leather-card.webp"), card, 896, 896, 72);
  console.log(`leather-card.webp 896x896 ${(cardSize / 1024).toFixed(1)} KB`);

  for (const seed of TILE_SEEDS) {
    const toneShift = ((seed * 37) % 9 - 4) * 0.006;
    const pixels = renderLeather({
      width: 448,
      height: 448,
      seed,
      base: [0xa2 / 255, 0x69 / 255, 0x3f / 255],
      grainCell: 13.6,
      poreCell: 5.1,
      creaseCount: 1 + (seed % 2),
      scratchCount: 1,
      toneShift,
      creaseScale: 1
    });
    const file = path.join(publicDir, `leather-tile-${seed}.webp`);
    const size = await writeTexture(file, pixels, 448, 448, 72);
    console.log(`leather-tile-${seed}.webp 448x448 ${(size / 1024).toFixed(1)} KB`);
  }

  console.log(`Generated leather textures in ${((Date.now() - start) / 1000).toFixed(1)}s`);
}

await main();
