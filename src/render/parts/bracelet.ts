import { Group, InstancedMesh, Matrix4, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import { DEG } from '../../sim/constants';
import { circle, cut, rect, region, round, union, type Region } from '../../geo/poly';
import { extrude, pack } from '../../geo/solid';
import { slots, type Materials } from '../materials';

export const LINKS = 24, PITCH = 5.1;
const GAP = 0.14;
/** Half widths across the bracelet, from the middle outwards: centre link, polished bar, outer link. */
const ROWS = { centre: [0, 3.0], bar: [3.14, 4.3], outer: [4.44, 10.4] } as const;
/** Half the thickness of the thickest row. */
export const HALF = 1.38;
/** Where the bracelet leaves the end link. */
export const START = { x: 25.1, z: 2.0 };
/** Narrower towards the clasp. */
const TAPER = (i: number) => 1 - 0.2 * Math.min(1, i / 16);

/** Angle of every link; positive bends towards the wrist (+z). */
export type Bend = number[];
/** Open, curving gently back, so the case back of an upright watch stays in sight. */
export const OPEN: Bend = Array.from({ length: LINKS + 1 }, (_, i) => (13 + 62 * (1 - Math.exp(-i / 11))) * DEG);
/**
 * Lying down: each link sinks towards the surface as far as its joint allows and then rests on it.
 * `surface` gives the height under the bracelet at a distance from the centre of the watch.
 */
export function lying(surface: (x: number) => number, dialUp: boolean): Bend {
  const s = dialUp ? -1 : 1;
  let x = START.x, h = s * START.z, a = 0;
  return Array.from({ length: LINKS + 1 }, () => {
    // Aim a few links ahead, so the bracelet comes to rest without digging in.
    const want = Math.atan2(surface(x + PITCH / 2) + HALF - h, 3 * PITCH);
    a += Math.max(-14 * DEG, Math.min(14 * DEG, want - a));
    x += Math.cos(a) * PITCH; h += Math.sin(a) * PITCH;
    return s * a;
  });
}
export const between = (a: Bend, b: Bend, k: number): Bend => a.map((v, i) => v + (b[i]! - v) * k);

/** Steel bracelet: brushed links with two slim polished bars, in two halves that hang on the lugs. */
export class Bracelet {
  readonly object = new Group();
  private readonly halves: Group[] = [];
  private readonly rows: { mesh: InstancedMesh; at: number }[] = [];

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
    const ends = pack(end, brushed), tongues = pack(tongue, brushed);
    for (const turn of [0, Math.PI]) {
      const side = new Group(), half = new Group(); side.rotation.z = turn; side.add(half); this.object.add(side); this.halves.push(half);
      for (const [geo, mat, at] of rows) { const mesh = new InstancedMesh(geo, mat, LINKS); mesh.frustumCulled = false; this.rows.push({ mesh, at }); half.add(mesh); }
      half.add(new Mesh(end, ends), new Mesh(tongue, tongues));
      for (const m of half.children) m.castShadow = m.receiveShadow = true;
    }
    this.pose(OPEN);
  }

  pose(bend: Bend) {
    const m = new Matrix4();
    for (const { mesh, at } of this.rows) {
      let x = START.x, z = START.z;
      for (let i = 0; i < LINKS; i++) {
        const a = bend[i]!, b = bend[i + 1]!;
        // Row 1 lies on link i; the middle row bridges the joint between link i and the next.
        const px = x + Math.cos(a) * PITCH * at, pz = z + Math.sin(a) * PITCH * at;
        m.makeRotationY(-(at === 1 ? (a + b) / 2 : a)).scale(new Vector3(1, TAPER(i + at), 1)).setPosition(px, 0, pz);
        mesh.setMatrixAt(i, m);
        x += Math.cos(a) * PITCH; z += Math.sin(a) * PITCH;
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  /** Pulls both halves away from the case, in millimetres. */
  set apart(d: number) { for (const h of this.halves) h.position.x = d; }
}
