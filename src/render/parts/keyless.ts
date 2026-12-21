import { Group, Vector3 } from 'three';
import { AXES, TAU, TEETH } from '../../sim/constants';
import { PHASE, PITCH, toothPhase } from '../../sim/gears';
import { circle, cut, rect, region, rotate, round, smooth, union, type P, type Ring } from '../../geo/poly';
import { pinionTeeth, wheelTeeth } from '../../geo/gear';
import { slots, type Materials } from '../materials';
import { DOWN, Part, Z } from './common';
import { smoothStrip } from './body';

const mirror = (r: Ring): Ring => r.map(([x, y]) => [-x, y] as P).reverse();
const D = DOWN;

/** Group whose local z axis runs along the stem (+y), at stem height. */
function stemFrame(p: Part) {
  const outer = new Group(); outer.rotation.x = -Math.PI / 2; outer.position.z = Z.stem;
  const spin = new Group(); outer.add(spin); p.object.add(outer);
  return { outer, spin };
}
/** Ring of ratchet (Breguet) or square clutch teeth on an end face. */
function faceTeeth(n: number, r0: number, r1: number, fill: number): Ring[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, b = a + (TAU / n) * fill, k = 5;
    const at = (r: number, t: number): P => [r * Math.cos(a + (b - a) * t), r * Math.sin(a + (b - a) * t)];
    return [...Array.from({ length: k + 1 }, (_, j) => at(r1, j / k)), ...Array.from({ length: k + 1 }, (_, j) => at(r0, 1 - j / k))];
  });
}

export function settingLever(M: Materials) {
  const p = new Part('settingLever', M, [-3, 15.8], D, 0.1);
  const g = p.shaft(AXES.settingLever);
  const shape = mirror(smooth([[0, 16.25], [0.35, 16.85], [2, 17.45], [3.4, 17], [5.1, 15.6], [5.45, 14.7], [4.7, 14.3], [3.6, 13.5], [2.7, 12.6], [2.05, 12.9], [2.75, 14.2], [2.8, 15.4], [1.7, 15.95], [0.5, 15.85]], 7));
  const local = shape.map(([x, y]) => [x - AXES.settingLever[0], y - AXES.settingLever[1]] as P);
  p.solid(cut(local, circle(0, 0, 0.45, 24)), 0.06, 0.28, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.04, bottom: 0.06 }, g);
  const pin = p.shaft([-4.95 - AXES.settingLever[0], 14.85 - AXES.settingLever[1]], g);
  p.turn([[0.26, -0.34], [0.26, 0.1]], M.steelPolished, pin);
  const s = p.screw([0, 0], 0.06, { r: 0.85, h: 0.3, up: false, shank: 0.6 });
  g.add(s);
  p.update = (_a, _m, pull) => { g.rotation.z = 0.3 * pull; };
  return p;
}

export function windingPinion(M: Materials) {
  const p = new Part('windingPinion', M, [0, 15.3], D, 0);
  const { spin } = stemFrame(p);
  const R = 1.52;
  const phase = (() => {
    const p1 = toothPhase(Math.PI / 2, PHASE.crownWheel, TEETH.crownWheel);
    return -Math.PI / 2 - ((0.5 - p1) * TAU) / TEETH.windingPinion;
  })();
  p.solid(cut(wheelTeeth(TEETH.windingPinion, R, phase, { add: 0.95, ded: 1.2 }), circle(0, 0, 0.56)), 14.98, 15.72, slots(M.steelPolished, M.steel, M.polished, M.steel), { top: 0.06, bottom: 0.04 }, spin);
  p.solid(cut(circle(0, 0, 1.15), circle(0, 0, 0.56)), 14.82, 14.98, slots(M.steel), { top: 0 }, spin);
  p.solid(faceTeeth(12, 0.75, 1.15, 0.5).map((r) => [r]), 14.62, 14.82, slots(M.steelPolished), { top: 0, bottom: 0.03 }, spin);
  p.update = (a) => { spin.rotation.z = (-a.crownWheel * TEETH.crownWheel) / TEETH.windingPinion; };
  return p;
}

