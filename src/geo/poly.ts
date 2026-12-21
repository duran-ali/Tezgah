import pc, { type MultiPolygon, type Polygon } from 'polygon-clipping';
import { TAU } from '../sim/constants';

export type P = [number, number];
export type Ring = P[];
/** A flat region: outlines with holes (polygon-clipping format). */
export type Region = MultiPolygon;

export const region = (outer: Ring, ...holes: Ring[]): Region => [[outer, ...holes]];

export function circle(x: number, y: number, r: number, n = Math.max(24, Math.min(200, Math.ceil(r * 26)))): Ring {
  return Array.from({ length: n }, (_, i) => [x + r * Math.cos((i / n) * TAU), y + r * Math.sin((i / n) * TAU)] as P);
}
export const disc = (x: number, y: number, r: number, n?: number) => region(circle(x, y, r, n));

export function arc(x: number, y: number, r: number, a0: number, a1: number, n = Math.max(3, Math.ceil(Math.abs(a1 - a0) * Math.max(6, r * 4)))): Ring {
  return Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x + r * Math.cos(a), y + r * Math.sin(a)] as P; });
}

/** Stadium of radius r around the segment a-b. */
export function slot(a: P, b: P, r: number): Ring {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]);
  return [...arc(b[0], b[1], r, t - Math.PI / 2, t + Math.PI / 2, 16), ...arc(a[0], a[1], r, t + Math.PI / 2, t + 1.5 * Math.PI, 16)];
}

export const rect = (x0: number, y0: number, x1: number, y1: number): Ring => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Rounds each corner of a polygon. `radii` is one value or one per corner. */
export function round(pts: Ring, radii: number | number[], n = 8): Ring {
  const out: Ring = [];
  const N = pts.length;
  for (let i = 0; i < N; i++) {
    const p = pts[i]!, a = pts[(i + N - 1) % N]!, b = pts[(i + 1) % N]!;
    const R = typeof radii === 'number' ? radii : radii[i]!;
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]);
    const ua: P = [(a[0] - p[0]) / la, (a[1] - p[1]) / la], ub: P = [(b[0] - p[0]) / lb, (b[1] - p[1]) / lb];
    const half = Math.acos(Math.max(-1, Math.min(1, ua[0] * ub[0] + ua[1] * ub[1]))) / 2;
    if (R <= 0 || half > Math.PI / 2 - 0.02) { out.push(p); continue; }
    const t = Math.min(R / Math.tan(half), la * 0.49, lb * 0.49);
    const r = t * Math.tan(half);
    const bis = Math.hypot(ua[0] + ub[0], ua[1] + ub[1]);
    const c: P = [p[0] + ((ua[0] + ub[0]) / bis) * (r / Math.sin(half)), p[1] + ((ua[1] + ub[1]) / bis) * (r / Math.sin(half))];
    const a0 = Math.atan2(p[1] + ua[1] * t - c[1], p[0] + ua[0] * t - c[0]);
    let d = Math.atan2(p[1] + ub[1] * t - c[1], p[0] + ub[0] * t - c[0]) - a0;
    if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
    for (let k = 0; k <= n; k++) out.push([c[0] + r * Math.cos(a0 + (d * k) / n), c[1] + r * Math.sin(a0 + (d * k) / n)]);
  }
  return out;
}

/** Closed smooth curve through points (Catmull-Rom). */
export function smooth(pts: Ring, n = 8): Ring {
  const out: Ring = [];
  const N = pts.length;
  for (let i = 0; i < N; i++) {
    const [a, b, c, d] = [pts[(i + N - 1) % N]!, pts[i]!, pts[(i + 1) % N]!, pts[(i + 2) % N]!];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  return out;
}

/** Constant-width strip along an open path, e.g. a wire spring seen from above. */
export function stroke(path: Ring, w: number | ((t: number) => number)): Ring {
  const L: Ring = [], R: Ring = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!, b = path[Math.min(path.length - 1, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const h = (typeof w === 'number' ? w : w(i / (path.length - 1))) / 2;
    const nx = (-(b[1] - a[1]) / l) * h, ny = ((b[0] - a[0]) / l) * h;
    L.push([p[0] + nx, p[1] + ny]); R.push([p[0] - nx, p[1] - ny]);
  });
  return [...R, ...L.reverse()];
}

export const union = (a: Region | Ring, ...b: (Region | Ring)[]): Region => pc.union(asGeom(a), ...b.map(asGeom));
export const cut = (a: Region | Ring, ...b: (Region | Ring)[]): Region => (b.length ? pc.difference(asGeom(a), ...b.map(asGeom)) : asGeom(a));
export const clip = (a: Region | Ring, ...b: (Region | Ring)[]): Region => pc.intersection(asGeom(a), ...b.map(asGeom));
const asGeom = (r: Region | Ring): MultiPolygon => (typeof r[0]?.[0] === 'number' ? [[r as Ring]] : (r as MultiPolygon));

export const rotate = (r: Ring, a: number, cx = 0, cy = 0): Ring => {
  const c = Math.cos(a), s = Math.sin(a);
  return r.map(([x, y]) => [cx + (x - cx) * c - (y - cy) * s, cy + (x - cx) * s + (y - cy) * c]);
};
export const move = (r: Ring, dx: number, dy: number): Ring => r.map(([x, y]) => [x + dx, y + dy]);

const area = (r: Ring) => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;

/** Drops duplicate and collinear points; outer rings become counter-clockwise, holes clockwise. */
export function clean(poly: Polygon): Ring[] {
  return poly.map((ring, i) => {
    let r = (ring as Ring).filter((p, k, a) => { const q = a[(k + 1) % a.length]!; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 2e-3; });
    r = r.filter((p, k, a) => {
      const u = a[(k + a.length - 1) % a.length]!, v = a[(k + 1) % a.length]!;
      const cr = (p[0] - u[0]) * (v[1] - p[1]) - (p[1] - u[1]) * (v[0] - p[0]);
      return Math.abs(cr) > 1e-7;
    });
    if (area(r) > 0 !== (i === 0)) r = r.slice().reverse();
    return r;
  }).filter((r) => r.length > 2 && Math.abs(area(r)) > 1e-4);
}
