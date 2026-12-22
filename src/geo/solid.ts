import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three';
import { TAU } from '../sim/constants';
import { clean, type P, type Region, type Ring } from './poly';

/** Material slots of an extruded solid. */
export const FACE = { top: 0, bottom: 1, bevel: 2, wall: 3 } as const;

class Builder {
  pos: number[][] = [[], [], [], []];
  nor: number[][] = [[], [], [], []];
  uv: number[][] = [[], [], [], []];
  v(g: number, p: number[], n: number[], u: number, w: number) {
    this.pos[g]!.push(p[0]!, p[1]!, p[2]!); this.nor[g]!.push(n[0]!, n[1]!, n[2]!); this.uv[g]!.push(u, w);
  }
  quad(g: number, a: V, b: V, c: V, d: V) { for (const q of [a, b, c, a, c, d]) this.v(g, q.p, q.n, q.u, q.w); }
  build() {
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(new Float32Array(this.pos.flat()), 3));
    geo.setAttribute('normal', new BufferAttribute(new Float32Array(this.nor.flat()), 3));
    geo.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv.flat()), 2));
    let start = 0;
    this.pos.forEach((p, i) => { const n = p.length / 3; if (n) geo.addGroup(start, n, i); start += n; });
    return geo;
  }
}
interface V { p: number[]; n: number[]; u: number; w: number }

const ringArea = (r: Ring) => r.reduce((t, c, i) => { const e = r[(i + 1) % r.length]!; return t + (c[0] * e[1] - e[0] * c[1]) / 2; }, 0);
/**
 * Triangles over an outline with holes. Ear clipping sometimes closes a hole, depending on which point is leftmost.
 * The area gives that away, so the shape is turned a little and tried again.
 */
export function triangulate(rings: Ring[]): number[][] {
  const flat = rings.flat(), want = rings.reduce((t, r) => t + ringArea(r), 0);
  let best: number[][] = [], miss = Infinity;
  for (const a of [0, 0.37, 1.13, 1.91, 2.77, 3.61, 4.49, 5.51]) {
    const c = Math.cos(a), s = Math.sin(a), v = rings.map((r) => r.map(([x, y]) => new Vector2(x * c - y * s, x * s + y * c)));
    const tris = ShapeUtils.triangulateShape(v[0]!, v.slice(1));
    const off = Math.abs(want - tris.reduce((t, k) => t + Math.abs(ringArea(k.map((i) => flat[i]!) as Ring)), 0));
    if (off < miss) { miss = off; best = tris; }
    if (off < 1e-3 * want) break;
  }
  return best;
}

export interface ExtrudeOptions { top?: number; bottom?: number; crease?: number }

/** Extrudes a region from z0 to z1 with separate chamfers (mm), so bevels can be polished on their own. */
export function extrude(reg: Region, z0: number, z1: number, { top = 0.05, bottom = 0, crease = 0.6 }: ExtrudeOptions = {}) {
  const b = new Builder();
  for (const poly of reg) {
    const rings = clean(poly);
    if (!rings.length) continue;
    const info = rings.map((r) => ringNormals(r, crease));
    for (const [z, d, up] of [[z1, top, true], [z0, bottom, false]] as const) {
      const pts = info.map((k) => k.ring.map((p, i) => [p[0] - k.mitre[i]![0] * d, p[1] - k.mitre[i]![1] * d] as P));
      const tris = triangulate(pts);
      const flat = pts.flat();
      const n = [0, 0, up ? 1 : -1];
      for (const t of tris) for (const i of up ? t : [t[0]!, t[2]!, t[1]!]) { const p = flat[i!]!; b.v(up ? FACE.top : FACE.bottom, [p[0], p[1], z], n, p[0], p[1]); }
    }
    for (const k of info) {
      const N = k.ring.length;
      let len = 0;
      for (let i = 0; i < N; i++) {
        const j = (i + 1) % N, p = k.ring[i]!, q = k.ring[j]!;
        const [na, nb] = k.edge[i]!;
        const [ma, mb] = [k.mitre[i]!, k.mitre[j]!];
        const l2 = len + Math.hypot(q[0] - p[0], q[1] - p[1]);
        const w0 = z0 + bottom, w1 = z1 - top;
        const V = (pt: P, m: P, d: number, z: number, nn: P, nz: number, u: number): V => {
          const s = 1 / Math.hypot(1, nz);
          return { p: [pt[0] - m[0] * d, pt[1] - m[1] * d, z], n: [nn[0] * s, nn[1] * s, nz * s], u, w: z };
        };
        b.quad(FACE.wall, V(p, ma, 0, w0, na, 0, len), V(q, mb, 0, w0, nb, 0, l2), V(q, mb, 0, w1, nb, 0, l2), V(p, ma, 0, w1, na, 0, len));
        if (top) b.quad(FACE.bevel, V(p, ma, 0, w1, na, 1, len), V(q, mb, 0, w1, nb, 1, l2), V(q, mb, top, z1, nb, 1, l2), V(p, ma, top, z1, na, 1, len));
        if (bottom) b.quad(FACE.bevel, V(p, ma, bottom, z0, na, -1, len), V(q, mb, bottom, z0, nb, -1, l2), V(q, mb, 0, w0, nb, -1, l2), V(p, ma, 0, w0, na, -1, len));
        len = l2;
      }
    }
  }
  return b.build();
}

