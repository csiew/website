// Pure paper texture renderer: produces raw RGB bytes for a seamless paper-grain tile.
import { createRng } from "../../rng.ts";
import { clamp01, hash2, periodicFbm, periodicValueNoise } from "./noise.ts";
import type { PaperTextureSpec } from "./paper.ts";

const wrap = (value: number, size: number): number => ((value % size) + size) % size;

function stampSigned(
  field: Float32Array,
  width: number,
  height: number,
  x: number,
  y: number,
  radius: number,
  amount: number
): void {
  const reach = Math.ceil(radius + 1);
  const cx = Math.floor(x);
  const cy = Math.floor(y);
  for (let oy = -reach; oy <= reach; oy++) {
    for (let ox = -reach; ox <= reach; ox++) {
      const px = cx + ox;
      const py = cy + oy;
      const distance = Math.hypot(px + 0.5 - x, py + 0.5 - y);
      const falloff = clamp01(1 - distance / (radius + 0.75));
      if (falloff <= 0) continue;
      const wrappedX = wrap(px, width);
      const wrappedY = wrap(py, height);
      field[wrappedY * width + wrappedX] += amount * falloff * falloff;
    }
  }
}

export function renderPaperTexture(spec: PaperTextureSpec): Uint8Array {
  const {
    width,
    height,
    seed,
    base,
    cloudCell,
    cloudStrength,
    fibreCount,
    fibreLength,
    fibreStrength,
    fleckCount,
    fleckStrength,
    grainStrength
  } = spec.recipe;
  const pixelCount = width * height;
  const fibreField = new Float32Array(pixelCount);
  const fleckField = new Float32Array(pixelCount);
  const rng = createRng(seed * 7919 + 43);

  for (let i = 0; i < fibreCount; i++) {
    let x = rng() * width;
    let y = rng() * height;
    let angle = rng() * Math.PI * 2;
    const length = fibreLength * (0.4 + 0.85 * rng());
    const steps = Math.max(3, Math.ceil(length));
    const curvature = (rng() - 0.5) * 0.08;
    const direction = rng() < 0.48 ? -1 : 1;
    const strength = fibreStrength * (0.35 + 0.85 * rng()) * direction;
    const radius = 0.55 + 0.7 * rng();
    for (let step = 0; step < steps; step++) {
      const t = step / (steps - 1);
      const taper = 0.35 + 0.65 * Math.sin(Math.PI * t);
      stampSigned(fibreField, width, height, x, y, radius, strength * taper);
      x += (Math.cos(angle) * length) / steps;
      y += (Math.sin(angle) * length) / steps;
      angle += curvature / steps + (rng() - 0.5) * 0.035;
    }
  }

  for (let i = 0; i < fleckCount; i++) {
    const x = rng() * width;
    const y = rng() * height;
    const radius = 0.45 + 1.1 * rng();
    const direction = rng() < 0.55 ? 1 : -1;
    const strength = fleckStrength * (0.35 + 0.75 * rng()) * direction;
    stampSigned(fleckField, width, height, x, y, radius, strength);
  }

  const buffer = new Uint8Array(pixelCount * 3);
  const [baseR, baseG, baseB] = base;
  const cloudPeriodX = width / cloudCell;
  const cloudPeriodY = height / cloudCell;
  const fineCell = 16;
  const finePeriodX = width / fineCell;
  const finePeriodY = height / fineCell;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const cloud =
        periodicFbm(
          x / cloudCell,
          y / cloudCell,
          cloudPeriodX,
          cloudPeriodY,
          seed * 17 + 5,
          4
        ) * cloudStrength;
      const fine =
        periodicValueNoise(
          x / fineCell,
          y / fineCell,
          finePeriodX,
          finePeriodY,
          seed * 31 + 11
        ) *
          2 -
        1;
      const grain = (hash2(x, y, seed * 23 + 7) - 0.5) * grainStrength;
      const tone =
        1 + cloud + fine * grainStrength * 0.55 + grain + fibreField[idx] + fleckField[idx];
      const output = idx * 3;
      buffer[output] = Math.round(clamp01(baseR * tone) * 255);
      buffer[output + 1] = Math.round(clamp01(baseG * tone) * 255);
      buffer[output + 2] = Math.round(clamp01(baseB * tone) * 255);
    }
  }

  return buffer;
}
