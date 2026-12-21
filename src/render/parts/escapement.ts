import { Group } from 'three';
import { AXES, DEG, ESCAPE_RADIUS, ROLLER_RADIUS, TAU, type Vec2 } from '../../sim/constants';
import { BANK } from '../../sim/escapement';
import { dist } from '../../sim/gears';
import { circle, clip, cut, disc, rect, region, rotate, round, union, type P, type Ring } from '../../geo/poly';
import { lathe } from '../../geo/solid';
import { slots, type Materials } from '../materials';
import { SpiralRibbon } from '../spiral';
import { Part, UP, Z } from './common';
import { PLATE_R, shock, smoothStrip } from './body';
import { ESCAPE_LINE } from './train';

const PB = dist(AXES.pallet, AXES.balance), EP = dist(AXES.escape, AXES.pallet);
/** Turns "up the escapement line" into the movement frame. */
const LINE = ESCAPE_LINE - Math.PI / 2;

/** Pallet stone outline in the lever frame, placed where the wheel locks on it. */
function stone(side: 1 | -1): Ring {
  const a = Math.PI / 2 + side * 30 * DEG; // wheel angle of the locking corner
  const u: P = [Math.cos(a), Math.sin(a)], v: P = [Math.sin(a), -Math.cos(a)];
  const at = (h: number, w: number): P => [(ESCAPE_RADIUS + h) * u[0] + w * v[0], -EP + (ESCAPE_RADIUS + h) * u[1] + w * v[1]];
  // Locking face, sloped impulse face, back.
  return rotate([at(-0.13, 0.01), at(-0.3, 0.42), at(0.95, 0.42), at(0.95, 0.01)], -side * BANK);
}
export const STONES = { entry: stone(1), exit: stone(-1) };

function leverShape() {
  const fork: Ring = [[-0.26, 2.6], [-0.95, 3.6], [-0.98, 4.2], [0.98, 4.2], [0.95, 3.6], [0.26, 2.6]];
  const c: P = [0, PB];
  const orbit = ROLLER_RADIUS + 0.17;
  const left = clip(circle(...rotate([c], -BANK)[0]!, orbit, 80), rect(-3, 0, 0, 9));
  const right = clip(circle(...rotate([c], BANK)[0]!, orbit, 80), rect(0, 0, 3, 9));
  const notch = rect(-0.17, PB - ROLLER_RADIUS - 0.3, 0.17, 9);
  const body = union(
    circle(0, 0, 0.5, 32),
    smoothStrip([[-2.05, -0.12], [-1.3, 0.12], [0, 0.08], [1.3, 0.12], [2.05, -0.12]], 0.42),
    region([[-0.3, 0], [0.3, 0], [0.2, 2.8], [-0.2, 2.8]]), fork,
  );
  return cut(body, left, right, notch, STONES.entry, STONES.exit);
}

export function pallet(M: Materials) {
  const p = new Part('pallet', M, AXES.pallet, UP, 1.1);
  const g = p.shaft(AXES.pallet); g.rotation.z = LINE;
  const lever = p.shaft([0, 0], g);
  p.solid(leverShape(), Z.lever[0], Z.lever[1], slots(M.steelPolished, M.steelPolished, M.polished, M.steelPolished), { top: 0.025, bottom: 0.025 }, lever);
  for (const s of [STONES.entry, STONES.exit]) p.solid(region(s), Z.lever[0] - 0.1, Z.lever[1] + 0.12, slots(M.ruby), { top: 0.015, bottom: 0.015 }, lever);
  p.turn([[0.09, 0.4], [0.09, 0.72], [0.2, 0.76], [0.2, 1.36], [0.09, 1.4], [0.09, 1.74]], M.steelPolished, lever, 0.02);
  p.update = (a) => { lever.rotation.z = a.lever; };
  return p;
}

export function palletBridge(M: Materials) {
  const p = new Part('palletBridge', M, [8.2, -5.5], UP, 1.7);
  const bal = AXES.balance as Vec2;
  const outline = round([[5.6, -8.2], [6.6, -9.1], [7.8, -8.6], [10.6, -9.5], [13.6, -8.4], [14.6, -5], [13.6, -1.2], [10.5, 0.1], [6.9, -0.2], [5.4, -1.9], [5.6, -4.2], [6.4, -6.2]], [0.7, 0.8, 1.2, 2, 2.4, 2.6, 2.6, 2.4, 1.6, 1.3, 1.6, 1.6]);
  const screws: Vec2[] = [[6.9, -1.95], [12.6, -7.1]];
  const open = union(disc(bal[0], bal[1], 1.95), region(round([[8.3, -7.1], [10.6, -5], [9, -3], [7.2, -5.4]], 0.5)));
  const legs = cut(outline, disc(bal[0], bal[1], 3.1), region(round([[4.5, -10], [8.8, -8.8], [10.8, -4.6], [7.6, -3.2], [4.5, -6.5]], 0.4)));
  p.solid(legs, 0.76, 1.36, slots(M.rhodium), { top: 0 });
  p.solid(cut(outline, open, circle(...AXES.pallet, 0.5, 32), ...screws.map(([x, y]) => circle(x, y, 0.4, 20))), 1.36, 1.72, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0.08 });
  p.jewel(AXES.pallet, 1.42, 1.7, 0.5, true, 0.1);
  for (const s of screws) p.screw(s, 1.72, { r: 0.74, h: 0.3, slot: 0.11, shank: 0.8 });
  return p;
}

const HS = { inner: 0.74, outer: 2.95, turns: 11.5, n: 560 };
const STUD = -70 * DEG;

