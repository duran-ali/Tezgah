import type { Group } from 'three';
import type { GearName } from '../../sim/calibre';
import { DEG, TAU, type Vec2 } from '../../sim/constants';
import { arc, circle, cut, disc, region, round, union, type P, type Region, type Ring } from '../../geo/poly';
import { spokeWindows, wheelTeeth } from '../../geo/gear';
import { lathe } from '../../geo/solid';
import { slots } from '../materials';
import { Part, UP, type Ctx } from './common';
import { giltWheel, pinion, toothed } from './train';
import * as OPEN from '../openwork';

/** Self-winding device of the 2824-2, stacked on top of the train and barrel bridges. */
const LOW: [number, number] = [3.76, 4.06];
const DISH = 4.05;
const FRAME: [number, number] = [5.16, 5.6];
const FRAME_SCREWS: Vec2[] = [[4.5, 6.6], [1.1, -10.4]];

const outlineOf = (pts: P[], r: number | number[]): Region => region(round(pts, r));

export function autoBridge(x: Ctx) {
  const { M } = x, A = x.at('reduction'), B = x.at('reverser'), C = x.at('aux');
  const p = new Part('autoBridge', x, B, UP, 4);
  const axes = [A, B, C], fix: Vec2[] = [[-4.4, -9.0], [2.0, -7.6]];
  const outline = x.open ? OPEN.autoBridge(x) : outlineOf([[-6.9, -4.6], [-3.4, -4.3], [-1.0, -4.9], [2.0, -5.0], [4.2, -3.1], [6.1, -3.5], [6.2, -5.7], [3.6, -7.0], [2.6, -8.9], [-1.2, -8.3], [-3.2, -10.2], [-5.6, -9.9], [-6.9, -7.4]], [1, 1.4, 1.4, 1.4, 0.8, 0.9, 1, 1.4, 0.8, 1.4, 0.8, 1, 1.2]);
  p.solid(cut(outline, ...axes.map((a) => circle(...a, 0.6, 32)), ...fix.map((a) => circle(...a, 0.42, 20))), ...LOW, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0.05 });
  for (const a of axes) p.jewel(a, LOW[0] + 0.04, LOW[1] - 0.02, 0.6, true, 0.13);
  for (const s of fix) p.screw(s, LOW[1], { r: 0.72, h: 0.26, slot: 0.11, shank: 0.5 });
  return p;
}

