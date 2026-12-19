// Digitises the contact-card logos and labels into per-element machine
// embroidery and writes the stitch paths used by ContactIcon.astro and
// StitchedLabel.astro. Run with `pnpm generate:embroidery`.
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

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

const ROOT = path.resolve(import.meta.dirname, "..");
const ICON_SOURCE = readFileSync(path.join(ROOT, "src/lib/contact-icons.ts"), "utf8");
const CONTACT_SOURCE = readFileSync(path.join(ROOT, "src/lib/contact.ts"), "utf8");
const FONT_BASE64 = readFileSync(path.join(ROOT, "public/fonts/miranda-sans-var.woff2")).toString("base64");

const LABELS = [...CONTACT_SOURCE.matchAll(/title:\s*"([^"]+)"/g)].map((match) => match[1]);
const FILL_ICONS = ["LinkedIn", "GitHub", "Mastodon", "Bluesky", "Threads"];
const ICON_NAMES = [...FILL_ICONS, "Instagram"];

const VIEW = {
  icons: { width: 24, height: 24, scale: 8 },
  labels: { width: 42, height: 9.2, scale: 10 }
};
const PAD = 2;
const STEP = 0.22;

const RECIPES = {
  icons: {
    LinkedIn: {
      style: "tatami",
      field: "wave",
      spacing: 0.76,
      width: 0.86,
      stitchLength: 1.95,
      stitchGap: 0.2,
      seed: 11
    },
    GitHub: {
      style: "tatami",
      field: "concentric",
      spacing: 0.78,
      width: 0.86,
      stitchLength: 1.9,
      stitchGap: 0.2,
      seed: 23
    },
    Mastodon: {
      style: "satin",
      field: "normal",
      spacing: 0.68,
      width: 0.8,
      seed: 37
    },
    Bluesky: {
      style: "tatami",
      field: "radial",
      spacing: 0.76,
      width: 0.86,
      stitchLength: 1.95,
      stitchGap: 0.2,
      seed: 41
    },
    Threads: {
      style: "satin",
      field: "normal",
      spacing: 0.68,
      width: 0.8,
      seed: 53
    },
    Instagram: {
      style: "satin",
      field: "normal",
      spacing: 0.66,
      width: 0.78,
      seed: 67
    }
  },
  labels: {
    spacing: 0.46,
    width: 0.55,
    style: "satin",
    field: "normal"
  }
};

const TONES = [
  "#b69f78",
  "#c7b28b",
  "#d8c4a1",
  "#e9dcc0",
  "#f6ebd6",
  "#fff9ed"
];

const LIGHT_STRAND_ANGLE = -Math.PI / 4;

