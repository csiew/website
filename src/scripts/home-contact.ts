import { createRng } from "../lib/rng";

type SamplePoint = { x: number; y: number; ang: number };
type LineSegment = { kind: "l"; len: number; ax: number; ay: number; tx: number; ty: number };
type ArcSegment = { kind: "a"; len: number; cx: number; cy: number; a0: number };
type Segment = LineSegment | ArcSegment;

const round = (n: number) => Math.round(n * 100) / 100;

function drawStitches() {
  const svgs = [...document.querySelectorAll<SVGSVGElement>("[data-stitch]")];
  if (svgs.length === 0) return;
  const THREAD = 1.6;
  const DASH = 5;
  const GAP = 4;

  function build(svg: SVGSVGElement) {
    const host = svg.parentElement;
    if (!host) return;
    const W = host.clientWidth;
    const H = host.clientHeight;
    if (W < 24 || H < 24) return;
    const inset = parseFloat(svg.dataset.inset || "8");
    const seed = parseInt(svg.dataset.seed || "1", 10);
    const hostRadius = parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0;
    const x0 = inset;
    const y0 = inset;
    const x1 = W - inset;
    const y1 = H - inset;
    if (x1 - x0 < 10 || y1 - y0 < 10) return;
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
    if (total < 40) return;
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
    const n = Math.max(8, Math.round(total / (DASH + GAP)));
    const period = total / n;
    const baseLen = period * (DASH / (DASH + GAP));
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
      const ang = p.ang + (rand() * 2 - 1) * (2 * Math.PI / 180);
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      const half = Math.max(0.2, (len - THREAD) / 2);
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
      const gap = sample(start + i * period);
      const side = (i + seed) % 2 === 0 ? 1 : -1;
      const gx = Math.cos(gap.ang);
      const gy = Math.sin(gap.ang);
      const nx = -gy * 0.8 * side;
      const ny = gx * 0.8 * side;
      const dir = (i + seed) % 2 === 0 ? out.puckerD : out.puckerL;
      seg(dir, gap.x + nx - gx * 0.55, gap.y + ny - gy * 0.55, gap.x + nx + gx * 0.55, gap.y + ny + gy * 0.55);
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
    svg.setAttribute("viewBox", `0 0 ${round(W)} ${round(H)}`);
    const set = (sel: string, arr: string[]) => {
      const el = svg.querySelector<SVGPathElement>(sel);
      if (el) el.setAttribute("d", join(arr));
    };
    set(".stitch-dimples", out.dimple);
    set(".stitch-pucker-dark", out.puckerD);
    set(".stitch-pucker-light", out.puckerL);
    set(".stitch-shadow", out.base);
    set(".stitch-holes", out.holes);
    set(".stitch-base", out.base);
    set(".stitch-speckles", out.speck);
    set(".stitch-highlight", out.hl);
  }

  const run = () => svgs.forEach(build);
  run();
  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const svg = svgs.find((el) => el.parentElement === entry.target);
        if (svg) build(svg);
      }
    });
    svgs.forEach((svg) => svg.parentElement && ro.observe(svg.parentElement));
  } else {
    window.addEventListener("resize", run);
  }
  if (document.fonts?.ready) document.fonts.ready.then(run).catch(() => {});
}

function drawCordWraps() {
  document.querySelectorAll<SVGGElement>("[data-cord-wrap]").forEach((group) => {
    const svg = group.closest("svg");
    if (!svg) return;
    const paths = [...svg.querySelectorAll<SVGPathElement>("[data-cord-path]")];
    const shadow: string[] = [];
    const light: string[] = [];
    for (const path of paths) {
      const len = path.getTotalLength();
      if (!len) continue;
      const count = Math.max(3, Math.round(len / 0.95));
      const step = len / count;
      for (let i = 0; i < count; i++) {
        const s = (i + 0.5) * step;
        const p = path.getPointAtLength(s);
        const pa = path.getPointAtLength(Math.max(0, s - 0.2));
        const pb = path.getPointAtLength(Math.min(len, s + 0.2));
        let tx = pb.x - pa.x;
        let ty = pb.y - pa.y;
        const tl = Math.hypot(tx, ty) || 1;
        tx /= tl;
        ty /= tl;
        let rx = -ty + tx * 1.2;
        let ry = tx + ty * 1.2;
        const rl = Math.hypot(rx, ry) || 1;
        rx /= rl;
        ry /= rl;
        const half = 2.1;
        const sx = tx * 0.2;
        const sy = ty * 0.2;
        shadow.push(`M${round(p.x - rx * half + sx)} ${round(p.y - ry * half + sy)}L${round(p.x + rx * half + sx)} ${round(p.y + ry * half + sy)}`);
        light.push(`M${round(p.x - rx * half - sx)} ${round(p.y - ry * half - sy)}L${round(p.x + rx * half - sx)} ${round(p.y + ry * half - sy)}`);
      }
    }
    const sEl = group.querySelector<SVGPathElement>(".cord-wrap-shadow");
    const lEl = group.querySelector<SVGPathElement>(".cord-wrap-light");
    if (sEl) sEl.setAttribute("d", shadow.join(""));
    if (lEl) lEl.setAttribute("d", light.join(""));
  });
}

drawStitches();
drawCordWraps();