export function autoDriver(x: Ctx) {
  const at = x.at('autoDriver'), p = new Part('autoDriver', x, at, UP, 4.3);
  const g = p.shaft(at);
  toothed(p, g, 'driverWheel', [4.2, 4.33], { hub: 0.95, rim: 0.5, arm: 0.42 });
  pinion(p, g, 'driverPinion', 3.1, 3.52);
  p.turn([[0.12, 2.96], [0.12, 3.08], [0.36, 3.1], [0.36, 4.5], [0.12, 4.54], [0.12, FRAME[1] - 0.04]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.autoDriver; };
  return p;
}
export function reduction(x: Ctx) {
  const at = x.at('reduction'), p = new Part('reduction', x, at, UP, 4.5);
  const g = p.shaft(at);
  toothed(p, g, 'reductionWheel', [4.47, 4.6], { hub: 0.9, rim: 0.42, arm: 0.36 });
  pinion(p, g, 'reductionPinion', 4.13, 4.4);
  p.turn([[0.12, 3.84], [0.12, 4.09], [0.3, 4.11], [0.3, 4.8], [0.12, 4.84], [0.12, FRAME[1] - 0.04]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.reduction; };
  return p;
}

/** Reversing wheel: two toothed discs on one axis, with clicks between them that drive one way and slip the other. */
function reversing(x: Ctx, id: 'reverser' | 'auxReverser', axis: 'reverser' | 'aux', low: GearName, up: GearName) {
  const { M } = x, at = x.at(axis), R = x.pitch(up), p = new Part(id, x, at, UP, 4.9);
  const lower = p.shaft(at), upper = p.shaft(at);
  p.solid(cut(wheelTeeth(x.teeth(low), R, x.phase(low)), circle(0, 0, 0.32, 24)), 4.7, 4.83, giltWheel(M, R), { top: 0.02, bottom: 0.02 }, lower);
  // Ratchet teeth of the lower disc, seen through the windows of the upper one.
  const saw: Ring = Array.from({ length: 14 }, (_, i) => { const a = (i * TAU) / 14; return [[1.62 * Math.cos(a), 1.62 * Math.sin(a)], [1.3 * Math.cos(a + 0.05), 1.3 * Math.sin(a + 0.05)]] as P[]; }).flat();
  p.solid(cut(saw, circle(0, 0, 0.32, 24)), 4.82, 4.92, slots(M.steelPolished), { top: 0.02 }, lower);
  p.solid(cut(wheelTeeth(x.teeth(up), R, x.phase(up)), ...spokeWindows(3, 0.95, R - 0.85, 0.75, 0.25, 0.4)), 4.93, 5.06, giltWheel(M, R), { top: 0.02, bottom: 0.02 }, upper);
  for (let i = 0; i < 2; i++) {
    const a = 0.4 + (i * 2 * TAU) / 3 + 0.35, pivot = p.shaft([2.0 * Math.cos(a), 2.0 * Math.sin(a)], upper);
    p.solid(region(round([[-0.24, -0.2], [0.24, -0.22], [0.78, 0.3], [0.7, 0.42], [-0.1, 0.26]], 0.08)), 4.83, 4.96, slots(M.steelPolished), { top: 0.02 }, pivot).rotation.z = a + (axis === 'reverser' ? 1.9 : 1.7);
    p.turn([[0.12, 4.8], [0.12, 5.12]], M.steelPolished, pivot, 0.02);
  }
  if (axis === 'reverser') pinion(p, lower, 'reverserPinion', 4.4, 4.66);
  p.turn([[0.12, 3.84], [0.12, 4.2], [0.28, 4.24], [0.28, 5.1], [0.12, 5.14], [0.12, FRAME[1] - 0.04]], M.steelPolished, lower, 0.02);
  p.turn([[0.5, 5.02], [0.5, 5.12]], M.steelPolished, upper, 0.02);
  const lo = axis === 'reverser' ? 'reverserLow' : 'auxLow', hi = axis === 'reverser' ? 'reverserUp' : 'auxUp';
  p.update = (a) => { lower.rotation.z = a[lo]; upper.rotation.z = a[hi]; };
  return p;
}
export const reverser = (x: Ctx) => reversing(x, 'reverser', 'reverser', 'reverserLow', 'reverserUp');
export const auxReverser = (x: Ctx) => reversing(x, 'auxReverser', 'aux', 'auxLow', 'auxUp');

export function autoFrame(x: Ctx) {
  const { M } = x, p = new Part('autoFrame', x, [-3, -4], UP, 5.4);
  const axes = [x.at('autoDriver'), x.at('reduction'), x.at('reverser'), x.at('aux')];
  const outline = x.open ? OPEN.autoFrame(x) : union(outlineOf([[6.4, 7.8], [3.2, 9.2], [-1.0, 6.0], [-5.0, 2.2], [-9.4, 1.6], [-11.4, -2.4], [-9.6, -8.4], [-4.6, -10.8], [1.0, -12.6], [5.2, -10.2], [8.8, -6.6], [7.6, -2.6], [5.0, 0.4], [5.6, 4.4]], [1.4, 1.6, 3, 2, 2, 2.4, 2.4, 3, 1.8, 2.6, 2, 2, 2.4, 1.6]), disc(0, 0, DISH + 0.55));
  // Windows left around the bearings so the reversing wheels stay in sight.
  const windows = x.open ? [] : axes.slice(1).map((a, i) => {
    const out = Math.atan2(a[1], a[0]), wide = i === 0 ? 0.95 : 1.05;
    return region([...arc(...a, 2.35, out - wide, out + wide, 18), ...arc(...a, 1.15, out + wide, out - wide, 14)]);
  });
  // An openworked frame shows the seconds wheel through its floor.
  const floor = x.open ? spokeWindows(3, 1.35, DISH - 0.45, 0.5, 0.3, 0.5) : [];
  const wells = axes.slice(2).map((a) => disc(...a, x.pitch('reverserUp') + 0.32));
  const S = slots(M.stripes, M.rhodium, M.polished, M.rhodium);
  const bores = [...axes.map((a) => circle(...a, 0.66, 32)), ...FRAME_SCREWS.map((s) => circle(...s, 0.5, 20))];
  p.solid(cut(outline, circle(0, 0, DISH, 120), ...bores, ...windows), FRAME[0], FRAME[1] - 0.2, slots(M.rhodium), { top: 0, bottom: 0.04 });
  p.solid(cut(outline, circle(0, 0, DISH, 120), ...axes.map((a) => circle(...a, 0.86, 36)), ...FRAME_SCREWS.map((s) => circle(...s, 1.12, 40)), ...windows), FRAME[1] - 0.21, FRAME[1], S, { top: 0.09 });
  // Sunk centre that carries the ball bearing; open towards the two reversing wheels.
  p.solid(cut(disc(0, 0, DISH + 0.28, 120), circle(0, 0, DISH, 120), ...wells), 4.5, FRAME[0] + 0.01, slots(M.rhodium), { top: 0 });
  p.solid(cut(disc(0, 0, DISH + 0.28, 120), circle(0, 0, 0.7, 40), ...wells, ...floor), 4.5, 4.74, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0 });
  p.turn([[0.95, 4.7], [0.95, 4.84]], M.steelPolished, undefined, 0.03);
  for (const a of axes) p.jewel(a, FRAME[1] - 0.36, FRAME[1] - 0.1, 0.66, true, 0.13);
  // Feet down to the bridges underneath.
  const [q, r] = FRAME_SCREWS as [Vec2, Vec2];
  p.solid(cut(disc(...q, 0.95, 40), circle(...q, 0.45, 20)), 3.05, FRAME[0] + 0.01, slots(M.rhodium), { top: 0 });
  p.solid(cut(disc(...r, 0.95, 40), circle(...r, 0.45, 20)), x.Z.bridge, FRAME[0] + 0.01, slots(M.rhodium), { top: 0 });
  for (const s of FRAME_SCREWS) p.screw(s, FRAME[1] - 0.2, { h: 0.3, r: 0.98, shank: 1.6 });
  p.cover = true;
  return p;
}

export function rotor(x: Ctx) {
  const { M } = x, p = new Part('rotor', x, [-8, 0], UP, 5.9);
  const g = p.shaft([0, 0]), half = 96 * DEG;
  const fan = (r0: number, r1: number, h: number): Ring => [...arc(0, 0, r1, Math.PI - h, Math.PI + h, 90), ...arc(0, 0, r0, Math.PI + h, Math.PI - h, 70)];
  // Gear under the hub, inside the frame's dish.
  p.solid(cut(wheelTeeth(x.teeth('rotor'), x.pitch('rotor'), x.phase('rotor')), circle(0, 0, 1.0, 40)), 4.9, 5.22, giltWheel(M, 3.3), { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 2.2, 60), circle(0, 0, 1.0, 40)), 5.2, 5.72, slots(M.steelPolished), { top: 0 }, g);
  const web = cut(union(fan(0.5, 13.6, half), disc(0, 0, x.open ? 2.7 : 3.7)), circle(0, 0, 1.55, 48), ...(x.open ? OPEN.rotorWindows() : [-1, 1].flatMap((s) => {
    const a = (d: number) => Math.PI + s * d * DEG;
    const w: Ring = s > 0 ? [...arc(0, 0, 11.9, a(9), a(80), 40), ...arc(0, 0, 5.4, a(74), a(14), 24)] : [...arc(0, 0, 11.9, a(80), a(9), 40), ...arc(0, 0, 5.4, a(14), a(74), 24)];
    return [round(w, 0.01, 1)];
  })));
  p.solid(web, 5.7, 5.95, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.08, bottom: 0.05 }, g);
  // Heavy rim of tungsten alloy.
  p.solid(region(fan(13.3, 16.5, half)), 5.1, 6.15, slots(M.steelGrained(16.5), M.darkSteel, M.polished, M.darkSteel), { top: 0.14, bottom: 0.1 }, g);
  // Ball bearing and its screw.
  p.mesh(lathe([[1.55, 5.6], [1.95, 5.6], [1.95, 6.02], [1.55, 6.02], [1.55, 5.6]], 60), M.steelPolished, g);
  for (let i = 0; i < 7; i++) p.turn([[0.12, 5.8], [0.17, 5.9], [0.12, 5.99]], M.casePolished, p.shaft([1.4 * Math.cos((i * TAU) / 7), 1.4 * Math.sin((i * TAU) / 7)], g), 0.05);
  p.turn([[1.24, 5.6], [1.24, 5.94]], M.steel, undefined, 0.04);
  p.screw([0, 0], 5.93, { r: 0.95, h: 0.22, slot: 0.14, shank: 0.5 });
  p.update = (a) => { g.rotation.z = a.rotor; };
  p.object.userData.rotor = g;
  return p;
}
export const rotorGroup = (p: Part) => p.object.userData.rotor as Group;