export function slidingPinion(M: Materials) {
  const p = new Part('slidingPinion', M, [0, 13.4], D, 0);
  const { outer, spin } = stemFrame(p);
  const bore = rect(-0.36, -0.36, 0.36, 0.36);
  const S = slots(M.steelPolished, M.steelPolished, M.polished, M.steel);
  p.solid(cut(circle(0, 0, 1.15), bore), 13.72, 14.4, S, { top: 0.03, bottom: 0.04 }, spin);
  p.solid(faceTeeth(12, 0.75, 1.15, 0.5).map((r) => [r]), 14.4, 14.6, S, { top: 0.03 }, spin);
  p.solid(cut(circle(0, 0, 0.74), bore), 13.2, 13.74, S, { top: 0 }, spin);
  p.solid(cut(circle(0, 0, 1.15), bore), 12.75, 13.22, S, { top: 0.04 }, spin);
  p.solid(cut(wheelTeeth(TEETH.slidingPinion, 1.02, 0, { add: 0.9, ded: 1.3, width: 0.42 }), bore), 12.05, 12.77, S, { top: 0, bottom: 0.08 }, spin);
  p.update = (a, _m, pull) => { spin.rotation.z = -a.crown; outer.position.y = -0.85 * pull; };
  return p;
}

export function stem(M: Materials) {
  const p = new Part('stem', M, [0, 22], new Vector3(0, 1, 0), Z.stem);
  const { outer, spin } = stemFrame(p);
  p.turn([[0.22, 10.35], [0.22, 11.1], [0.3, 11.2]], M.steelPolished, spin, 0.04);
  p.solid(region(round(rect(-0.34, -0.34, 0.34, 0.34), 0.05)), 11.1, 14.7, slots(M.steelPolished), { top: 0.02, bottom: 0.05 }, spin);
  p.turn([[0.54, 14.7], [0.54, 16.05], [0.3, 16.05], [0.3, 16.55], [0.54, 16.55], [0.54, 18.2], [0.46, 18.2], [0.46, 22.2]].map((q) => q as P).concat([[0.46, 22.3]]), M.steelPolished, spin);
  // Fluted crown.
  const n = 36, R = 3.15;
  const flutes: Ring = Array.from({ length: n * 8 }, (_, i) => { const t = (i / (n * 8)) * TAU; const c = Math.cos(t * n); const r = R - 0.13 + 0.13 * Math.sign(c) * Math.pow(Math.abs(c), 0.6); return [r * Math.cos(t), r * Math.sin(t)]; });
  p.solid(region(flutes), 22.25, 25.1, slots(M.casePolished, M.casePolished, M.casePolished, M.casePolished), { top: 0.35, bottom: 0.2, crease: 0.9 }, spin);
  p.turn([[2.6, 25.1], [2.6, 25.35], [1.9, 25.35], [1.9, 25.42]], M.casePolished, spin, 0.08);
  p.turn([[2.2, 21.98], [2.2, 22.3]], M.casePolished, spin);
  p.solid(crownLogo(), 25.42, 25.5, slots(M.casePolished), { top: 0.03 }, spin);
  p.update = (a, _m, pull) => { spin.rotation.z = -a.crown; outer.position.y = 0.95 * pull; };
  return p;
}
const bar = rect(-1.3, -0.16, 1.3, 0.16);
const crownLogo = () => cut(union(bar, rotate(bar, Math.PI / 3), rotate(bar, (2 * Math.PI) / 3)), circle(0, 0, 0.3));

export function yoke(M: Materials) {
  const p = new Part('yoke', M, [4, 13.3], D, 0.1);
  const [px, py] = AXES.yoke;
  const g = p.shaft(AXES.yoke);
  const path = ([[8.2, 13.2], [5.6, 13.1], [3, 13.55], [0.6, 13.46], [-1.3, 13.46]] as P[]).map(([x, y]) => [x - px, y - py] as P);
  const arm = smoothStrip(path, (t) => 0.95 - 0.5 * Math.min(1, Math.max(0, t * 1.9 - 0.45)));
  p.solid(cut(union(arm, circle(0, 0, 1.0)), circle(0, 0, 0.52)), 0.06, 0.27, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.03, bottom: 0.05 }, g);
  // Tongue that reaches into the pinion groove.
  p.solid(region(rect(-0.62 - px, 13.27 - py, 0.62 - px, 13.65 - py)), 0.2, 0.62, slots(M.steelPolished), { top: 0.02 }, g);
  p.update = (_a, _m, pull) => { g.rotation.z = 0.104 * pull; };
  return p;
}

export function yokeSpring(M: Materials) {
  const p = new Part('yokeSpring', M, [6.5, 11.3], D, 0.1);
  p.solid(region(smoothStrip([[3.1, 12.75], [5.5, 12.3], [8, 12.05], [9.7, 11.7], [10.1, 10.9], [9.5, 10.15], [8.2, 10.1], [6.2, 10.5], [4.2, 10.75]], 0.24)), 0.04, 0.26, slots(M.steelPolished), { top: 0.04, bottom: 0.05 });
  return p;
}

