import { AXES, MAX_WIND_TURNS, SPRING, TAU, TEETH, type Vec2 } from '../../sim/constants';
import { PHASE, PITCH, mod } from '../../sim/gears';
import { SPRING_POINTS, springShape } from '../../sim/mainspring';
import { circle, clip, cut, disc, rect, region, round, union, type P } from '../../geo/poly';
import { wheelTeeth } from '../../geo/gear';
import { lathe } from '../../geo/solid';
import { slots, type Materials } from '../materials';
import { SpiralRibbon } from '../spiral';
import { Part, UP, Z } from './common';
import { bridge, giltWheel } from './train';
import { BARREL_BRIDGE, STEM_BORE, STEM_SLOT, smoothStrip } from './body';

const B = AXES.barrel;

export function barrel(M: Materials) {
  const p = new Part('barrel', M, B, UP, 2);
  const g = p.shaft(B);
  const [t0, t1] = Z.barrelTeeth;
  p.solid(cut(wheelTeeth(TEETH.barrel, PITCH.barrel, PHASE.barrel), circle(0, 0, 7.4, 160)), t0, t1, giltWheel(M, 8.5), { top: 0.035, bottom: 0.035 }, g);
  p.mesh(lathe([[0.7, 0.86], [7.45, 0.86], [7.6, 1.0], [7.6, t0], [7.4, t0], [7.4, 0.98], [0.7, 0.98], [0.7, 0.86]], 160), slots(M.giltGrained(7.6), M.giltGrained(7.6), M.giltPolished, M.gilt), g);
  p.mesh(lathe([[7.4, t0], [7.4, 0.98]], 160), M.gilt, g);
  p.update = (a) => { g.rotation.z = a.barrel; };
  return p;
}

export function mainspring(M: Materials) {
  const p = new Part('mainspring', M, B, UP, 2);
  const g = p.shaft(B);
  const ribbon = new SpiralRibbon(SPRING_POINTS, 0.13, 1.02, 2.08);
  const shape = new Float32Array(SPRING_POINTS * 2);
  let shown = NaN;
  const set = (w: number) => { if (Math.abs(w - shown) < 2e-3) return; shown = w; springShape(w, shape); ribbon.set(shape); };
  set(0);
  const mesh = p.mesh(ribbon.geometry, M.spring, g);
  mesh.frustumCulled = false;
  p.update = (a, m) => { set(m.wind); g.rotation.z = a.barrel; };
  return p;
}

export function arbor(M: Materials) {
  const p = new Part('arbor', M, B, UP, 2.4);
  const lid = p.shaft(B), core = p.shaft(B);
  p.solid(cut(circle(0, 0, 7.42, 160), circle(0, 0, 1.12, 40)), 2.12, 2.26, slots(M.giltGrained(7.4), M.gilt, M.giltPolished, M.gilt), { top: 0.05 }, lid);
  p.turn([[0.62, 0.5], [0.62, 0.9], [1.42, 0.98], [1.42, 2.08], [1.05, 2.12], [1.05, 2.98]], M.steelPolished, core, 0.04);
  p.solid(region(round(rect(-0.68, -0.68, 0.68, 0.68), 0.08)), 2.98, 3.44, slots(M.steelPolished), { top: 0.04 }, core);
  // Hook that holds the inner end of the spring.
  p.solid(region(round([[1.3, -0.25], [1.62, -0.12], [1.6, 0.2], [1.3, 0.25]], 0.05)), 1.3, 1.8, slots(M.steelPolished), {}, core);
  p.object.userData.lid = lid;
  p.update = (a) => { lid.rotation.z = a.barrel; core.rotation.z = a.arbor; };
  return p;
}

const RATCHET_RECESS = disc(B[0], B[1], 7.02), CROWN_RECESS = disc(...AXES.crownWheel, 4.62), CLICK_RECESS = disc(...AXES.click, 2.6);

export function barrelBridge(M: Materials) {
  const p = new Part('barrelBridge', M, [-3, 7], UP, 3.4);
  const pinionWindow = rect(-1.95, 14.5, 1.95, 15.95);
  const moon = clip(disc(B[0], B[1], 6.6), disc(0, 0, 5.0));
  const arborHole = circle(B[0], B[1], 1.1, 40);
  const dish = circle(0, 0, 1.38, 48), set = circle(0, 0, 1.05, 44);
  const slotCut = clip(STEM_SLOT, rect(-3, 13, 3, 17));
  bridge(p, BARREL_BRIDGE, [union(disc(B[0], B[1], 8.95), disc(0, 0, 6.5), disc(...AXES.balance, 6.9)), region(STEM_BORE), STEM_SLOT], [
    { z0: Z.bridge0, z1: 2.86, cuts: [pinionWindow, arborHole, set, moon, slotCut] },
    { z0: 2.86, z1: 3.05, cuts: [CROWN_RECESS, arborHole, set, moon] },
    { z0: 3.05, z1: Z.bridge, cuts: [RATCHET_RECESS, CROWN_RECESS, CLICK_RECESS, dish] },
  ], [[-6.71, 14.26], [7.9, 11.3], [-11.48, -7.68]]);
  p.jewel([0, 0], 2.8, 3.36, 1.05, true, 0.2);
  p.turn([[0.75, 2.86], [0.75, 3.3]], M.steelPolished, p.shaft(AXES.crownWheel));
  p.turn([[0.6, 3.05], [0.6, 3.2]], M.steelPolished, p.shaft(AXES.click));
  p.object.userData.engraving = true;
  return p;
}

