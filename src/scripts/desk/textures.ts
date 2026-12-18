import * as THREE from "three";
import type { SectionKey, ThemeName } from "./types";

const TAU = Math.PI * 2;
const MARKER = '"Permanent Marker", "Marker Felt", cursive';

type Ctx = CanvasRenderingContext2D;

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not create a 2D canvas context");
  return { canvas, ctx };
}

function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function font(style: string, weight: number | string, size: number, family: string) {
  return `${style} ${weight} ${size}px ${family}`;
}


function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapLines(ctx: Ctx, text: string, maxWidth: number) {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
    }
  }

  if (current) lines.push(current);
  return lines;
}



function technicalTexture(canvas: HTMLCanvasElement, anisotropy = 1) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

/* -------------------------------------------------------------------------- */
/* Paper                                                                      */
/* -------------------------------------------------------------------------- */

function paintPaperBase(ctx: Ctx, width: number, height: number, seed: number) {
  const rng = seeded(seed);

  ctx.fillStyle = "#f6efdf";
  ctx.fillRect(0, 0, width, height);

  const wash = ctx.createLinearGradient(0, 0, width, height);
  wash.addColorStop(0, "rgba(255, 255, 255, 0.46)");
  wash.addColorStop(0.42, "rgba(255, 255, 255, 0)");
  wash.addColorStop(1, "rgba(164, 128, 82, 0.14)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, width, height);

  const warmCorner = ctx.createRadialGradient(width * 0.9, height * 0.92, 10, width * 0.9, height * 0.92, width * 0.7);
  warmCorner.addColorStop(0, "rgba(180, 140, 90, 0.12)");
  warmCorner.addColorStop(1, "rgba(180, 140, 90, 0)");
  ctx.fillStyle = warmCorner;
  ctx.fillRect(0, 0, width, height);

  // Paper fibres
  for (let i = 0; i < 5200; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const len = 4 + rng() * 28;
    const angle = (rng() - 0.5) * 0.7 + (rng() > 0.75 ? Math.PI / 2 : 0);
    const light = rng() > 0.54;
    const alpha = 0.018 + rng() * 0.05;
    ctx.strokeStyle = light ? `rgba(255, 255, 255, ${alpha})` : `rgba(104, 80, 50, ${alpha})`;
    ctx.lineWidth = 0.55 + rng() * 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * len, y + Math.sin(angle) * len);
    ctx.stroke();
  }

  // Flecks
  for (let i = 0; i < 700; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const radius = 0.5 + rng() * 1.3;
    ctx.fillStyle = `rgba(112, 82, 48, ${0.025 + rng() * 0.065})`;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, TAU);
    ctx.fill();
  }

  // Soft edge toning
  const left = ctx.createLinearGradient(0, 0, 54, 0);
  left.addColorStop(0, "rgba(122, 92, 55, 0.12)");
  left.addColorStop(1, "rgba(122, 92, 55, 0)");
  ctx.fillStyle = left;
  ctx.fillRect(0, 0, 54, height);

  const right = ctx.createLinearGradient(width, 0, width - 44, 0);
  right.addColorStop(0, "rgba(122, 92, 55, 0.12)");
  right.addColorStop(1, "rgba(122, 92, 55, 0)");
  ctx.fillStyle = right;
  ctx.fillRect(width - 44, 0, 44, height);

  const top = ctx.createLinearGradient(0, 0, 0, 46);
  top.addColorStop(0, "rgba(255, 255, 255, 0.45)");
  top.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = top;
  ctx.fillRect(0, 0, width, 46);

  const bottom = ctx.createLinearGradient(0, height, 0, height - 58);
  bottom.addColorStop(0, "rgba(130, 98, 60, 0.16)");
  bottom.addColorStop(1, "rgba(130, 98, 60, 0)");
  ctx.fillStyle = bottom;
  ctx.fillRect(0, height - 58, width, 58);
}

