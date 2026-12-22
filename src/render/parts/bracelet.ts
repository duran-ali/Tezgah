import { Group, InstancedMesh, Matrix4, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import { DEG } from '../../sim/constants';
import { circle, cut, rect, region, round, union, type P, type Region, type Ring } from '../../geo/poly';
import { extrude, lathe, pack } from '../../geo/solid';
import { fuse } from '../fuse';
import { slots, type Materials } from '../materials';

export const PITCH = 5.1;
/** Links on the 12 o'clock half, which carries the clasp, and on the 6 o'clock half, which is pinned to it. */
export const LINKS = [12, 16] as const;
const GAP = 0.14;
/** Half widths across the bracelet, from the middle outwards: centre link, polished bar, outer link. */
const ROWS = { centre: [0, 3.0], bar: [3.14, 4.3], outer: [4.44, 10.4] } as const;
/** Half the thickness of the thickest row. */
export const HALF = 1.38;
/** Where the bracelet leaves the end link. */
export const START = { x: 25.1, z: 2.0 };
/** Narrower towards the clasp. */
const TAPER = (i: number) => 1 - 0.2 * Math.min(1, i / LINKS[0]);

/** The folded clasp: its length, how far the cover bulges, and how deep it is on the wrist side and on the outside, measured at its ends. */
export const CLASP = { long: 29, bulge: 1.0, inner: 1.5, outer: 2.05 };
const bulge = (t: number) => CLASP.bulge * (1 - (2 * t / CLASP.long - 1) ** 2);

/** Angle of every link of one half and of what follows the last one; positive bends towards the wrist (+z). */
export type Bend = number[];
/** Both halves: 12 o'clock, 6 o'clock. */
export type Bends = readonly [Bend, Bend];
export const between = (a: Bends, b: Bends, k: number): Bends => [0, 1].map((h) => a[h]!.map((v, i) => v + (b[h]![i]! - v) * k)) as unknown as Bends;
/** Open, curving gently back, so the case back of an upright watch stays in sight. */
export const OPEN = LINKS.map((n, half) => Array.from({ length: n + 1 }, (_, i) => (12 + 40 * (1 - Math.exp(-(i + (i === n && !half ? 2.4 : 0)) / 11))) * DEG)) as unknown as Bends;
/**
 * Lying down: each link sinks towards the surface as far as its joint allows and then rests on it. The stiff clasp comes to rest on whatever it meets first.
 * `surface` gives the height under the bracelet at a distance from the centre of the watch.
 */
export function lying(surface: (x: number) => number, dialUp: boolean): Bends {
  const s = dialUp ? -1 : 1;
  return LINKS.map((n, half) => {
    let x = START.x, h = s * START.z, a = 0;
    return Array.from({ length: n + 1 }, (_, i) => {
      // Aim a few links ahead, so the bracelet comes to rest without digging in. The clasp is thicker and lifts the last links.
      const deep = !half && i > n - 7 ? (dialUp ? CLASP.inner : CLASP.outer) : HALF;
      let want = Math.atan2(surface(x + PITCH / 2) + deep - h, 3 * PITCH);
      if (i === n && !half) {
        want = -Infinity;
        for (let t = 2; t <= CLASP.long; t++) want = Math.max(want, Math.atan2(surface(x + t) + (dialUp ? CLASP.inner - bulge(t) : CLASP.outer + bulge(t)) - h, t));
      }
      a += Math.max(-14 * DEG, Math.min(14 * DEG, want - a));
      x += Math.cos(a) * PITCH; h += Math.sin(a) * PITCH;
      return s * a;
    });
  }) as unknown as Bends;
}

/** A strip that follows the curve of the clasp, seen from the side: from x0 to x1, between two depths below the top of the cover. */
function strip(x0: number, x1: number, top: number, bottom: number, r: number): Ring {
  const n = 16, at = (i: number, d: number): P => { const x = x0 + ((x1 - x0) * i) / n; return [x, CLASP.outer - 0.55 + bulge(x) - d]; };
  const all = [...Array.from({ length: n + 1 }, (_, i) => at(i, bottom)), ...Array.from({ length: n + 1 }, (_, i) => at(n - i, top))];
  return round(all, all.map((_, i) => (i % (n + 1) === 0 || i % (n + 1) === n ? r : 0)), 5);
}
/** Extrudes a side view across the bracelet, from y0 to y1. */
const across = (side: Region, y0: number, y1: number, edge = 0.1) => extrude(side, y0, y1, { top: edge, bottom: edge }).rotateX(-Math.PI / 2);

/** Fold-over clasp, shut: a brushed cover with two push buttons and a safety catch, and the folding blades inside. It begins at the last joint. */
function clasp(M: Materials) {
  const g = new Group(), L = CLASP.long, W = 8.6, polished = slots(M.casePolished);
  // Side views have their flat ends left and right, so the walls are what one sees from above.
  const cover = slots(M.casePolished, M.casePolished, M.casePolished, M.linkBrushed), sides = slots(M.linkBrushed, M.linkBrushed, M.casePolished, M.casePolished);
  const put = (geo: BufferGeometry, mat: Material[]) => { const m = new Mesh(geo, pack(geo, mat)); m.castShadow = m.receiveShadow = true; g.add(m); };
  const drum = (x: number, h: number, r: number, y0: number, y1: number, mat = polished, edge = 0.12) => put(across(region(circle(x, h, r, 40)), y0, y1, edge), mat);
  put(across(region(strip(0.1, L, 0, 0.95, 0.4)), -W, W, 0.4), cover);
  const mid = L - 11, level = (x: number, d: number) => CLASP.outer - 0.55 + bulge(x) - d;
  for (const s of [1, -1]) {
    const wall = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
    put(across(region(strip(0.1, L, 0.8, 2.75, 0.5)), ...wall(W - 0.95, W - 0.02), 0.12), sides);
    drum(mid, level(mid, 1.6), 1.12, ...wall(W - 0.3, W + 0.75), polished, 0.22);
    // Holes for the fine adjustment.
    for (let i = 0; i < 4; i++) drum(3.4 + i * 2, level(3.4 + i * 2, 1.65), 0.36, ...wall(W - 0.2, W + 0.012), slots(M.hole), 0);
  }
  // Two blades folded on each other, each with a window; the inner one is shorter.
  const blade = (x0: number, x1: number, d: number, w: number, ww: number) => {
    const side = region(strip(x0, x1, d, d + 0.7, 0.3));
    put(across(side, ww, w, 0.15), polished); put(across(side, -w, -ww, 0.15), polished);
    for (const [a, b] of [[x0, x0 + 4], [x1 - 4, x1]] as const) put(across(region(strip(a, b, d, d + 0.7, 0.3)), -ww - 0.1, ww + 0.1, 0), polished);
  };
  blade(1.6, L - 1.2, 1.15, 7.2, 4.1); blade(3.4, L - 0.6, 2.0, 6.3, 3.2);
  drum(2.5, level(2.5, 2.1), 0.85, -7.2, 7.2);
  // The tube at the free end takes the spring bar of the other half.
  drum(L + 0.35, level(L, 1.9), 0.95, -5.6, 5.6); drum(L + 0.35, level(L, 1.9), 0.42, -5.62, 5.62, slots(M.hole), 0);
  // Safety catch: folds over the edge of the cover.
  put(across(region(strip(L - 8.5, L + 0.75, -0.55, 0.06, 0.28)), -4.6, 4.6, 0.2), cover);
  put(across(region(round(rect(L + 0.12, level(L, 1.0), L + 0.75, level(L, -0.4)), 0.2)), -4.6, 4.6, 0.2), polished);
  // The half centre link that belongs to the last joint.
  const c = ROWS.centre[1] * 0.8, half = extrude(region(round(rect(-PITCH / 2 + GAP / 2, -c, 0.6, c), 0.3)), -1.3, 1.3, { top: 0.36, bottom: 0.36 });
  put(half, slots(M.linkBrushed, M.linkBrushed, M.casePolished, M.casePolished));
  fuse(g); return g;
}
/** The end of the other half: a spring bar through the last centre link. */
function springBar(M: Materials) {
  const geo = lathe([[0, -6.6], [0.32, -6.6], [0.36, -5.7], [0.58, -5.6], [0.58, 5.6], [0.36, 5.7], [0.32, 6.6], [0, 6.6]], 24).rotateX(-Math.PI / 2), m = new Mesh(geo, M.casePolished);
  m.position.x = 1.1; m.castShadow = m.receiveShadow = true; const g = new Group(); g.add(m); return g;
}

/** Steel bracelet: brushed links with two slim polished bars, in two halves that hang on the lugs. It is laid open at the pin next to the clasp. */
export class Bracelet {
  readonly object = new Group();
  private readonly halves: Group[] = [];
  private readonly rows: { mesh: InstancedMesh; at: number }[][] = [[], []];
  /** What hangs on the last joint of each half. */
  private readonly ends: Group[] = [];

  constructor(M: Materials) {
    const L = PITCH - GAP;
    const block = (x0: number, x1: number, a: number, b: number, r: number): Region => region(round(rect(x0, a, x1, b), r));
    const pair = (x0: number, x1: number, [a, b]: readonly [number, number], r: number) => union(block(x0, x1, a, b, r), block(x0, x1, -b, -a, r));
    const brushed = slots(M.linkBrushed, M.linkBrushed, M.casePolished, M.casePolished), shiny = slots(M.casePolished), c = ROWS.centre[1], w = ROWS.outer[1];
    // The middle row sits half a link further on, as if riveted between the outer ones.
    const rows = ([
      [extrude(pair(-L / 2, L / 2, ROWS.outer, 0.35), -1.25, 1.25, { top: 0.32, bottom: 0.32 }), brushed, 0.5],
      [extrude(pair(-L / 2, L / 2, ROWS.bar, 0.3), -HALF, HALF, { top: 0.42, bottom: 0.42 }), shiny, 0.5],
      [extrude(block(-L / 2, L / 2, -c, c, 0.35), -1.3, 1.3, { top: 0.36, bottom: 0.36 }), brushed, 1],
    ] as [BufferGeometry, Material[], number][]).map(([geo, mat, at]) => [geo, pack(geo, mat), at] as const);
    // End links fill the space between the lugs and follow the case.
    const end = extrude(cut(round(rect(12, -w, START.x + 0.02, w), 0.3), circle(0, 0, 21.42, 220)), 0.55, 3.15, { top: 0.3, bottom: 0.3 });
    const tongue = extrude(block(START.x - 0.1, START.x + PITCH / 2 - GAP / 2, -c, c, 0.3), 0.75, 3.35, { top: 0.36, bottom: 0.36 });
    const caps = pack(end, brushed), tongues = pack(tongue, brushed);
    for (const [k, n] of LINKS.entries()) {
      const side = new Group(), half = new Group(); side.rotation.z = k * Math.PI; side.add(half); this.object.add(side); this.halves.push(half);
      // The last joint before the clasp has its half centre link on the clasp.
      for (const [geo, mat, at] of rows) { const mesh = new InstancedMesh(geo, mat, at === 1 && !k ? n - 1 : n); mesh.frustumCulled = false; this.rows[k]!.push({ mesh, at }); half.add(mesh); }
      half.add(new Mesh(end, caps), new Mesh(tongue, tongues));
      for (const m of half.children) m.castShadow = m.receiveShadow = true;
      const last = k ? springBar(M) : clasp(M); this.ends.push(last); half.add(last);
    }
    this.pose(OPEN);
  }

  get clasp(): Group { return this.ends[0]!; }
  pose(bends: Bends) {
    const m = new Matrix4();
    for (const [k, n] of LINKS.entries()) {
      const bend = bends[k]!, end = this.ends[k]!; let x = START.x, z = START.z;
      for (let i = 0; i < n; i++) {
        const a = bend[i]!, b = bend[i + 1]!;
        for (const { mesh, at } of this.rows[k]!) {
          if (i >= mesh.count) continue;
          // Row 1 lies on link i; the middle row bridges the joint between link i and the next.
          const px = x + Math.cos(a) * PITCH * at, pz = z + Math.sin(a) * PITCH * at;
          m.makeRotationY(-(at === 1 ? (a + b) / 2 : a)).scale(new Vector3(1, TAPER(i + at), 1)).setPosition(px, 0, pz);
          mesh.setMatrixAt(i, m);
        }
        x += Math.cos(a) * PITCH; z += Math.sin(a) * PITCH;
      }
      for (const { mesh } of this.rows[k]!) mesh.instanceMatrix.needsUpdate = true;
      end.position.set(x, 0, z); end.rotation.y = -(k ? (bend[n - 1]! + bend[n]!) / 2 : bend[n]!);
    }
  }
  /** Pulls both halves away from the case, in millimetres. */
  set apart(d: number) { for (const h of this.halves) h.position.x = d; }
}