function iconMaskSvg(name, view, padUnits) {
  const width = Math.round(view.width * view.scale) + PAD * 2;
  const height = Math.round(view.height * view.scale) + PAD * 2;
  if (name === "Instagram") {
    const match = ICON_SOURCE.match(/Instagram: \{ kind: "cord", cord: \[([^\]]+)\], dot: "([^"]+)" \}/);
    if (!match) throw new Error("Missing Instagram cord definition");
    const cordPaths = [...match[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
    const dotStart = match[2].match(/M([\d.]+) ([\d.]+)a([\d.]+)/);
    const cx = dotStart ? Number(dotStart[1]) : 17.4;
    const cy = dotStart ? Number(dotStart[2]) + Number(dotStart[3]) : 8.1;
    const shape = `<g fill="none" stroke="black" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">${cordPaths.map((p) => `<path d="${p}"/>`).join("")}</g>
      <circle cx="${cx}" cy="${cy}" r="2.0" fill="white"/>
      <circle cx="${cx}" cy="${cy}" r="1.5" fill="black"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${-padUnits} ${-padUnits} ${view.width + padUnits * 2} ${view.height + padUnits * 2}">
      <rect x="${-padUnits}" y="${-padUnits}" width="${view.width + padUnits * 2}" height="${view.height + padUnits * 2}" fill="white"/>
      ${shape}
    </svg>`;
  }
  const escapeName = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = ICON_SOURCE.match(new RegExp(`${escapeName}: \\{ d: "([^"]+)"`));
  if (!match) throw new Error(`Missing path for ${name}`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${-padUnits} ${-padUnits} ${view.width + padUnits * 2} ${view.height + padUnits * 2}">
    <rect x="${-padUnits}" y="${-padUnits}" width="${view.width + padUnits * 2}" height="${view.height + padUnits * 2}" fill="white"/>
    <path d="${match[1]}" fill="black"/>
  </svg>`;
}

function labelMaskSvg(text, view, padUnits) {
  const width = Math.round(view.width * view.scale) + PAD * 2;
  const height = Math.round(view.height * view.scale) + PAD * 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${-padUnits} ${-padUnits} ${view.width + padUnits * 2} ${view.height + padUnits * 2}">
    <defs><style>@font-face{font-family:'Miranda Sans';font-weight:700;src:url(data:font/woff2;base64,${FONT_BASE64}) format('woff2')}</style></defs>
    <rect x="${-padUnits}" y="${-padUnits}" width="${view.width + padUnits * 2}" height="${view.height + padUnits * 2}" fill="white"/>
    <text x="21" y="7.05" text-anchor="middle" font-family="Miranda Sans" font-weight="800" font-size="7.4" letter-spacing="-0.148" fill="black">${text}</text>
  </svg>`;
}

async function loadMask(svg, view) {
  const width = Math.round(view.width * view.scale) + PAD * 2;
  const height = Math.round(view.height * view.scale) + PAD * 2;
  const { data, info } = await sharp(Buffer.from(svg))
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.width !== width || info.height !== height) {
    throw new Error(`Unexpected mask size ${info.width}x${info.height}, expected ${width}x${height}`);
  }
  const inside = new Uint8Array(width * height);
  for (let i = 0; i < inside.length; i++) {
    inside[i] = data[i] < 128 ? 1 : 0;
  }
  return { width, height, inside, scale: view.scale };
}

function edt1d(f, n, d, v, z) {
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

function computeField(mask) {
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

function makeContext(mask, field, recipe, view) {
  const padUnits = PAD / view.scale;
  const rng = createRng(recipe.seed * 7919 + 97);
  const insideAt = (x, y) => {
    const px = x * view.scale + PAD - 0.5;
    const py = y * view.scale + PAD - 0.5;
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
  const fieldAt = (x, y) => {
    if (recipe.field === "wave") {
      const angle = -0.14 + 0.1 * Math.sin((x - 12) * 0.18) + 0.07 * Math.cos((y - 12) * 0.2);
      return [Math.cos(angle), Math.sin(angle)];
    }
    if (recipe.field === "concentric") {
      let dx = -(y - 12);
      let dy = x - 12;
      const len = Math.hypot(dx, dy);
      if (len < 0.4) return [1, 0];
      return [dx / len, dy / len];
    }
    if (recipe.field === "radial") {
      const dx = x - 12;
      const dy = y - 12;
      const len = Math.hypot(dx, dy);
      if (len < 0.4) return [1, 0];
      return [dx / len, dy / len];
    }
    const px = Math.round(x * view.scale + PAD - 0.5);
    const py = Math.round(y * view.scale + PAD - 0.5);
    if (px < 1 || py < 1 || px >= mask.width - 1 || py >= mask.height - 1) return null;
    let bestX = 0;
    let bestY = 0;
    let bestMag = 0;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const idx = (py + oy) * mask.width + (px + ox);
        const fx = field.fieldX[idx];
        const fy = field.fieldY[idx];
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
  };
  return { mask, field, recipe, view, rng, padUnits, insideAt, fieldAt };
}

function traceDirection(ctx, startX, startY, startDirX, startDirY) {
  const { insideAt, fieldAt, view } = ctx;
  const pts = [[startX, startY]];
  let x = startX;
  let y = startY;
  let tx = startDirX;
  let ty = startDirY;
  let closed = false;
  const maxSteps = Math.ceil(140 / STEP);
  for (let i = 0; i < maxSteps; i++) {
    let nx = x + tx * STEP;
    let ny = y + ty * STEP;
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
      let ntx = tx * 0.62 + fx * 0.38;
      let nty = ty * 0.62 + fy * 0.38;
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

function traceStreamline(ctx, x, y) {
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

function markCoverage(ctx, pts, covered) {
  const { mask, recipe, view } = ctx;
  const radius = recipe.spacing * view.scale;
  const radiusCeil = Math.ceil(radius);
  const radiusSq = radius * radius;
  for (let i = 0; i < pts.length; i++) {
    const [ux, uy] = pts[i];
    const cx = ux * view.scale + PAD - 0.5;
    const cy = uy * view.scale + PAD - 0.5;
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

function polylineLengths(pts) {
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
  }
  return lengths;
}

function slicePolyline(pts, lengths, start, end) {
  const out = [];
  const at = (distance) => {
    if (distance <= 0) return pts[0];
    if (distance >= lengths[lengths.length - 1]) return pts[pts.length - 1];
    let i = 1;
    while (lengths[i] < distance) i++;
    const t = (distance - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
    return [
      pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
      pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t
    ];
  };
  out.push(at(start));
  for (let i = 1; i < pts.length - 1; i++) {
    if (lengths[i] > start && lengths[i] < end) out.push(pts[i]);
  }
  out.push(at(end));
  return out;
}

function simplify(pts, minDistance = 0.42) {
  if (pts.length <= 2) return pts;
  const out = [pts[0]];
  let last = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    if (Math.hypot(pts[i][0] - last[0], pts[i][1] - last[1]) >= minDistance) {
      out.push(pts[i]);
      last = pts[i];
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

function polylineAngle(pts) {
  let sx = 0;
  let sy = 0;
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    const len = Math.hypot(dx, dy) || 1;
    sx += dx / len;
    sy += dy / len;
  }
  return Math.atan2(sy, sx);
}

function toneInfo(ctx, pts, view) {
  const mid = pts[Math.floor(pts.length / 2)] ?? pts[0];
  const angle = polylineAngle(pts);
  const anisotropic = 0.5 + 0.5 * Math.cos(2 * (angle - LIGHT_STRAND_ANGLE));
  const nx = mid[0] / view.width;
  const ny = mid[1] / view.height;
  const spatial = Math.max(0, Math.min(1, 0.5 - (nx - 0.35) * 0.45 - (ny - 0.35) * 0.55));
  const jitter = (ctx.rng() - 0.5) * 0.12;
  const brightness = Math.max(0, Math.min(1, 0.23 + anisotropic * 0.5 + spatial * 0.22 + jitter));
  const index = Math.max(0, Math.min(TONES.length - 1, Math.round(brightness * (TONES.length - 1))));
  return { index, color: TONES[index] };
}

function emitStitches(ctx, streamlines) {
  const { recipe, view, rng } = ctx;
  const groups = TONES.map((color) => ({ color, coords: [] }));

  const addPolyline = (pts) => {
    if (pts.length < 2) return;
    const simplified = simplify(pts);
    const tone = toneInfo(ctx, simplified, view);
    const parts = [];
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

    if (recipe.style === "satin") {
      const trim = recipe.width * 0.5;
      if (total <= trim * 2 + 0.1) {
        const mid = streamline[Math.floor(streamline.length / 2)];
        const center = slicePolyline(streamline, lengths, Math.max(0, total / 2 - 0.06), Math.min(total, total / 2 + 0.06));
        addPolyline(center.length > 1 ? center : [mid, mid]);
        continue;
      }
      const trimmed = slicePolyline(streamline, lengths, trim, total - trim);
      addPolyline(trimmed);
      continue;
    }

    const width = recipe.width;
    const centerLen = Math.max(0.3, recipe.stitchLength - width);
    const stride = recipe.stitchLength + recipe.stitchGap;
    let start = -rng() * stride;
    while (start < total) {
      const end = start + centerLen;
      const a = Math.max(0, start);
      const b = Math.min(total, end);
      if (b - a >= 0.28) {
        addPolyline(slicePolyline(streamline, lengths, a, b));
      }
      start += stride;
    }
  }

  return groups
    .map((group) => ({ color: group.color, d: group.coords.join("") }))
    .filter((group) => group.d.length > 0);
}

function traceAll(ctx) {
  const { mask, recipe, view, insideAt, rng } = ctx;
  const covered = new Uint8Array(mask.width * mask.height);
  const streamlines = [];

  const addFrom = (x, y) => {
    const stream = traceStreamline(ctx, x, y);
    if (stream.length < 2) return false;
    markCoverage(ctx, stream, covered);
    streamlines.push(stream);
    return true;
  };

  const jitteredGrid = (spacing) => {
    const points = [];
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
    const idx = Math.round(y * view.scale + PAD - 0.5) * mask.width + Math.round(x * view.scale + PAD - 0.5);
    if (covered[idx]) continue;
    addFrom(x, y);
  }

  let guard = 0;
  while (guard < 20000) {
    guard++;
    let found = false;
    for (let py = PAD; py < mask.height - PAD; py++) {
      for (let px = PAD; px < mask.width - PAD; px++) {
        const idx = py * mask.width + px;
        if (!mask.inside[idx] || covered[idx]) continue;
        const x = (px - PAD + 0.5) / view.scale;
        const y = (py - PAD + 0.5) / view.scale;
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

function formatData(entries) {
  return Object.entries(entries)
    .map(([name, data]) => {
      const tones = data.tones
        .map((tone) => `      { color: "${tone.color}", d: ${JSON.stringify(tone.d)} }`)
        .join(",\n");
      return `  ${name}: {\n    width: ${data.width},\n    tones: [\n${tones}\n    ]\n  }`;
    })
    .join(",\n");
}

function iconBaseMarkup(name, fill, strokeWidth = 0) {
  const match = ICON_SOURCE.match(new RegExp(`${name}: \\{ d: "([^"]+)"`));
  if (match) {
    const stroke = strokeWidth > 0 ? ` stroke="${fill}" stroke-width="${strokeWidth}" stroke-linejoin="round"` : "";
    return `<path d="${match[1]}" fill="${fill}"${stroke}/>`;
  }
  const blockMatch = ICON_SOURCE.match(/Instagram: \{ kind: "cord", cord: \[([^\]]+)\], dot: "([^"]+)" \}/);
  if (!blockMatch) return "";
  const cords = [...blockMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const dot = blockMatch[2].match(/M([\d.]+) ([\d.]+)a([\d.]+)/);
  const cx = dot ? Number(dot[1]) : 17.4;
  const cy = dot ? Number(dot[2]) + Number(dot[3]) : 8.1;
  return `<g fill="none" stroke="${fill}" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round">${cords.map((d) => `<path d="${d}"/>`).join("")}</g><circle cx="${cx}" cy="${cy}" r="1.5" fill="${fill}"/>`;
}

function previewSvg(iconData, labelData) {
  const cell = 150;
  const cols = 6;
  const iconSize = 96;
  const labelWidth = 132;
  const items = [
    ...ICON_NAMES.map((name, i) => ({ name, data: iconData[name], x: i * cell + cell / 2, y: 85, size: iconSize, kind: "icon" })),
    ...LABELS.map((name, i) => ({ name, data: labelData[name], x: i * cell + cell / 2, y: 250, size: labelWidth, kind: "label" }))
  ];
  let body = "";
  for (const item of items) {
    const scale = item.kind === "icon" ? item.size / 24 : item.size / 42;
    const tx = item.kind === "icon" ? item.x - 12 * scale : item.x - 21 * scale;
    const ty = item.kind === "icon" ? item.y - 12 * scale : item.y - 4.6 * scale;
    const all = item.data.tones.map((tone) => tone.d).join("");
    const underlay = item.kind === "icon"
      ? iconBaseMarkup(item.name, "#b39d77", item.data.width * 0.7)
      : `<text x="21" y="7.05" text-anchor="middle" font-family="Miranda Sans" font-weight="800" font-size="7.4" letter-spacing="-0.148" fill="#b39d77" stroke="#b39d77" stroke-width="${item.data.width * 0.6}">${item.name}</text>`;
    body += `<g transform="translate(${tx},${ty}) scale(${scale})">
      ${underlay}
      <path d="${all}" fill="none" stroke="#5b4527" stroke-opacity="0.38" stroke-width="${item.data.width * 0.85}" stroke-linecap="round" stroke-linejoin="round" transform="translate(0.16 0.22)"/>
      ${item.data.tones.map((tone) => `<path d="${tone.d}" fill="none" stroke="${tone.color}" stroke-width="${item.data.width}" stroke-linecap="round" stroke-linejoin="round"/>`).join("")}
      <path d="${all}" fill="none" stroke="#fff7e4" stroke-opacity="0.65" stroke-width="${item.data.width * 0.34}" stroke-linecap="round" stroke-linejoin="round" transform="translate(-0.14 -0.19)"/>
    </g>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${cols * cell}" height="330">
    <defs><style>@font-face{font-family:'Miranda Sans';font-weight:700;src:url(data:font/woff2;base64,${FONT_BASE64}) format('woff2')}</style></defs>
    <rect width="100%" height="100%" fill="#a2693f"/>
    ${body}
  </svg>`;
}

async function main() {
  const iconData = {};
  for (const name of ICON_NAMES) {
    const view = VIEW.icons;
    const padUnits = PAD / view.scale;
    const mask = await loadMask(iconMaskSvg(name, view, padUnits), view);
    const field = computeField(mask);
    const recipe = RECIPES.icons[name];
    const ctx = makeContext(mask, field, recipe, view);
    const tones = traceAll(ctx);
    iconData[name] = { width: recipe.width, tones };
    const stitches = tones.reduce((sum, tone) => sum + (tone.d.match(/M/g)?.length ?? 0), 0);
    console.log(`${name}: ${stitches} stitches, ${tones.map((t) => t.d.length).reduce((a, b) => a + b, 0)} path chars`);
  }

  const labelData = {};
  for (const name of LABELS) {
    const view = VIEW.labels;
    const padUnits = PAD / view.scale;
    const mask = await loadMask(labelMaskSvg(name, view, padUnits), view);
    const field = computeField(mask);
    const recipe = { ...RECIPES.labels, seed: 100 + name.length * 17 + name.charCodeAt(0) };
    const ctx = makeContext(mask, field, recipe, view);
    const tones = traceAll(ctx);
    labelData[name] = { width: recipe.width, tones };
    const stitches = tones.reduce((sum, tone) => sum + (tone.d.match(/M/g)?.length ?? 0), 0);
    console.log(`${name} label: ${stitches} stitches, ${tones.map((t) => t.d.length).reduce((a, b) => a + b, 0)} path chars`);
  }

  const preview = previewSvg(iconData, labelData);
  const previewPath = process.env.EMBROIDERY_PREVIEW;
  if (previewPath) {
    await sharp(Buffer.from(preview)).png().toFile(previewPath);
  }

  const module = `// Generated by scripts/generate-embroidery.mjs. Do not edit by hand.
// Run \`pnpm generate:embroidery\` after changing contact icons or labels.
export type EmbroideryTone = { color: string; d: string };
export type EmbroideryStitches = { width: number; tones: EmbroideryTone[] };

export const ICON_STITCHES: Record<string, EmbroideryStitches> = {
${formatData(iconData)}
};

export const LABEL_STITCHES: Record<string, EmbroideryStitches> = {
${formatData(labelData)}
};
`;
  writeFileSync(path.join(ROOT, "src/lib/embroidery-stitches.ts"), module);
  console.log("Wrote src/lib/embroidery-stitches.ts");
}

await main();
