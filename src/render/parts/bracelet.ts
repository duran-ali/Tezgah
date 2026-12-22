import { Group, InstancedMesh, Matrix4, Mesh, type BufferGeometry, type Material } from 'three';
import { DEG } from '../../sim/constants';
import { circle, cut, rect, region, round, union, type Region } from '../../geo/poly';
import { extrude } from '../../geo/solid';
import { slots, type Materials } from '../materials';

/** Steel bracelet of the welcome watch: brushed links with two slim polished bars, lying open so the case back stays in sight. */
const LINKS = 24, PITCH = 5.1, GAP = 0.14;
/** Half widths across the bracelet, from the middle outwards: centre link, polished bar, outer link. */
const ROWS = { centre: [0, 3.0], bar: [3.14, 4.3], outer: [4.44, 10.4] } as const;
/** Where the bracelet leaves the end link, and how it bends away towards the wrist. */
const START = { x: 25.1, z: 2.0 }, BEND = (i: number) => (13 + 62 * (1 - Math.exp(-i / 11))) * DEG;
/** Narrower towards the clasp. */
const TAPER = (i: number) => 1 - 0.2 * Math.min(1, i / 16);

export function bracelet(M: Materials): Group {
  const g = new Group(), L = PITCH - GAP;
  const block = (x0: number, x1: number, a: number, b: number, r: number): Region => region(round(rect(x0, a, x1, b), r));
  const pair = (x0: number, x1: number, [a, b]: readonly [number, number], r: number) => union(block(x0, x1, a, b, r), block(x0, x1, -b, -a, r));
  const brushed = slots(M.linkBrushed, M.linkBrushed, M.casePolished, M.casePolished), shiny = slots(M.casePolished);
  // The middle row sits half a link further on, as if riveted between the outer ones.
  const rows: [BufferGeometry, Material[]][] = [
    [extrude(pair(-L / 2, L / 2, ROWS.outer, 0.35), -1.25, 1.25, { top: 0.32, bottom: 0.32 }), brushed],
    [extrude(pair(-L / 2, L / 2, ROWS.bar, 0.3), -1.38, 1.38, { top: 0.42, bottom: 0.42 }), shiny],
    [extrude(block(-L / 2, L / 2, -ROWS.centre[1], ROWS.centre[1], 0.35), -1.3, 1.3, { top: 0.36, bottom: 0.36 }), brushed],
  ];
  const place = (at: number): Matrix4 => {
    let x = START.x, z = START.z;
    const whole = Math.floor(at), step = (n: number, k: number) => { x += Math.cos(BEND(n)) * PITCH * k; z += Math.sin(BEND(n)) * PITCH * k; };
    for (let n = 0; n < whole; n++) step(n, 1);
    step(whole, at - whole);
    return new Matrix4().makeTranslation(x, 0, z).multiply(new Matrix4().makeRotationY(-BEND(at - 0.5))).multiply(new Matrix4().makeScale(1, TAPER(at), 1));
  };
  rows.forEach(([geo, mat], r) => {
    const mesh = new InstancedMesh(geo, mat, LINKS * 2);
    for (const [s, side] of [1, -1].entries()) for (let i = 0; i < LINKS; i++) {
      // Half a turn about z puts the same links on the 6 o'clock side.
      const m = place(i + (r === 2 ? 1 : 0.5));
      mesh.setMatrixAt(s * LINKS + i, side === 1 ? m : new Matrix4().makeRotationZ(Math.PI).multiply(m));
    }
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    g.add(mesh);
  });
  // End links fill the space between the lugs and follow the case.
  const [, w] = ROWS.outer;
  const end = cut(round(rect(12, -w, START.x + 0.02, w), 0.3), circle(0, 0, 21.42, 220));
  for (const turn of [0, Math.PI]) {
    const e = new Group(); e.rotation.z = turn; g.add(e);
    const mesh = new Mesh(extrude(end, 0.55, 3.15, { top: 0.3, bottom: 0.3 }), brushed);
    mesh.castShadow = mesh.receiveShadow = true; e.add(mesh);
    const tongue = new Mesh(extrude(block(START.x - 0.1, START.x + PITCH / 2 - GAP / 2, -ROWS.centre[1], ROWS.centre[1], 0.3), 0.75, 3.35, { top: 0.36, bottom: 0.36 }), brushed);
    tongue.castShadow = tongue.receiveShadow = true; e.add(tongue);
  }
  return g;
}