export function balance(M: Materials) {
  const p = new Part('balance', M, AXES.balance, UP, 3);
  const g = p.shaft(AXES.balance);
  const [z0, z1] = Z.rim;
  const R = 6.5;
  p.mesh(lathe([[R - 0.72, z0], [R - 0.08, z0], [R, z0 + 0.08], [R, z1 - 0.08], [R - 0.08, z1], [R - 0.64, z1], [R - 0.72, z1 - 0.08], [R - 0.72, z0]], 180), slots(M.giltGrained(6.5), M.gilt, M.giltPolished, M.giltPolished), g);
  const armAt = (i: number) => rotate(rect(0, -0.36, R - 0.5, 0.36), LINE - Math.PI / 2 + (i * TAU) / 3);
  const arms = union(circle(0, 0, 1.0), armAt(0), armAt(1), armAt(2));
  p.solid(cut(arms, circle(0, 0, 0.3)), z0 + 0.13, z0 + 0.3, slots(M.giltPolished, M.gilt, M.giltPolished, M.giltPolished), { top: 0.03 }, g);
  p.turn([[0.08, 0.44], [0.08, 0.8], [0.26, 0.9], [0.26, 1.7], [0.42, 1.76], [0.42, 2.8], [0.3, 2.84], [0.3, 3.62], [0.08, 3.7], [0.08, 4.02]], M.steelPolished, g, 0.03);
  // Roller table with its impulse jewel, pointing at the fork when at rest.
  p.solid(region(circle(0, 0, 1.3, 64)), 1.22, 1.35, slots(M.giltPolished), { top: 0.03, bottom: 0.03 }, g);
  const pin = p.shaft([ROLLER_RADIUS * Math.cos(LINE - Math.PI / 2), ROLLER_RADIUS * Math.sin(LINE - Math.PI / 2)], g);
  p.turn([[0.14, 0.88], [0.14, 1.24]], M.ruby, pin, 0.03);
  p.turn([[0.72, Z.hairspring - 0.12], [0.72, Z.hairspring + 0.14]], M.giltPolished, g, 0.04);
  // Hairspring: outer end fixed at the stud, inner end turns with the balance.
  const ribbon = new SpiralRibbon(HS.n, 0.045, Z.hairspring - 0.1, Z.hairspring + 0.1);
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
  p.mesh(ribbon.geometry, M.hairspring, p.shaft(AXES.balance)).frustumCulled = false;
  const stud = p.shaft([HS.outer * Math.cos(STUD), HS.outer * Math.sin(STUD)], p.shaft(AXES.balance));
  p.turn([[0.2, Z.hairspring - 0.2], [0.2, 4.4]], M.steelPolished, stud, 0.04);
  p.update = (a) => { g.rotation.z = a.balance; set(a.balance); };
  return p;
}

export function balanceBridge(M: Materials) {
  const p = new Part('balanceBridge', M, [13, 0], UP, 4);
  const [bx, by] = AXES.balance;
  const edge = circle(0, 0, PLATE_R - 0.5, 220);
  const foot = clip(round([[11.25, 3.9], [11.25, 9.0], [13.4, 12.2], [22, 12.2], [22, -1.1], [15.6, -0.9]], [0.6, 0.8, 0.8, 0, 0, 0.6]), edge);
  const arm = round([[8.0, -3.1], [11.25, 5.2], [12.6, 6.2], [17.4, 0.6], [16.6, -0.6], [11.3, -6.1]], [0.1, 0.5, 0.5, 0.5, 0.8, 0.1]);
  const outline = union(foot, clip(arm, edge), disc(bx, by, 2.25));
  const sx: Vec2 = [15.1, 3.4];
  p.solid(cut(foot, disc(bx, by, 6.9), circle(...sx, 0.55, 20)), Z.plateTop, Z.cock0, slots(M.rhodium), { top: 0 });
  p.solid(cut(outline, circle(...sx, 0.55, 20), circle(bx, by, 1.3, 40)), Z.cock0, Z.cock - 0.26, slots(M.rhodium), { top: 0, bottom: 0.05 });
  p.solid(cut(outline, circle(...sx, 1.18, 44), circle(bx, by, 1.3, 40)), Z.cock - 0.26, Z.cock, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.1 });
  p.screw(sx, Z.cock - 0.26, { h: 0.42 });
  shock(p, AXES.balance, Z.cock + 0.04, true);
  // Regulator and stud carrier.
  const reg = p.shaft(AXES.balance);
  const dir = 52 * DEG;
  const ring = cut(circle(0, 0, 1.95, 60), circle(0, 0, 1.42, 60));
  const pointer = rotate([[1.7, -0.24], [6.1, -0.07], [6.3, 0], [6.1, 0.07], [1.7, 0.24]], dir);
  p.solid(union(ring, pointer), Z.cock + 0.02, Z.cock + 0.15, slots(M.steelPolished), { top: 0.04 }, reg);
  const holder = (a: number, len: number) => p.solid(region(rotate(round(rect(1.6, -0.3, len, 0.3), 0.18), a)), Z.cock + 0.16, Z.cock + 0.3, slots(M.steelPolished), { top: 0.04 }, reg);
  holder(STUD, HS.outer + 0.42); holder(STUD - 42 * DEG, HS.outer + 0.3);
  const pins = p.shaft([(HS.outer - 0.06) * Math.cos(STUD - 42 * DEG), (HS.outer - 0.06) * Math.sin(STUD - 42 * DEG)], reg);
  for (const k of [-0.13, 0.13]) { const q = new Group(); q.position.set(k * Math.cos(STUD - 42 * DEG), k * Math.sin(STUD - 42 * DEG), 0); pins.add(q); p.turn([[0.06, Z.hairspring - 0.15], [0.06, Z.cock + 0.2]], M.giltPolished, q, 0.01); }
  p.cover = true;
  return p;
}
