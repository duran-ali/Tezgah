import { Group } from 'three';
import { DEG, TAU } from '../../sim/constants';
import { dist } from '../../sim/calibre';
import { circle, clip, cut, disc, rect, region, rotate, round, union, type P, type Ring } from '../../geo/poly';
import { lathe } from '../../geo/solid';
import { slots } from '../materials';
import { PLATE_R } from '../layout';
import { SpiralRibbon } from '../spiral';
import { Part, UP, type Ctx } from './common';
import { shock, smoothStrip } from './body';
import { lockAngle } from './train';

/** Turns "up the escapement line" into the movement frame. */
const lineOf = (x: Ctx) => x.escapeLine - Math.PI / 2;

/** Lever and pallet stones in the lever frame: pallet axis at 0, balance straight up. */
function leverShapes(x: Ctx) {
  const PB = dist(x.at('pallet'), x.at('balance')), EP = dist(x.at('escape'), x.at('pallet'));
  const { radius: R } = x.c.spec.escape, { bank } = x.c.escapement, roller = x.c.spec.rollerRadius, k = R / 3.15;
  /** Pallet stone placed where the wheel locks on it. */
  const stone = (side: 1 | -1): Ring => {
    const a = Math.PI / 2 + side * lockAngle(x); // wheel angle of the locking corner
    const u: P = [Math.cos(a), Math.sin(a)], v: P = [Math.sin(a), -Math.cos(a)];
    const at = (h: number, w: number): P => [(R + h) * u[0] + w * v[0], -EP + (R + h) * u[1] + w * v[1]];
    // Locking face, sloped impulse face, back.
    return rotate([at(-0.13, 0.01), at(-0.3, 0.42), at(0.95, 0.42), at(0.95, 0.01)], -side * bank);
  };
  const entry = stone(1), exit = stone(-1), d = PB - 4.86;
  const fork: Ring = [[-0.26, 2.6 + d], [-0.95, 3.6 + d], [-0.98, 4.2 + d], [0.98, 4.2 + d], [0.95, 3.6 + d], [0.26, 2.6 + d]];
  const c: P = [0, PB], orbit = roller + 0.17;
  const left = clip(circle(...rotate([c], -bank)[0]!, orbit, 80), rect(-3, 0, 0, 9));
  const right = clip(circle(...rotate([c], bank)[0]!, orbit, 80), rect(0, 0, 3, 9));
  const notch = rect(-0.17, PB - roller - 0.3, 0.17, 9);
  const arms = ([[-2.05, -0.12], [-1.3, 0.12], [0, 0.08], [1.3, 0.12], [2.05, -0.12]] as P[]).map(([a, b]) => [a * k, b + (a * a > 4 ? -0.25 * (k - 1) : 0)] as P);
  const body = union(circle(0, 0, 0.5, 32), smoothStrip(arms, 0.42), region([[-0.3, 0], [0.3, 0], [0.2, 2.8 + d], [-0.2, 2.8 + d]]), fork);
  return { entry, exit, lever: cut(body, left, right, notch, entry, exit) };
}

export function pallet(x: Ctx) {
  const { M } = x;
  const p = new Part('pallet', x, x.at('pallet'), UP, 1.1);
  const g = p.shaft(x.at('pallet')), shapes = leverShapes(x); g.rotation.z = lineOf(x);
  const lever = p.shaft([0, 0], g);
  p.solid(shapes.lever, x.Z.lever[0], x.Z.lever[1], slots(M.steelPolished, M.steelPolished, M.polished, M.steelPolished), { top: 0.025, bottom: 0.025 }, lever);
  for (const s of [shapes.entry, shapes.exit]) p.solid(region(s), x.Z.lever[0] - 0.1, x.Z.lever[1] + 0.12, slots(M.ruby), { top: 0.015, bottom: 0.015 }, lever);
  p.turn([[0.09, 0.4], [0.09, 0.72], [0.2, 0.76], [0.2, 1.36], [0.09, 1.4], [0.09, 1.74]], M.steelPolished, lever, 0.02);
  p.update = (a) => { lever.rotation.z = a.lever; };
  return p;
}