function ringNormals(ring: Ring, crease: number) {
  const N = ring.length;
  const en = ring.map((p, i) => { const q = ring[(i + 1) % N]!; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] as P; });
  const mitre: P[] = [], vn: (P | null)[] = [];
  for (let i = 0; i < N; i++) {
    const a = en[(i + N - 1) % N]!, c = en[i]!;
    const x = a[0] + c[0], y = a[1] + c[1], l = Math.hypot(x, y) || 1;
    const dot = a[0] * c[0] + a[1] * c[1];
    const s = Math.min(2, 1 / Math.sqrt(Math.max(0.05, (1 + dot) / 2)));
    mitre.push([(x / l) * s, (y / l) * s]);
    vn.push(dot > Math.cos(crease) ? [x / l, y / l] : null);
  }
  const edge = en.map((n, i) => [vn[i] ?? n, vn[(i + 1) % N] ?? n] as [P, P]);
  return { ring, mitre, edge };
}

/** Revolves an [r, z] profile around z. Profile runs so that the outside is on its right-hand side (upwards on the outer wall). */
export function lathe(profile: P[], n = 48, crease = 0.5) {
  const b = new Builder();
  const pr = profile.filter((p, i) => !i || Math.hypot(p[0] - profile[i - 1]![0], p[1] - profile[i - 1]![1]) > 1e-6);
  const en = pr.slice(1).map((q, i) => { const p = pr[i]!; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[1] - p[1]) / l, -(q[0] - p[0]) / l] as P; });
  const at = (i: number, e: number): P => {
    const o = en[i === e ? e - 1 : e + 1];
    const m = en[e]!;
    if (!o || o[0] * m[0] + o[1] * m[1] < Math.cos(crease)) return m;
    const x = o[0] + m[0], y = o[1] + m[1], l = Math.hypot(x, y);
    return [x / l, y / l];
  };
  let len = 0;
  for (let e = 0; e < en.length; e++) {
    const p = pr[e]!, q = pr[e + 1]!, np = at(e, e), nq = at(e + 1, e);
    const flat = Math.abs(en[e]![1]) > 0.98;
    const g = flat ? (en[e]![1] > 0 ? FACE.top : FACE.bottom) : FACE.wall;
    const l2 = len + Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, c = ((k + 1) / n) * TAU;
      const V = (t: P, nn: P, th: number, l: number): V => {
        const cx = Math.cos(th), sy = Math.sin(th);
        const uv = flat ? [t[0] * cx, t[0] * sy] : [th * Math.max(p[0], q[0]), l];
        return { p: [t[0] * cx, t[0] * sy, t[1]], n: [nn[0] * cx, nn[0] * sy, nn[1]], u: uv[0]!, w: uv[1]! };
      };
      if (p[0] > 1e-6 && q[0] > 1e-6) b.quad(g, V(p, np, a, len), V(p, np, c, len), V(q, nq, c, l2), V(q, nq, a, l2));
      else for (const t of p[0] > 1e-6 ? [V(p, np, a, len), V(p, np, c, len), V(q, nq, a, l2)] : [V(p, np, a, len), V(q, nq, c, l2), V(q, nq, a, l2)]) b.v(g, t.p, t.n, t.u, t.w);
    }
    len = l2;
  }
  return b.build();
}

