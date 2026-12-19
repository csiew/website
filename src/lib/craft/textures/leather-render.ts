// Pure leather texture renderer: produces raw RGB bytes for a texture spec.
import { createRng } from "../../rng.ts";
import { clamp01, fbm, hash2, smoothstep, valueNoise, worley } from "./noise.ts";
import type { LeatherTextureSpec } from "./leather.ts";

function normalize3(x: number, y: number, z: number): { x: number; y: number; z: number } {
  const length = Math.hypot(x, y, z) || 1;
  return { x: x / length, y: y / length, z: z / length };
}

const LIGHT = normalize3(-0.52, -0.72, 0.64);
const HALF = normalize3(LIGHT.x, LIGHT.y, LIGHT.z + 1);

function stampCrease(
  height: Float32Array,
  occlusion: Float32Array,
  scratch: Float32Array,
  width: number,
  heightPx: number,
  rng: () => number,
  options: {
    length: number;
    radius: number;
    depth: number;
    curvature: number;
    darken?: number;
    points?: number;
    lighten?: number;
  }
): void {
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

export function renderLeatherTexture(spec: LeatherTextureSpec): Uint8Array {
  const {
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
  } = spec.recipe;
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

  const buffer = new Uint8Array(pixelCount * 3);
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

      const lit = (value: number) => {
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
