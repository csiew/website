import { createRng } from "../../rng.ts";
import type { StitchBorderOptions, StitchPaths } from "./types.ts";

type SamplePoint = { x: number; y: number; ang: number };
type LineSegment = { kind: "l"; len: number; ax: number; ay: number; tx: number; ty: number };
type ArcSegment = { kind: "a"; len: number; cx: number; cy: number; a0: number };
type Segment = LineSegment | ArcSegment;

const round = (n: number) => Math.round(n * 100) / 100;

export function buildStitchBorderPaths(options: StitchBorderOptions): StitchPaths | null {
  const {
    width: W,
    height: H,
    radius: hostRadius,
    inset,
    seed,
    threadWidth = 1.6,
    dash = 5,
    gap = 4
  } = options;
  if (W < 24 || H < 24) return null;
  const x0 = inset;
  const y0 = inset;
  const x1 = W - inset;
  const y1 = H - inset;
  if (x1 - x0 < 10 || y1 - y0 < 10) return null;
  const rr = Math.max(0.5, Math.min(Math.max(0.5, hostRadius - inset), (x1 - x0) / 2, (y1 - y0) / 2));
  const segs: Segment[] = [];
  const addLine = (ax: number, ay: number, bx: number, by: number) => {
    const len = Math.hypot(bx - ax, by - ay);
    segs.push({ kind: "l", len, ax, ay, tx: (bx - ax) / len, ty: (by - ay) / len });
  };
  const addArc = (cx: number, cy: number, a0: number) => {
    segs.push({ kind: "a", len: (Math.PI / 2) * rr, cx, cy, a0 });
  };
  addLine(x0 + rr, y0, x1 - rr, y0);
  addArc(x1 - rr, y0 + rr, -Math.PI / 2);
  addLine(x1, y0 + rr, x1, y1 - rr);
  addArc(x1 - rr, y1 - rr, 0);
  addLine(x1 - rr, y1, x0 + rr, y1);
  addArc(x0 + rr, y1 - rr, Math.PI / 2);
  addLine(x0, y1 - rr, x0, y0 + rr);
  addArc(x0 + rr, y0 + rr, Math.PI);
  const total = segs.reduce((sum, seg) => sum + seg.len, 0);
  if (total < 40) return null;
  const sample = (s: number): SamplePoint => {
    s = ((s % total) + total) % total;
    for (const seg of segs) {
      if (s > seg.len) {
        s -= seg.len;
        continue;
      }
      if (seg.kind === "l") {
        return { x: seg.ax + seg.tx * s, y: seg.ay + seg.ty * s, ang: Math.atan2(seg.ty, seg.tx) };
      }
      const a = seg.a0 + s / rr;
      return { x: seg.cx + Math.cos(a) * rr, y: seg.cy + Math.sin(a) * rr, ang: a + Math.PI / 2 };
    }
    const seg = segs[0];
    if (seg.kind === "l") {
      return { x: seg.ax, y: seg.ay, ang: 0 };
    }
    return { x: seg.cx, y: seg.cy, ang: 0 };
  };
  const n = Math.max(8, Math.round(total / (dash + gap)));
  const period = total / n;
  const baseLen = period * (dash / (dash + gap));
  const start = ((seed * 0.37) % 1) * period;
  const rand = createRng(seed * 7919 + 17);
  const out = {
    base: [] as string[],
    hl: [] as string[],
    holes: [] as string[],
    dimple: [] as string[],
    speck: [] as string[],
    puckerD: [] as string[],
    puckerL: [] as string[]
  };
  const seg = (arr: string[], ax: number, ay: number, bx: number, by: number) =>
    arr.push(`M${round(ax)} ${round(ay)}L${round(bx)} ${round(by)}`);
  const dot = (arr: string[], x: number, y: number) => arr.push(`M${round(x)} ${round(y)}h0.01`);
  for (let i = 0; i < n; i++) {
    const p = sample(start + (i + 0.5) * period);
    const len = Math.min(period - 1.2, Math.max(2.4, baseLen + (rand() * 2 - 1) * 0.5));
    const ang = p.ang + (rand() * 2 - 1) * ((2 * Math.PI) / 180);
    const dx = Math.cos(ang);
    const dy = Math.sin(ang);
    const half = Math.max(0.2, (len - threadWidth) / 2);
    const ax = p.x - dx * half;
    const ay = p.y - dy * half;
    const bx = p.x + dx * half;
    const by = p.y + dy * half;
    seg(out.base, ax, ay, bx, by);
    const hh = Math.max(0.05, half - 0.35);
    seg(out.hl, p.x - dx * hh, p.y - dy * hh, p.x + dx * hh, p.y + dy * hh);
    const hx1 = ax - dx * 0.35;
    const hy1 = ay - dy * 0.35;
    const hx2 = bx + dx * 0.35;
    const hy2 = by + dy * 0.35;
    dot(out.holes, hx1, hy1);
    dot(out.holes, hx2, hy2);
    dot(out.dimple, hx1, hy1);
    dot(out.dimple, hx2, hy2);
    // Subtle alternating puckering in the gap between stitches.
    const gapPoint = sample(start + i * period);
    const side = (i + seed) % 2 === 0 ? 1 : -1;
    const gx = Math.cos(gapPoint.ang);
    const gy = Math.sin(gapPoint.ang);
    const nx = -gy * 0.8 * side;
    const ny = gx * 0.8 * side;
    const dir = (i + seed) % 2 === 0 ? out.puckerD : out.puckerL;
    seg(
      dir,
      gapPoint.x + nx - gx * 0.55,
      gapPoint.y + ny - gy * 0.55,
      gapPoint.x + nx + gx * 0.55,
      gapPoint.y + ny + gy * 0.55
    );
    // Tiny warm speckles where the waxed thread catches light.
    const count = rand() < 0.7 ? 2 : 1;
    for (let k = 0; k < count; k++) {
      const along = (rand() * 2 - 1) * 0.42 * half;
      dot(
        out.speck,
        p.x + dx * along - 0.18 + (rand() * 2 - 1) * 0.1,
        p.y + dy * along - 0.22 + (rand() * 2 - 1) * 0.1
      );
    }
  }
  const join = (arr: string[]) => arr.join("");
  return {
    dimples: join(out.dimple),
    "pucker-dark": join(out.puckerD),
    "pucker-light": join(out.puckerL),
    shadow: join(out.base),
    holes: join(out.holes),
    base: join(out.base),
    speckles: join(out.speck),
    highlight: join(out.hl)
  };
}