function paintStationeryPattern(ctx: Ctx, width: number, height: number, kind: SectionKey, seed: number) {
  const rng = seeded(seed);

  if (kind === "home") {
    // Bullet-journal dots
    ctx.fillStyle = "rgba(86, 68, 50, 0.2)";
    for (let y = 40; y < height; y += 58) {
      for (let x = 40; x < width; x += 58) {
        ctx.beginPath();
        ctx.arc(x, y, 1.9, 0, TAU);
        ctx.fill();
      }
    }
    return;
  }

  if (kind === "posts") {
    // Ruled writing paper
    ctx.strokeStyle = "rgba(86, 110, 128, 0.16)";
    ctx.lineWidth = 2;
    for (let y = 58; y < height; y += 62) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.strokeStyle = "rgba(164, 88, 66, 0.16)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(122, 0);
    ctx.lineTo(122, height);
    ctx.stroke();
    return;
  }

  // Faint graph paper
  ctx.strokeStyle = "rgba(86, 108, 112, 0.12)";
  ctx.lineWidth = 1.6;
  for (let x = 32; x < width; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x + (rng() - 0.5) * 0.6, 0);
    ctx.lineTo(x + (rng() - 0.5) * 0.6, height);
    ctx.stroke();
  }
  for (let y = 32; y < height; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y + (rng() - 0.5) * 0.6);
    ctx.lineTo(width, y + (rng() - 0.5) * 0.6);
    ctx.stroke();
  }
}

/**
 * Preview sheets on the desk are deliberately blank stationery: only their
 * blank edges show while tucked off camera, and the actual page copy is rendered
 * on the crisp DOM sheet once a page is brought to the centre.
 */
export function createPaperTexture(kind: SectionKey, anisotropy = 1) {
  const width = 1024;
  const height = 1448;
  const { canvas, ctx } = makeCanvas(width, height);
  const seed = kind === "home" ? 11 : kind === "posts" ? 23 : 37;

  paintPaperBase(ctx, width, height, seed);
  paintStationeryPattern(ctx, width, height, kind, seed + 100);
  return technicalTexture(canvas, anisotropy);
}

/* -------------------------------------------------------------------------- */
/* Sticky notes                                                               */
/* -------------------------------------------------------------------------- */

const STICKY_COLOURS: Record<SectionKey, { top: string; bottom: string; edge: string }> = {
  home: { top: "#f4b6a7", bottom: "#eaa090", edge: "#d98f7f" },
  posts: { top: "#f7e289", bottom: "#edd16a", edge: "#dcc05b" },
  projects: { top: "#c0dfae", bottom: "#a9cf96", edge: "#96bd84" }
};

const STICKY_LABELS: Record<SectionKey, string> = {
  home: "home",
  posts: "posts",
  projects: "projects"
};

function fitMarker(ctx: Ctx, text: string, maxWidth: number, maxHeight: number) {
  let size = 200;
  let lines: string[] = [text];

  while (size > 52) {
    ctx.font = font("normal", 400, size, MARKER);
    lines = wrapLines(ctx, text, maxWidth);
    const widest = Math.max(...lines.map((line) => ctx.measureText(line).width));
    const totalHeight = lines.length * size * 1.02;
    if (lines.length <= 2 && widest <= maxWidth && totalHeight <= maxHeight) break;
    size -= 2;
  }

  return { size, lines };
}