const bigScrew = (p: Part, at: Vec2, seat: number, r = 1.62) => p.screw(at, seat, { r, h: 0.24, slot: 0.17, shank: 0.5 });

export function crownWheel(M: Materials) {
  const p = new Part('crownWheel', M, AXES.crownWheel, UP, 3.2);
  const g = p.shaft(AXES.crownWheel);
  p.solid(cut(wheelTeeth(TEETH.crownWheel, PITCH.crownWheel, PHASE.crownWheel, { width: 0.44 }), circle(0, 0, 1.0, 40)), 2.93, 3.4, slots(M.steelGrained(4.2), M.steelGrained(4.2), M.polished, M.steelPolished), { top: 0.05, bottom: 0.04 }, g);
  p.solid(cut(circle(0, 0, 1.0, 40), circle(0, 0, 0.76, 36)), 2.9, 3.38, slots(M.steelPolished), { top: 0.03 }, p.shaft(AXES.crownWheel));
  bigScrew(p, AXES.crownWheel, 3.4, 1.68);
  p.update = (a) => { g.rotation.z = a.crownWheel; };
  return p;
}

export const CLICK_LINE = Math.atan2(B[1] - AXES.click[1], B[0] - AXES.click[0]);

export function clickSpring(M: Materials) {
  const p = new Part('clickSpring', M, AXES.click, UP, 3.1);
  const g = p.shaft(AXES.click);
  const pts: P[] = Array.from({ length: 22 }, (_, i) => { const a = CLICK_LINE + 1.1 + (i / 21) * 4.3; const r = 1.95 + 0.25 * (i / 21); return [r * Math.cos(a), r * Math.sin(a)]; });
  p.solid(region(smoothStrip([...pts, [1.55 * Math.cos(CLICK_LINE + 5.45), 1.55 * Math.sin(CLICK_LINE + 5.45)]], 0.17, 3)), 3.08, 3.26, slots(M.steelPolished), { top: 0.04 }, g);
  return p;
}

export function click(M: Materials) {
  const p = new Part('click', M, AXES.click, UP, 3.2);
  const g = p.shaft(AXES.click);
  const spin = p.shaft([0, 0], g); g.rotation.z = CLICK_LINE;
  // Local +x points at the ratchet axis; the beak reaches between two teeth.
  const reach = Math.hypot(B[0] - AXES.click[0], B[1] - AXES.click[1]) - PITCH.ratchet;
  const body = round([[reach + 0.1, 0.42], [reach - 0.42, 0.95], [0.5, 1.45], [-1.1, 1.2], [-1.55, 0.1], [-0.9, -1.15], [0.3, -1.4], [1.0, -0.6], [reach - 0.5, 0.12]], [0.07, 0.3, 0.6, 0.8, 0.8, 0.8, 0.5, 0.5, 0.2]);
  p.solid(cut(body, circle(0, 0, 0.62, 32)), 3.14, 3.42, slots(M.steelGrained(1.6), M.steel, M.polished, M.steelPolished), { top: 0.05 }, spin);
  p.screw(AXES.click, 3.42, { r: 1.02, h: 0.24, shank: 0.4, slot: 0.13 });
  p.update = (a) => {
    // Rides up each tooth while winding, then drops behind it.
    const t = mod(-(a.ratchet * TEETH.ratchet) / TAU, 1);
    const lift = t < 0.8 ? Math.sin((t / 0.8) * Math.PI * 0.5) : 1 - (t - 0.8) / 0.2;
    spin.rotation.z = t === 0 ? 0 : 0.2 * lift;
  };
  return p;
}

export function ratchet(M: Materials) {
  const p = new Part('ratchet', M, B, UP, 3.3);
  const g = p.shaft(B);
  p.solid(cut(wheelTeeth(TEETH.ratchet, PITCH.ratchet, PHASE.ratchet, { width: 0.44 }), rect(-0.7, -0.7, 0.7, 0.7)), 3.13, 3.44, slots(M.steelGrained(6.7), M.steelGrained(6.7), M.polished, M.steelPolished), { top: 0.05, bottom: 0.03 }, g);
  const s = bigScrew(p, B, 3.44, 1.62);
  p.update = (a) => { g.rotation.z = a.ratchet; s.rotation.z = a.ratchet; };
  return p;
}
export const springInfo = { turns: MAX_WIND_TURNS, drumR: SPRING.drumR };
