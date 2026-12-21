import { Group, Vector3 } from 'three';
import { AXES, type Vec2 } from '../../sim/constants';
import { circle, clip, cut, disc, rect, region, round, slot, stroke, union, type P, type Region } from '../../geo/poly';
import { extrude, lathe } from '../../geo/solid';
import { slots, type Materials } from '../materials';
import { DOWN, Part, Z } from './common';

export const PLATE_R = 18.3;
export const STEM_SLOT = union(rect(-1.95, 14.65, 1.95, 15.95), rect(-1.42, 10.9, 1.42, 14.75), rect(-0.5, 10.2, 0.5, 11));
export const STEM_BORE = rect(-0.62, 15.9, 0.62, 20);

/** Dial-side recess that takes the keyless works. */
const KEYLESS = union(
  disc(...AXES.minute, 4.15), disc(...AXES.intermediate, 2.25), disc(...AXES.setting, 2.25), disc(0, 0, 2.1),
  round([[10.6, 14.4], [6.4, 15.2], [2.6, 14.6], [2.2, 17.3], [-1.6, 17.85], [-4.6, 16.9], [-6.9, 14.9], [-6.6, 13], [-3.4, 11.6], [0, 10], [2, 7], [6.4, 6], [10.4, 8.6], [11, 11]], 1.1),
);
const PLATE_SCREWS: Vec2[] = [[-6.71, 14.26], [7.9, 11.3], [-11.48, -7.68], [-8.06, -12.6], [7.1, -14.3], [15.1, 3.4]];
const HOLES: [number, number, number][] = [[14.7, 5.9, 0.9], [-16.1, -4.2, 0.9], [13.75, 8.2, 0.42], [-14.7, -6.9, 0.42], [-6.1, -14.1, 1.4], [1.2, -16.8, 0.9], [-4.4, -16.5, 0.42], [10.4, -13.4, 0.42], [16.5, 0.7, 0.42], [-13.2, -11, 0.42], [4.4, 16.5, 0.42], [11.9, 12.3, 0.42]];

export function plate(M: Materials) {
  const p = new Part('plate', M, [0, 0], DOWN, 0.5);
  const holes = HOLES.map(([x, y, r]) => circle(x, y, r, 28));
  const tapped = PLATE_SCREWS.map(([x, y]) => circle(x, y, 0.5, 20));
  const jewels = ([['third', 0.62], ['fourth', 0.62], ['escape', 0.52], ['pallet', 0.52]] as const).map(([k, r]) => ({ at: AXES[k] as Vec2, r }));
  const sinks = jewels.map((j) => circle(j.at[0], j.at[1], j.r + 0.12, 32));
  const views = [circle(4.8, -7.5, 0.9, 32), circle(7.2, -9.55, 0.7, 28)];
  const through = [STEM_SLOT, ...holes, ...tapped, ...views, circle(0, 0, 1.02, 36), circle(...AXES.balance, 1.3, 40), ...sinks];
  const base = disc(0, 0, PLATE_R, 220);

  // Dial side, core and bridge side are separate layers so every recess has a true floor.
  p.solid(cut(base, KEYLESS, ...through), Z.plateDial, Z.recess, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.08 });
  p.solid(cut(base, ...through), Z.recess - 0.01, Z.floor, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0 });
  const pockets = union(
    disc(...AXES.barrel, 8.95), disc(...AXES.third, 4.65), disc(...AXES.fourth, 4.55), disc(...AXES.escape, 3.6),
    region(slot([6.2, -8.5], [10, -4.2], 2.6)), disc(...AXES.balance, 6.0), disc(0, 0, 2.2),
  );
  p.solid(cut(disc(0, 0, PLATE_R - 0.45, 220), pockets, STEM_BORE, STEM_SLOT, ...holes, ...tapped), Z.floor - 0.01, Z.plateTop, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0.07 });

  for (const j of jewels) p.jewel(j.at, 0.34, 0.7, j.r + 0.12, false, 0.12);
  p.jewel([0, 0], 0.32, 0.74, 1.02, false, 0.44);
  shock(p, AXES.balance, 0.36, false);
  // Posts for the keyless works.
  const post = (at: Vec2, r: number, z: number) => p.turn([[r, z], [r, Z.recess]], M.steelPolished, p.shaft(at));
  post(AXES.setting, 0.68, -0.06); post(AXES.intermediate, 0.68, -0.06); post(AXES.minute, 0.24, -0.46); post(AXES.yoke, 0.5, 0.0); post(AXES.settingLever, 0.42, 0.02);
  return p;
}