export function createStickyTexture(kind: SectionKey, anisotropy = 1) {
  const width = 640;
  const height = 548;
  const { canvas, ctx } = makeCanvas(width, height);
  const palette = STICKY_COLOURS[kind];
  const rng = seeded(kind === "home" ? 101 : kind === "posts" ? 202 : 303);

  const base = ctx.createLinearGradient(0, 0, width, height);
  base.addColorStop(0, palette.top);
  base.addColorStop(1, palette.bottom);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createLinearGradient(0, 0, width * 0.7, height * 0.6);
  glow.addColorStop(0, "rgba(255, 255, 255, 0.32)");
  glow.addColorStop(0.5, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  // Adhesive strip along the top
  const band = ctx.createLinearGradient(0, 0, 0, 130);
  band.addColorStop(0, "rgba(40, 25, 10, 0.12)");
  band.addColorStop(0.55, "rgba(40, 25, 10, 0.035)");
  band.addColorStop(1, "rgba(40, 25, 10, 0)");
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, width, 130);

  // The slightly lifted corner shade
  const corner = ctx.createLinearGradient(width, height, width - 210, height - 210);
  corner.addColorStop(0, "rgba(80, 50, 16, 0.2)");
  corner.addColorStop(1, "rgba(80, 50, 16, 0)");
  ctx.fillStyle = corner;
  ctx.beginPath();
  ctx.moveTo(width, height);
  ctx.lineTo(width - 220, height);
  ctx.lineTo(width, height - 220);
  ctx.closePath();
  ctx.fill();

  // Paper grain
  for (let i = 0; i < 1500; i += 1) {
    const x = rng() * width;
    const y = rng() * height;
    const len = 3 + rng() * 20;
    const light = rng() > 0.5;
    ctx.strokeStyle = light ? `rgba(255, 255, 255, ${0.04 + rng() * 0.09})` : `rgba(74, 48, 18, ${0.025 + rng() * 0.055})`;
    ctx.lineWidth = 0.8 + rng();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + len, y + (rng() - 0.5) * 4);
    ctx.stroke();
  }

  const label = STICKY_LABELS[kind];
  const maxWidth = width - 88;
  const maxHeight = height - 156;
  const { size, lines } = fitMarker(ctx, label, maxWidth, maxHeight);
  ctx.font = font("normal", 400, size, MARKER);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";

  const lineHeight = size * 1.02;
  const blockHeight = lines.length * lineHeight;
  const centerX = width / 2;
  const centerY = height * 0.555;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate(-0.035);

  // Soft ink bleed and a slight offset so it reads like wet marker on paper
  lines.forEach((line, index) => {
    const y = -blockHeight / 2 + lineHeight * (index + 0.5) + 1;
    ctx.fillStyle = "rgba(47, 28, 18, 0.2)";
    ctx.fillText(line, 3, y + 4);
    ctx.strokeStyle = "rgba(43, 32, 25, 0.78)";
    ctx.lineWidth = Math.max(2, size * 0.022);
    ctx.strokeText(line, 0, y);
    ctx.fillStyle = "#2b201a";
    ctx.fillText(line, 0, y);
  });
  ctx.restore();

  const texture = technicalTexture(canvas, anisotropy);
  return { texture, edgeColor: palette.edge };
}

/* -------------------------------------------------------------------------- */
/* Small utility textures                                                     */
/* -------------------------------------------------------------------------- */

export function createSoftShadowTexture() {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);

  const paintBlob = (blur: number, inset: number, alpha: number) => {
    ctx.save();
    ctx.filter = `blur(${blur}px)`;
    ctx.fillStyle = `rgba(8, 4, 1, ${alpha})`;
    roundRect(ctx, inset, inset, 256 - inset * 2, 256 - inset * 2, 26);
    ctx.fill();
    ctx.restore();
  };

  paintBlob(30, 50, 0.5);
  paintBlob(14, 62, 0.38);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