export function palletBridge(x: Ctx) {
  const { M } = x;
  const P0 = x.at('pallet'), bal = x.at('balance'), { outline, screws, open: hole, passage } = x.L.palletBridge;
  const p = new Part('palletBridge', x, [(P0[0] + bal[0]) / 2, (P0[1] + bal[1]) / 2], UP, 1.7);
  const open = union(disc(bal[0], bal[1], 1.95), hole);
  // Nothing of the bridge may stand where the escape wheel turns.
  const legs = cut(outline, disc(bal[0], bal[1], 3.1), passage, disc(...x.at('escape'), x.c.spec.escape.radius + 0.25));
  p.solid(legs, 0.76, 1.36, slots(M.rhodium), { top: 0 });
  p.solid(cut(outline, open, circle(...x.at('pallet'), 0.5, 32), ...screws.map(([x, y]) => circle(x, y, 0.4, 20))), 1.36, 1.72, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0.08 });
  p.jewel(x.at('pallet'), 1.42, 1.7, 0.5, true, 0.1);
  for (const s of screws) p.screw(s, 1.72, { r: 0.74, h: 0.3, slot: 0.11, shank: 0.8 });
  return p;
}

const HS = { inner: 0.74, outer: 2.95, turns: 11.5, n: 560 };

export function balance(x: Ctx) {
  const { M } = x;
  const p = new Part('balance', x, x.at('balance'), UP, 3);
  const g = p.shaft(x.at('balance')), STUD = x.L.cock.stud, LINE = lineOf(x), ROLLER_RADIUS = x.c.spec.rollerRadius;
  const [z0, z1] = x.Z.rim, R = x.L.balanceR, up = x.Z.cock - 4.25;
  p.mesh(lathe([[R - 0.72, z0], [R - 0.08, z0], [R, z0 + 0.08], [R, z1 - 0.08], [R - 0.08, z1], [R - 0.64, z1], [R - 0.72, z1 - 0.08], [R - 0.72, z0]], 180), slots(M.giltGrained(R), M.gilt, M.giltPolished, M.giltPolished), g);
  const armAt = (i: number) => rotate(rect(0, -0.36, R - 0.5, 0.36), LINE - Math.PI / 2 + (i * TAU) / 3);
  const arms = union(circle(0, 0, 1.0), armAt(0), armAt(1), armAt(2));
  p.solid(cut(arms, circle(0, 0, 0.3)), z0 + 0.13, z0 + 0.3, slots(M.giltPolished, M.gilt, M.giltPolished, M.giltPolished), { top: 0.03 }, g);
  p.turn([[0.08, 0.44], [0.08, 0.8], [0.26, 0.9], [0.26, 1.7], [0.42, 1.76], [0.42, 2.8 + up], [0.3, 2.84 + up], [0.3, 3.62 + up], [0.08, 3.7 + up], [0.08, 4.02 + up]], M.steelPolished, g, 0.03);
  // Roller table with its impulse jewel, pointing at the fork when at rest.
  p.solid(region(circle(0, 0, ROLLER_RADIUS + 0.3, 64)), 1.22, 1.35, slots(M.giltPolished), { top: 0.03, bottom: 0.03 }, g);
  const pin = p.shaft([ROLLER_RADIUS * Math.cos(LINE - Math.PI / 2), ROLLER_RADIUS * Math.sin(LINE - Math.PI / 2)], g);
  p.turn([[0.14, 0.88], [0.14, 1.24]], M.ruby, pin, 0.03);
  p.turn([[0.72, x.Z.hairspring - 0.12], [0.72, x.Z.hairspring + 0.14]], M.giltPolished, g, 0.04);
  // Hairspring: outer end fixed at the stud, inner end turns with the balance.
  const ribbon = new SpiralRibbon(HS.n, 0.045, x.Z.hairspring - 0.1, x.Z.hairspring + 0.1);
  const shape = new Float32Array(HS.n * 2);
  let shown = NaN;
  const set = (b: number) => {
    if (b === shown) return;
    shown = b;
    // Winding up shortens every coil a little, so the spiral breathes.
    const breathe = 1 - b / (HS.turns * TAU);
    for (let i = 0; i < HS.n; i++) {
      const t = i / (HS.n - 1);
      const r = HS.inner + (HS.outer - HS.inner) * t;
      shape[i * 2] = r * (1 + (breathe - 1) * Math.sin(Math.PI * t) * 0.9);
      shape[i * 2 + 1] = STUD - (1 - t) * HS.turns * TAU + b * (1 - t);
    }
    ribbon.set(shape);
  };
  set(0);
  p.mesh(ribbon.geometry, M.hairspring, p.shaft(x.at('balance'))).frustumCulled = false;
  const stud = p.shaft([HS.outer * Math.cos(STUD), HS.outer * Math.sin(STUD)], p.shaft(x.at('balance')));
  p.turn([[0.2, x.Z.hairspring - 0.2], [0.2, x.Z.cock + 0.15]], M.steelPolished, stud, 0.04);
  p.update = (a) => { g.rotation.z = a.balance; set(a.balance); };
  return p;
}