/** Incabloc-style shock setting: gilt ring, cap jewel and lyre spring. */
export function shock(p: Part, at: Vec2, z: number, up: boolean, r = 1.3) {
  const g = p.shaft(at); const s = up ? 1 : -1;
  const flip = new Group(); flip.position.z = z; if (!up) flip.rotation.x = Math.PI; g.add(flip);
  const M = p.M;
  p.mesh(lathe([[0.95, -0.3], [r, -0.3], [r, 0.1], [r - 0.06, 0.16], [1.05, 0.16], [0.95, 0.04], [0.95, -0.3]], 48), M.gilt, flip);
  p.mesh(lathe([[0, -0.2], [0.94, -0.2], [0.94, -0.02], [0.8, 0.04], [0.4, 0.1], [0, 0.12]], 40, 1.2), M.ruby, flip);
  const w = 0.1;
  const lyre = [1, -1].map((k) => {
    const pts: P[] = [[0.3, 1.0], [0.62, 0.72], [0.4, 0.34], [0.5, 0], [0.4, -0.34], [0.62, -0.72], [0.3, -1.0]];
    return smoothStrip(pts.map(([x, y]) => [x * k, y] as P), w);
  });
  p.solid(union(lyre[0]!, lyre[1]!), 0.12, 0.17, slots(M.giltPolished), { top: 0.02 }, flip);
  return s;
}

export function smoothStrip(pts: P[], w: number | ((t: number) => number), n = 8) {
  const out: P[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[i + 1]!, d = pts[Math.min(pts.length - 1, i + 2)]!;
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push(pts.at(-1)!);
  return stroke(out, w);
}

/** Outline of a bridge: a rounded polygon trimmed by the movement's edge. */
export const bridgeOutline = (pts: P[], r: number | number[] = 0.5): Region => clip(round(pts, r), circle(0, 0, PLATE_R - 0.5, 220));

export const BARREL_BRIDGE = bridgeOutline([[10.35, 22], [-22, 22], [-22, -9.65], [-10.2, -9.65], [-4, -2.62], [1.1, -2.62], [10.35, 5.45]], 0.55);
export const TRAIN_BRIDGE = bridgeOutline([[-3.72, -3.55], [-20, -22], [16, -22], [12.2, -12.95], [5.65, -9.5], [0.25, -3.55]], 0.5);

/** The empty case the user starts with. Not a numbered part. */
export function caseMiddle(M: Materials) {
  const p = new Part('plate', M, [0, 0]);
  p.object.name = 'case';
  const R = 21.3;
  const wall: P[] = [[18.45, -1.95], [20.5, -1.95], [21.05, -1.75], [R, -1.2], [R, 3.5], [21.05, 4.05], [20.4, 4.3], [18.45, 4.3], [18.45, -1.95]];
  p.mesh(lathe(wall, 200, 0.35), slots(M.casePolished, M.casePolished, M.casePolished, M.caseBrushed));
  // Lugs: side profile curving down to the wrist, given a width.
  const prof = round([[15.5, 3.9], [15.5, -1.35], [19.6, -1.55], [23.2, -0.6], [25.6, 1.8], [26.3, 5.2], [25.1, 5.75], [23.4, 4.6], [21, 4.15]], [0.2, 0.2, 1.5, 3, 2.4, 0.5, 0.5, 1.5, 1]);
  const lug = cut(prof, rect(10, -3, 15.1, 8));
  for (const sx of [1, -1]) for (const y of [-12.4, 12.4]) {
    const g = new Group();
    // (x, z) profile extruded along y.
    g.rotation.x = -Math.PI / 2; g.scale.set(sx, -1, 1); g.position.y = y - 1.7;
    p.mesh(extrude(lug, 0, 3.4, { top: 0.45, bottom: 0.45, crease: 0.5 }), slots(M.casePolished, M.casePolished, M.casePolished, M.caseBrushed), g);
    p.object.add(g);
  }
  // Crown tube.
  const tube = new Group(); tube.rotation.x = -Math.PI / 2; tube.position.set(0, 0, Z.stem); p.object.add(tube);
  p.mesh(lathe([[0.75, 20.9], [1.7, 20.9], [1.7, 21.9], [1.6, 22], [0.85, 22], [0.75, 21.9], [0.75, 20.9]], 40), M.casePolished, tube);
  p.mesh(lathe([[0, 21.6], [0.76, 21.6], [0.76, 21.65], [0, 21.65]], 24), M.hole, tube);
  p.anchor = new Vector3();
  return p;
}