export function createCoffeeTexture() {
  const { canvas, ctx } = makeCanvas(512, 512);
  const rng = seeded(909);

  const base = ctx.createRadialGradient(256, 256, 20, 256, 256, 256);
  base.addColorStop(0, "#3b1d0e");
  base.addColorStop(0.62, "#28130a");
  base.addColorStop(0.9, "#1c0c06");
  base.addColorStop(1, "#140804");
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Crema swirls
  ctx.save();
  ctx.translate(256, 256);
  for (let i = 0; i < 22; i += 1) {
    const radius = 38 + rng() * 150;
    const start = rng() * TAU;
    const length = 0.4 + rng() * 1.5;
    ctx.strokeStyle = i % 3 === 0 ? `rgba(197, 144, 86, ${0.12 + rng() * 0.16})` : `rgba(92, 55, 28, ${0.18 + rng() * 0.22})`;
    ctx.lineWidth = 2 + rng() * 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, radius, start, start + length);
    ctx.stroke();
  }
  ctx.restore();

  // Rim shadow near the cup wall
  const rim = ctx.createRadialGradient(256, 256, 186, 256, 256, 256);
  rim.addColorStop(0, "rgba(0, 0, 0, 0)");
  rim.addColorStop(1, "rgba(0, 0, 0, 0.58)");
  ctx.fillStyle = rim;
  ctx.fillRect(0, 0, 512, 512);

  // Tiny bubbles
  for (let i = 0; i < 26; i += 1) {
    const angle = rng() * TAU;
    const radius = 30 + rng() * 160;
    const x = 256 + Math.cos(angle) * radius;
    const y = 256 + Math.sin(angle) * radius;
    ctx.fillStyle = `rgba(224, 177, 118, ${0.18 + rng() * 0.25})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + rng() * 4, 0, TAU);
    ctx.fill();
  }

  return technicalTexture(canvas, 8);
}

export function createCoffeeRingTexture() {
  const size = 512;
  const { canvas, ctx } = makeCanvas(size, size);
  const rng = seeded(4242);
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(256, 256);
  ctx.rotate(-0.35);

  for (let ring = 0; ring < 9; ring += 1) {
    const radius = 170 + rng() * 26;
    const alpha = 0.05 + rng() * 0.11;
    ctx.strokeStyle = `rgba(42, 21, 9, ${alpha})`;
    ctx.lineWidth = 3 + rng() * 11;
    ctx.beginPath();
    const start = rng() * TAU;
    const span = TAU * (0.62 + rng() * 0.38);
    ctx.arc(0, 0, radius, start, start + span);
    ctx.stroke();
  }

  // Broken inner marks
  for (let i = 0; i < 12; i += 1) {
    const radius = 154 + rng() * 16;
    const start = rng() * TAU;
    ctx.strokeStyle = `rgba(48, 25, 11, ${0.05 + rng() * 0.1})`;
    ctx.lineWidth = 2 + rng() * 4;
    ctx.beginPath();
    ctx.arc(0, 0, radius, start, start + 0.25 + rng() * 0.7);
    ctx.stroke();
  }
  ctx.restore();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/* -------------------------------------------------------------------------- */
/* Wooden desk                                                                */
/* -------------------------------------------------------------------------- */

export function createWoodTexture(theme: ThemeName) {
  const width = 2048;
  const height = 1280;
  const { canvas, ctx } = makeCanvas(width, height);
  const rng = seeded(theme === "light" ? 31415 : 27182);

  const isLight = theme === "light";
  const planks = 5;
  const plankHeight = height / planks;
  const palette = isLight
    ? {
        bases: ["#7d5032", "#74482d", "#845536", "#6d4329", "#7a4d30"],
        highlights: ["#b17c50", "#a9734a", "#b78457", "#a16b43", "#b07b50"],
        darks: ["#442818", "#3d2315", "#472a19", "#391f12", "#422617"],
        seam: "rgba(25, 13, 6, 0.72)",
        seamGlow: "rgba(255, 215, 170, 0.12)",
        grainLight: "255, 218, 170",
        grainDark: "38, 20, 9",
        glow: "rgba(255, 209, 148, 0.22)",
        vignette: "rgba(16, 8, 4, 0.46)"
      }
    : {
        bases: ["#3d271a", "#382216", "#412a1c", "#331e14", "#3b2418"],
        highlights: ["#6b452b", "#644027", "#70492e", "#5d3a23", "#684229"],
        darks: ["#1c0f09", "#180c07", "#20110a", "#150a06", "#1b0e08"],
        seam: "rgba(7, 3, 1, 0.82)",
        seamGlow: "rgba(255, 186, 120, 0.08)",
        grainLight: "238, 177, 113",
        grainDark: "10, 5, 3",
        glow: "rgba(255, 172, 98, 0.22)",
        vignette: "rgba(3, 1, 0, 0.68)"
      };

  ctx.fillStyle = palette.bases[0];
  ctx.fillRect(0, 0, width, height);

  for (let plank = 0; plank < planks; plank += 1) {
    const top = plank * plankHeight;
    const bottom = top + plankHeight;

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, top, width, plankHeight);
    ctx.clip();

    const baseGradient = ctx.createLinearGradient(0, top, width, bottom);
    baseGradient.addColorStop(0, palette.bases[plank]);
    baseGradient.addColorStop(0.5, palette.highlights[plank]);
    baseGradient.addColorStop(1, palette.bases[plank]);
    ctx.globalAlpha = 0.92;
    ctx.fillStyle = baseGradient;
    ctx.fillRect(0, top, width, plankHeight);
    ctx.globalAlpha = 1;

    // Broad tonal bands
    for (let i = 0; i < 7; i += 1) {
      const bandY = top + rng() * plankHeight;
      const bandH = 18 + rng() * 70;
      const grad = ctx.createLinearGradient(0, bandY - bandH, 0, bandY + bandH);
      const dark = rng() > 0.45;
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(0.5, dark ? `rgba(${palette.grainDark}, ${0.07 + rng() * 0.08})` : `rgba(${palette.grainLight}, ${0.045 + rng() * 0.06})`);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, bandY - bandH, width, bandH * 2);
    }

    // Flowing grain lines
    const lineCount = 94;
    for (let i = 0; i < lineCount; i += 1) {
      const yBase = top + 8 + rng() * (plankHeight - 16);
      const amp = 3 + rng() * 14;
      const amp2 = 1.5 + rng() * 5;
      const freq = 0.0022 + rng() * 0.005;
      const freq2 = 0.009 + rng() * 0.02;
      const phase = rng() * TAU;
      const phase2 = rng() * TAU;
      const drift = (rng() - 0.5) * 30;
      const light = rng() > 0.7;
      const alpha = light ? 0.035 + rng() * 0.06 : 0.06 + rng() * 0.14;

      ctx.strokeStyle = light
        ? `rgba(${palette.grainLight}, ${alpha})`
        : `rgba(${palette.grainDark}, ${alpha})`;
      ctx.lineWidth = 0.7 + rng() * 2.6;
      ctx.beginPath();

      for (let x = -40; x <= width + 40; x += 22) {
        const y =
          yBase +
          Math.sin(x * freq + phase) * amp +
          Math.sin(x * freq2 + phase2) * amp2 +
          Math.sin(x * freq * 0.36 + phase * 1.7) * amp * 0.6 +
          (x / width - 0.5) * drift;
        if (x === -40) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Knots
    const knotCount = rng() > 0.35 ? 1 + Math.floor(rng() * 2) : 0;
    for (let k = 0; k < knotCount; k += 1) {
      const kx = 140 + rng() * (width - 280);
      const ky = top + 55 + rng() * (plankHeight - 110);
      const kScale = 0.75 + rng() * 0.75;

      ctx.save();
      ctx.translate(kx, ky);
      ctx.scale(1, 0.4);

      const halo = ctx.createRadialGradient(0, 0, 3, 0, 0, 78 * kScale);
      halo.addColorStop(0, "rgba(28, 14, 7, 0.42)");
      halo.addColorStop(0.35, "rgba(38, 20, 10, 0.24)");
      halo.addColorStop(1, "rgba(38, 20, 10, 0)");
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 84 * kScale, 0, TAU);
      ctx.fill();

      for (let ring = 10; ring >= 1; ring -= 1) {
        ctx.strokeStyle = `rgba(29, 15, 8, ${0.16 + (10 - ring) * 0.025})`;
        ctx.lineWidth = 2 + (10 - ring) * 0.35;
        ctx.beginPath();
        ctx.ellipse(0, 0, ring * 7.2 * kScale, ring * 4.8 * kScale, 0, 0, TAU);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Fine pores and short fibres
    for (let i = 0; i < 1250; i += 1) {
      const x = rng() * width;
      const y = top + rng() * plankHeight;
      const len = 5 + rng() * 38;
      const slope = (rng() - 0.5) * 4;
      const light = rng() > 0.68;
      ctx.strokeStyle = light
        ? `rgba(${palette.grainLight}, ${0.035 + rng() * 0.085})`
        : `rgba(${palette.grainDark}, ${0.05 + rng() * 0.12})`;
      ctx.lineWidth = 0.6 + rng() * 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + len * 0.5, y + slope, x + len, y + slope * 0.4);
      ctx.stroke();
    }

    // Plank depth: dark seam at the bottom, soft light along the top
    const shade = ctx.createLinearGradient(0, top, 0, bottom);
    shade.addColorStop(0, `rgba(${palette.grainLight}, 0.1)`);
    shade.addColorStop(0.08, "rgba(0, 0, 0, 0)");
    shade.addColorStop(0.86, "rgba(0, 0, 0, 0)");
    shade.addColorStop(1, "rgba(0, 0, 0, 0.24)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, top, width, plankHeight);

    ctx.restore();

    // Butt joints (staggered)
    const jointCount = 1 + Math.floor(rng() * 2);
    for (let j = 0; j < jointCount; j += 1) {
      const jx = 180 + rng() * (width - 360);
      const jointGrad = ctx.createLinearGradient(jx - 6, 0, jx + 7, 0);
      jointGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
      jointGrad.addColorStop(0.45, palette.seam);
      jointGrad.addColorStop(0.6, palette.seamGlow);
      jointGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = jointGrad;
      ctx.fillRect(jx - 6, top, 13, plankHeight);
    }

    // Horizontal seam between planks
    const seamGrad = ctx.createLinearGradient(0, bottom - 8, 0, bottom + 7);
    seamGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
    seamGrad.addColorStop(0.42, palette.seam);
    seamGrad.addColorStop(0.62, palette.seam);
    seamGrad.addColorStop(0.74, palette.seamGlow);
    seamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = seamGrad;
    ctx.fillRect(0, bottom - 8, width, 15);
  }

  // Light falling across the desk
  const lightSource = isLight
    ? { x: width * 0.34, y: height * 0.22, radius: width * 0.72, strength: 1 }
    : { x: width * 0.62, y: height * 0.36, radius: width * 0.58, strength: 1 };

  const light = ctx.createRadialGradient(
    lightSource.x,
    lightSource.y,
    20,
    lightSource.x,
    lightSource.y,
    lightSource.radius
  );
  light.addColorStop(0, isLight ? "rgba(255, 216, 164, 0.3)" : "rgba(255, 168, 92, 0.27)");
  light.addColorStop(0.5, isLight ? "rgba(255, 206, 150, 0.1)" : "rgba(255, 150, 80, 0.08)");
  light.addColorStop(1, "rgba(255, 190, 130, 0)");
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);

  // Cool falloff in the opposite corner
  const shade = ctx.createRadialGradient(
    width * 0.9,
    height * 0.92,
    40,
    width * 0.9,
    height * 0.92,
    width * 0.7
  );
  shade.addColorStop(0, isLight ? "rgba(22, 12, 6, 0.24)" : "rgba(2, 1, 0, 0.42)");
  shade.addColorStop(1, "rgba(22, 12, 6, 0)");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  // Vignette
  const vignette = ctx.createRadialGradient(width / 2, height * 0.48, height * 0.32, width / 2, height * 0.5, width * 0.68);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(0.7, isLight ? "rgba(14, 7, 3, 0.18)" : "rgba(3, 1, 0, 0.32)");
  vignette.addColorStop(1, palette.vignette);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // Film grain from a smaller noise canvas, stretched for soft tooth
  const noise = makeCanvas(512, 320);
  const image = noise.ctx.createImageData(noise.canvas.width, noise.canvas.height);
  for (let i = 0; i < image.data.length; i += 4) {
    const value = Math.floor(rng() * 255);
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  noise.ctx.putImageData(image, 0, 0);
  ctx.save();
  ctx.globalCompositeOperation = "overlay";
  ctx.globalAlpha = isLight ? 0.16 : 0.2;
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(noise.canvas, 0, 0, width, height);
  ctx.restore();

  const texture = technicalTexture(canvas, 8);
  return texture;
}
