export type Point = [number, number];

export function polylineLengths(pts: readonly Point[]): number[] {
  const lengths = [0];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i][0] - pts[i - 1][0];
    const dy = pts[i][1] - pts[i - 1][1];
    lengths.push(lengths[i - 1] + Math.hypot(dx, dy));
  }
  return lengths;
}

export function slicePolyline(
  pts: readonly Point[],
  lengths: readonly number[],
  start: number,
  end: number
): Point[] {
  const out: Point[] = [];
  const at = (distance: number): Point => {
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

export function simplify(pts: readonly Point[], minDistance = 0.42): Point[] {
  if (pts.length <= 2) return pts.slice();
  const out: Point[] = [pts[0]];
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

export function polylineAngle(pts: readonly Point[]): number {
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
