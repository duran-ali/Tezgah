import { Group, Vector3 } from 'three';
import type { Vec2 } from '../../sim/constants';
import type { GearName } from '../../sim/calibre';
import { circle, cut, disc, rect, region, round, slot, stroke, union, type P } from '../../geo/poly';
import { extrude, lathe } from '../../geo/solid';
import { slots } from '../materials';
import { CORRECTOR_PIVOT, PLATE_R } from '../layout';
import { DOWN, Part, type Ctx } from './common';

/** Slot in the plate for the two pinions on the stem, and the bore for the stem itself. */
export const stemSlot = (x: Ctx) => { const { dy, travel } = x.L.keyless, low = 0.85 - travel; return union(rect(-1.95, 14.65 + dy, 1.95, 15.95 + dy), rect(-1.42, 10.9 + dy + low, 1.42, 14.75 + dy), rect(-0.5, 10.2 + dy + low, 0.5, 11 + dy)); };
export const stemBore = (x: Ctx) => rect(-0.62, 15.9 + x.L.keyless.dy, 0.62, 20);

export function plate(x: Ctx) {
  const { M, L, Z } = x, auto = !!x.c.spec.automatic;
  const p = new Part('plate', x, [0, 0], DOWN, 0.5);
  const holes = L.plate.holes.map(([a, b, r]) => circle(a, b, r, 28));
  const tapped = L.plate.screws.map(([a, b]) => circle(a, b, 0.5, 20));
  const pivots = auto ? (['great', 'escape', 'pallet'] as const) : (['third', 'fourth', 'escape', 'pallet'] as const);
  const jewels = pivots.map((k) => ({ at: x.at(k), r: k === 'escape' || k === 'pallet' ? 0.52 : 0.62 }));
  const sinks = jewels.map((j) => circle(j.at[0], j.at[1], j.r + 0.12, 32));
  const views = L.plate.views.map(([a, b, r]) => circle(a, b, r, 30));
  const slot0 = stemSlot(x), bore = stemBore(x);
  // The 2824-2's third pinion reaches through the plate to the driving wheel of the hands.
  const reach = auto ? [circle(...x.at('third'), 1.02, 36)] : [];
  const through = [slot0, ...holes, ...tapped, ...views, circle(0, 0, auto ? 0.62 : 1.02, 36), circle(...x.at('balance'), 1.3, 40), ...sinks, ...reach];
  const base = disc(0, 0, PLATE_R, 220);

  // Dial side, core and bridge side are separate layers so every recess has a true floor.
  p.solid(cut(base, L.keyless.recess, ...through), Z.plateDial, Z.recess, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.08 });
  p.solid(cut(base, ...through), Z.recess - 0.01, Z.floor, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0 });
  const well = (k: 'third' | 'fourth' | 'great', g: GearName) => disc(...x.at(k), x.pitch(g) + 0.65);
  const pockets = union(
    disc(...x.at('barrel'), x.pitch('barrel') + 0.75), disc(...x.at('escape'), x.c.spec.escape.radius + 0.45),
    ...(auto ? [well('great', 'greatWheel'), disc(...x.at('third'), 1.5)] : [well('third', 'thirdWheel'), well('fourth', 'fourthWheel')]),
    region(slot(x.at('pallet') as P, x.at('balance') as P, 2.6)), disc(...x.at('balance'), L.balanceR - 0.5), disc(0, 0, 2.2),
  );
  p.solid(cut(disc(0, 0, PLATE_R - 0.45, 220), pockets, bore, slot0, ...holes, ...tapped), Z.floor - 0.01, Z.plateTop, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0.07 });

  for (const j of jewels) p.jewel(j.at, 0.34, 0.7, j.r + 0.12, false, 0.12);
  shock(p, x.at('balance'), 0.36, false);
  // Posts for the keyless works.
  const post = (at: Vec2, r: number, z: number) => p.turn([[r, z], [r, Z.recess]], M.steelPolished, p.shaft(at));
  post(x.at('yoke'), 0.5, 0.0); post(x.at('settingLever'), 0.42, 0.02);
  if (!auto) {
    p.jewel([0, 0], 0.32, 0.74, 1.02, false, 0.44);
    post(x.at('setting'), 0.68, -0.06); post(x.at('minute'), 0.24, -0.46);
    if (x.c.spec.axes.intermediate) post(x.at('intermediate'), 0.68, -0.06);
    return p;
  }
  // Fixed tube that carries the hands' wheels; the seconds arbor turns inside it.
  p.mesh(lathe([[0.27, -1.5], [0.42, -1.5], [0.42, 0.3], [0.64, 0.3], [0.64, 0.75], [0.27, 0.75], [0.27, -1.5]], 40), M.giltPolished);
  p.jewel(x.at('third'), -0.5, -0.34, 0.5, false, 0.1);
  p.solid(cut(disc(...x.at('third'), 0.95, 40), circle(...x.at('third'), 0.48, 30), circle(0, 0, 4.72, 90)), -0.5, -0.34, slots(M.rhodium), { top: 0, bottom: 0.04 });
  post(x.at('minute'), 0.24, -0.8); post(x.at('corrector'), 0.22, -1.06); post(x.at('dateWheel'), 0.5, -1.12); post(CORRECTOR_PIVOT, 0.36, -0.1);
  // Seat of the date ring around the rim.
  p.solid(cut(disc(0, 0, 18.25, 220), circle(0, 0, 12.35, 180), L.keyless.recess, ...holes), DATE_SEAT, Z.plateDial + 0.01, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.06 });
  return p;
}
/** Dial-side surface the date ring slides on (2824-2). */
export const DATE_SEAT = -0.94;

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

/** The empty case the user starts with. Not a numbered part. */
export function caseMiddle(x: Ctx) {
  const { M, Z } = x, f = Z.front, k = Z.back;
  const p = new Part('plate', x, [0, 0]);
  p.object.name = 'case';
  const R = 21.3;
  const wall: P[] = [[18.45, -1.95 + f], [20.5, -1.95 + f], [21.05, -1.75 + f], [R, -1.2 + f], [R, 3.5 + k], [21.05, 4.05 + k], [20.4, 4.3 + k], [18.45, 4.3 + k], [18.45, -1.95 + f]];
  p.mesh(lathe(wall, 200, 0.35), slots(M.casePolished, M.casePolished, M.casePolished, M.caseBrushed));
  // Lugs: side profile curving down to the wrist, given a width.
  const prof = round([[15.5, 3.9 + k * 0.8], [15.5, -1.35 + f * 0.8], [19.6, -1.55 + f * 0.8], [23.2, -0.6], [25.6, 1.8], [26.3, 5.2], [25.1, 5.75], [23.4, 4.6 + k * 0.4], [21, 4.15 + k * 0.8]], [0.2, 0.2, 1.5, 3, 2.4, 0.5, 0.5, 1.5, 1]);
  const lug = cut(prof, rect(10, -5, 15.1, 9));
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