/** Solid turned part from stacked [radius, z] steps, closed on the axis, with small chamfers. */
export function turned(steps: P[], bevel = 0.03, n = 48) {
  const z0 = steps[0]![1];
  const out: P[] = [[0, z0]];
  for (let i = 0; i + 1 < steps.length; i++) {
    const [r, za] = steps[i]!, zb = steps[i + 1]![1];
    const c = Math.min(bevel, r * 0.4, (zb - za) * 0.4);
    const below = i ? steps[i - 1]![0] : 0, above = i + 2 < steps.length ? steps[i + 1]![0] : 0;
    if (r > below) out.push([r - c, za], [r, za + c]); else out.push([r, za]);
    if (r > above) out.push([r, zb - c], [r - c, zb]); else out.push([r, zb]);
  }
  out.push([0, steps.at(-1)![1]]);
  return lathe(out, n);
}

/**
 * Roof-shaped bar along x for faceted hands and hour markers, facing -z.
 * profile: [x, half width]; edges stand `edge` high and the ridge `ridge` high above z.
 */
export function faceted(profile: P[], z: number, edge: number, ridge: number) {
  const b = new Builder();
  const tri = (a: number[], c: number[], d: number[]) => {
    const u = [c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!], v = [d[0]! - a[0]!, d[1]! - a[1]!, d[2]! - a[2]!];
    const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    const l = Math.hypot(...n); if (l < 1e-9) return;
    for (const p of [a, c, d]) b.v(FACE.bevel, p, n.map((k) => k / l), p[0]!, p[1]!);
  };
  const quad = (a: number[], c: number[], d: number[], e: number[]) => { tri(a, c, d); tri(a, d, e); };
  const N = profile.length;
  const pt = (i: number, s: number, h: number) => [profile[i]![0], s * profile[i]![1], z - h];
  for (let i = 0; i + 1 < N; i++) {
    const j = i + 1;
    const top = (k: number) => (profile[k]![1] < 1e-3 ? edge : ridge);
    quad(pt(i, 0, top(i)), pt(i, 1, edge), pt(j, 1, edge), pt(j, 0, top(j)));
    quad(pt(i, -1, edge), pt(i, 0, top(i)), pt(j, 0, top(j)), pt(j, -1, edge));
    quad(pt(i, 1, edge), pt(i, 1, 0), pt(j, 1, 0), pt(j, 1, edge));
    quad(pt(i, -1, 0), pt(i, -1, edge), pt(j, -1, edge), pt(j, -1, 0));
    quad(pt(i, 1, 0), pt(i, -1, 0), pt(j, -1, 0), pt(j, 1, 0));
  }
  for (const [i, s] of [[0, 1], [N - 1, -1]] as const) {
    if (profile[i]![1] < 1e-3) continue;
    const q = [pt(i, s, 0), pt(i, s, edge), pt(i, 0, ridge), pt(i, -s, edge), pt(i, -s, 0)];
    for (let k = 1; k < 4; k++) tri(q[0]!, q[k]!, q[k + 1]!);
  }
  return b.build();
}

export function signedVolume(g: BufferGeometry) {
  const p = g.getAttribute('position').array;
  let v = 0;
  for (let i = 0; i < p.length; i += 9) {
    const [ax, ay, az, bx, by, bz, cx, cy, cz] = Array.from(p.slice(i, i + 9)) as [number, number, number, number, number, number, number, number, number];
    v += (ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx)) / 6;
  }
  return v;
}