export function balanceBridge(x: Ctx) {
  const { M } = x;
  const { cock } = x.L, STUD = cock.stud, sx = cock.screw;
  const p = new Part('balanceBridge', x, sx, UP, 4);
  const [bx, by] = x.at('balance');
  const edge = circle(0, 0, PLATE_R - 0.5, 220);
  const foot = clip(cock.foot, edge), outline = union(foot, clip(cock.arm, edge), disc(bx, by, 2.25));
  p.solid(cut(foot, disc(bx, by, x.L.balanceR + 0.4), circle(...sx, 0.55, 20)), x.Z.plateTop, x.Z.cock0, slots(M.rhodium), { top: 0 });
  p.solid(cut(outline, circle(...sx, 0.55, 20), circle(bx, by, 1.3, 40)), x.Z.cock0, x.Z.cock - 0.26, slots(M.rhodium), { top: 0, bottom: 0.05 });
  p.solid(cut(outline, circle(...sx, 1.18, 44), circle(bx, by, 1.3, 40)), x.Z.cock - 0.26, x.Z.cock, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.1 });
  p.screw(sx, x.Z.cock - 0.26, { h: 0.42 });
  shock(p, x.at('balance'), x.Z.cock + 0.04, true);
  // Regulator and stud carrier.
  const reg = p.shaft(x.at('balance'));
  const dir = cock.index;
  const ring = cut(circle(0, 0, 1.95, 60), circle(0, 0, 1.42, 60));
  const pointer = rotate([[1.7, -0.24], [6.1, -0.07], [6.3, 0], [6.1, 0.07], [1.7, 0.24]], dir);
  p.solid(union(ring, pointer), x.Z.cock + 0.02, x.Z.cock + 0.15, slots(M.steelPolished), { top: 0.04 }, reg);
  const holder = (a: number, len: number) => p.solid(region(rotate(round(rect(1.6, -0.3, len, 0.3), 0.18), a)), x.Z.cock + 0.16, x.Z.cock + 0.3, slots(M.steelPolished), { top: 0.04 }, reg);
  holder(STUD, HS.outer + 0.42); holder(STUD - 42 * DEG, HS.outer + 0.3);
  const pins = p.shaft([(HS.outer - 0.06) * Math.cos(STUD - 42 * DEG), (HS.outer - 0.06) * Math.sin(STUD - 42 * DEG)], reg);
  for (const k of [-0.13, 0.13]) { const q = new Group(); q.position.set(k * Math.cos(STUD - 42 * DEG), k * Math.sin(STUD - 42 * DEG), 0); pins.add(q); p.turn([[0.06, x.Z.hairspring - 0.15], [0.06, x.Z.cock + 0.2]], M.giltPolished, q, 0.01); }
  p.cover = true;
  return p;
}