const smallWheel = (id: 'settingWheel' | 'intermediateWheel', key: 'setting' | 'intermediate') => (M: Materials) => {
  const p = new Part(id, M, AXES[key], D, 0);
  const g = p.shaft(AXES[key]);
  p.solid(cut(wheelTeeth(16, PITCH[key], PHASE[key], { width: 0.44 }), circle(0, 0, 0.7)), -0.03, 0.22, slots(M.steelPolished, M.steelGrained(2), M.polished, M.steel), { top: 0.04, bottom: 0.05 }, g);
  p.update = (a) => { g.rotation.z = a[key]; };
  return p;
};
export const settingWheel = smallWheel('settingWheel', 'setting');
export const intermediateWheel = smallWheel('intermediateWheel', 'intermediate');

export function minuteWheel(M: Materials) {
  const p = new Part('minuteWheel', M, AXES.minute, D, 0);
  const g = p.shaft(AXES.minute);
  const win = [0, 1, 2].map((i) => circle(2.05 * Math.cos((i * TAU) / 3 + 0.5), 2.05 * Math.sin((i * TAU) / 3 + 0.5), 0.68, 32));
  p.solid(cut(wheelTeeth(36, PITCH.minuteWheel, PHASE.minuteWheel, { width: 0.44 }), circle(0, 0, 0.26), ...win), 0.0, 0.2, slots(M.giltGrained(4), M.giltGrained(4), M.giltPolished, M.gilt), { top: 0.03, bottom: 0.04 }, g);
  p.solid(cut(pinionTeeth(10, PITCH.minutePinion, PHASE.minutePinion), circle(0, 0, 0.26)), -0.4, 0.0, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0, bottom: 0.04 }, g);
  p.update = (a) => { g.rotation.z = a.minuteWheel; };
  return p;
}

export function jumper(M: Materials) {
  const p = new Part('jumper', M, [4, 9.5], D, -0.2);
  const plate = mirror(round([[-10.2, 11.4], [-9, 13.4], [-7.2, 14.1], [-5.2, 14.7], [-4.3, 11.7], [-1.2, 10.9], [0.6, 11.25], [1.5, 9.8], [0.4, 8.2], [-0.7, 7.1], [-1.6, 5.0], [-3.2, 4.2], [-5.6, 4.35], [-7.6, 4.9], [-8.4, 8.9]], [0.6, 1, 0.8, 0.5, 0.8, 0.6, 0.9, 1.1, 0.8, 0.8, 0.9, 0.8, 0.8, 1, 1]));
  const arm = mirror(smoothStrip([[-5.2, 12.6], [-3, 12.7], [0, 13.45], [3, 13.3], [5.2, 13.55], [5.95, 14.6], [5.75, 15.7]], 0.42, 10));
  const tooth = mirror(round([[5.9, 15.9], [5.35, 15.35], [5.75, 14.95], [5.3, 14.5], [5.8, 14.0], [6.1, 15]], 0.12));
  const pins = [AXES.setting, AXES.intermediate].map(([x, y]) => circle(x, y, 0.72, 32));
  p.solid(cut(union(plate, arm, tooth), ...pins, circle(...AXES.yoke, 0.56, 28)), -0.31, -0.1, slots(M.steel, M.steel, M.polished, M.steel), { top: 0.02, bottom: 0.06 });
  p.screw([5.5, 8.25], -0.28, { r: 0.85, h: 0.17, up: false, shank: 0.7, slot: 0.13 });
  p.cover = true;
  return p;
}

export function cannon(M: Materials) {
  const p = new Part('cannon', M, [0, 0], D, -0.6);
  const g = p.shaft([0, 0]);
  p.solid(cut(pinionTeeth(12, PITCH.cannon, PHASE.cannon), circle(0, 0, 0.4)), -0.04, 0.24, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.03, bottom: 0.03 }, g);
  p.turn([[0.6, -1.78], [0.72, -1.2], [0.72, -0.04]], M.steelPolished, g, 0.05);
  p.update = (a) => { g.rotation.z = a.cannon; };
  return p;
}

export function hourWheel(M: Materials) {
  const p = new Part('hourWheel', M, [0, 0], D, -0.4);
  const g = p.shaft([0, 0]);
  p.solid(cut(wheelTeeth(40, PITCH.hourWheel, PHASE.hourWheel, { width: 0.44 }), circle(0, 0, 0.76)), -0.36, -0.18, slots(M.giltGrained(4.3), M.giltGrained(4.3), M.giltPolished, M.gilt), { top: 0.03, bottom: 0.04 }, g);
  p.solid(cut(circle(0, 0, 1.12, 48), circle(0, 0, 0.76, 40)), -1.4, -0.34, slots(M.giltPolished, M.giltPolished, M.giltPolished, M.gilt), { top: 0, bottom: 0.05 }, g);
  p.update = (a) => { g.rotation.z = a.hour; };
  return p;
}
