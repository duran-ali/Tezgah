import { Group } from 'three';
import { mod } from '../../sim/calibre';
import { DEG, TAU, type Vec2 } from '../../sim/constants';
import { arc, circle, cut, disc, rect, region, rotate, round, union, type P, type Region, type Ring } from '../../geo/poly';
import { spokeWindows, wheelTeeth } from '../../geo/gear';
import { lathe } from '../../geo/solid';
import { slots } from '../materials';
import { AUTO, inPlate } from '../layout2893';
import { Part, UP, type Ctx } from './common';
import { smoothStrip, stemBore, stemSlot } from './body';
import { bridgeEngraving } from './finish';
import * as power from './power';
import { bridge, giltWheel, pinion, toothed, trainHollows } from './train';

/** Bridge side of the 2893-2: winding wheels under a crescent bridge, and the flat self-winding device on top. */

/** Level of the pinions beside the ratchet wheel, and of the wheels above it. */
const HIGH: [number, number] = [2.72, 2.87];
const PLATE: [number, number] = [2.96, 3.07];
const SLAB = 3.1;
const STOP: Vec2 = [3.72, 7.86];
const FRAME_SCREWS: Vec2[] = [[3.72, 10.0], [10.87, -8.86], [-9.75, -11.75]];
const LOW_SCREW: Vec2 = [4.7, -10.6];
const CLICK_PLATE_SCREW: Vec2 = [-2.75, 11.6];

const CLICK_PLATE = round([[0.7, 7.8], [0.6, 9.3], [-1.3, 10.4], [-1.75, 12.1], [-3.4, 12.6], [-4.0, 10.9], [-5.2, 9.7], [-5.3, 8.2], [-4.2, 7.6], [-2.4, 8.2], [-1.0, 7.4]], [0.9, 0.9, 1, 0.8, 0.8, 0.8, 0.9, 0.9, 0.9, 1.2, 0.9]);

/** Jewels sunk into the lower bridge, with their radii. */
const bearings = (x: Ctx): [Vec2, number][] => [[x.at('great'), 0.86], [x.at('autoDriver'), 0.66], [x.at('ratchetIdler'), 0.66]];

export function arbor(x: Ctx) {
  const p = power.arbor(x), core = p.object.children[1] as Group;
  p.turn([[0.55, x.Z.square[1] - 0.03], [0.55, x.Z.bridge - 0.06]], p.M.steelPolished, core, 0.04);
  return p;
}
export function ratchet(x: Ctx) {
  const { M, Z } = x, p = new Part('ratchet', x, x.at('barrel'), UP, 2.6), g = p.shaft(x.at('barrel')), R = x.pitch('ratchet');
  p.solid(cut(wheelTeeth(x.teeth('ratchet'), R, x.phase('ratchet'), { width: 0.44 }), rect(-0.7, -0.7, 0.7, 0.7)), ...Z.ratchet, slots(M.steelGrained(R), M.steelGrained(R), M.polished, M.steelPolished), { top: 0.05, bottom: 0.03 }, g);
  p.update = (a) => { g.rotation.z = a.arbor; };
  return p;
}
export function autoDriver(x: Ctx) {
  const at = x.at('autoDriver'), p = new Part('autoDriver', x, at, UP, 2.8), g = p.shaft(at);
  toothed(p, g, 'driverWheel', HIGH, { hub: 1.05, rim: 0.42, arm: 0.44, collet: 0.5 });
  pinion(p, g, 'driverPinion', 2.3, 2.7);
  p.turn([[0.3, 2.26], [0.3, 3.02], [0.12, 3.05], [0.12, x.Z.bridge - 0.14]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.autoDriver; };
  return p;
}
const steelWheel = (p: Part, g: Group, key: 'crownWheel' | 'crownIdler' | 'ratchetIdler', z: readonly [number, number], bore: number) => {
  const { x, M } = p, R = x.pitch(key);
  p.solid(cut(wheelTeeth(x.teeth(key), R, x.phase(key), { width: 0.44 }), circle(0, 0, bore, 32)), z[0], z[1], slots(M.steelGrained(R), M.steelGrained(R), M.polished, M.steelPolished), { top: 0.04, bottom: 0.03 }, g);
};
/** Wheel with a hub that runs in the click plate and rests on what lies below. */
function loose(x: Ctx, id: 'crownWheel' | 'crownIdler', foot: number) {
  const at = x.at(id), p = new Part(id, x, at, UP, 2.9), g = p.shaft(at);
  steelWheel(p, g, id, x.Z.crownWheel, 0.4);
  p.turn([[0.62, foot], [0.62, x.Z.crownWheel[1] + 0.02], [0.36, x.Z.crownWheel[1] + 0.03], [0.36, PLATE[1] + 0.02]], p.M.steelPolished, g, 0.03);
  p.update = (a) => { g.rotation.z = a[id]; };
  return p;
}
export const crownWheel = (x: Ctx) => loose(x, 'crownWheel', x.Z.crownWheel[0] - 0.03);
export const crownIdler = (x: Ctx) => loose(x, 'crownIdler', x.Z.lid[1] + 0.04);
export function ratchetIdler(x: Ctx) {
  const at = x.at('ratchetIdler'), p = new Part('ratchetIdler', x, at, UP, 2.8), g = p.shaft(at);
  steelWheel(p, g, 'ratchetIdler', HIGH, 0.3);
  pinion(p, g, 'ratchetIdlerPinion', 2.27, 2.7);
  p.turn([[0.3, x.Z.lid[1] + 0.03], [0.3, 3.02], [0.14, 3.05], [0.14, x.Z.bridge - 0.14]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.ratchetIdler; };
  return p;
}

/** Wire click: a coil around a post whose free end leans against the teeth of the intermediate ratchet wheel. */
export function click(x: Ctx) {
  const { M } = x, C = x.at('click'), W = x.at('ratchetIdler'), n = x.teeth('ratchetIdler'), p = new Part('click', x, C, UP, 2.9);
  const S = slots(M.steelPolished), g = p.shaft(C), R = x.pitch('ratchetIdler'), m = (2 * R) / n;
  // The wire leans into the space ahead of a tooth; the wheel's top moves away from it while winding.
  const seat = (() => { const near = Math.PI / 2 - 0.02, k = Math.round(((near - x.phase('ratchetIdler')) * n) / TAU - 0.5) + 0.5; return x.phase('ratchetIdler') + (k * TAU) / n; })();
  const tip: P = [W[0] + (R - 0.55 * m) * Math.cos(seat) - C[0], W[1] + (R - 0.55 * m) * Math.sin(seat) - C[1]];
  const l = Math.hypot(...tip), along = Math.atan2(tip[1], tip[0]);
  const arm = smoothStrip([[0.62 * Math.cos(along + 1.5), 0.62 * Math.sin(along + 1.5)], [tip[0] * 0.45 - 0.22, tip[1] * 0.45 - 0.05], [tip[0] * (1 - 0.25 / l), tip[1] * (1 - 0.25 / l)], tip], 0.15);
  p.solid(region(arm), 2.72, 2.85, S, { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.7, 40), circle(0, 0, 0.5, 36)), 2.72, 2.85, S, { top: 0.03, bottom: 0.03 }, p.shaft(C));
  // Anchored end, hooked behind the plate.
  p.solid(region(smoothStrip([[0.58, 0.1], [0.75, 0.9], [0.35, 1.9], [-0.35, 2.3]], 0.15)), 2.6, 2.73, S, { top: 0.03, bottom: 0.03 }, p.shaft(C));
  p.update = (a) => {
    const t = mod((a.ratchetIdler * n) / TAU, 1), lift = t < 0.8 ? Math.sin((t / 0.8) * Math.PI * 0.5) : 1 - (t - 0.8) / 0.2;
    g.rotation.z = t < 1e-6 ? 0 : (0.95 * m * lift) / l;
  };
  return p;
}
export function clickPlate(x: Ctx) {
  const { M } = x, p = new Part('clickPlate', x, [-2.2, 9.6], UP, 3), axes = [x.at('crownWheel'), x.at('crownIdler')], s = CLICK_PLATE_SCREW;
  const outline = CLICK_PLATE;
  p.solid(cut(outline, ...axes.map((a) => circle(...a, 0.38, 28)), circle(...s, 0.4, 24)), ...PLATE, slots(M.steelBrushed, M.steel, M.polished, M.steel), { top: 0.03 });
  p.solid(cut(disc(...s, 0.6, 32), circle(...s, 0.35, 20)), x.Z.plateTop, PLATE[0] + 0.01, slots(M.steel), { top: 0 });
  p.screw(s, PLATE[1], { r: 0.6, h: 0.16, slot: 0.09, shank: 0.8 });
  return p;
}

export function barrelBridge(x: Ctx) {
  const { M, L, Z } = x, B = x.at('barrel'), p = new Part('barrelBridge', x, [-7, 5], UP, 3.3), room = (k: 'crownWheel' | 'crownIdler' | 'ratchetIdler' | 'autoDriver', r: number) => disc(...x.at(k), r);
  const set = bearings(x).map(([a, r]) => circle(...a, r, 44));
  const hollows: (Region | Ring)[] = [
    disc(...B, x.pitch('barrel') + 0.75), trainHollows(x), region(stemBore(x)), stemSlot(x), room('crownWheel', 2.7), room('crownIdler', 2.0), room('ratchetIdler', 2.7), room('autoDriver', x.pitch('driverWheel') + 0.55),
    disc(...x.at('autoIdler'), 1.35), CLICK_PLATE.map(([a, b]) => [-2.4 + (a + 2.4) * 1.12, 9.7 + (b - 9.7) * 1.1] as P), disc(2.17, 9.71, 0.6), disc(...x.at('click'), 1.0), region(smoothStrip([x.at('click') as P, [-5.4, 10.2], [-6.3, 8.4]], 1.6)), region(smoothStrip([[-4.6, 12], [-3.9, 13], [-5.1, 14.7]], 1.0)),
  ];
  const stopSlot = region(smoothStrip([[2.1, 9.5], [2.2, 10.0]], 0.7));
  bridge(p, L.barrelBridge.outline, hollows, [{ z0: SLAB, z1: Z.bridge, cuts: [circle(...B, 0.62, 36), circle(...x.at('autoIdler'), 1.25, 44), circle(...CLICK_PLATE_SCREW, 0.72, 36), stopSlot, ...set] }], L.barrelBridge.screws);
  for (const [a, r] of bearings(x)) p.jewel(a, SLAB + 0.02, Z.bridge - 0.12, r, true, 0.14);
  // Bush for the barrel arbor.
  p.mesh(lathe([[0.57, SLAB], [0.95, SLAB], [0.95, SLAB + 0.02], [0.95, Z.bridge + 0.05], [0.57, Z.bridge + 0.05], [0.57, SLAB]], 44, 0.6), M.giltPolished, p.shaft(B));
  p.turn([[0.3, Z.bridge - 0.1], [0.3, Z.bridge + 0.24]], M.steelPolished, p.shaft(STOP));
  const words = bridgeEngraving(x); words.position.z = Z.bridge + 0.004; p.object.add(words);
  return p;
}
export function trainBridge(x: Ctx) {
  const { L, Z } = x, p = new Part('trainBridge', x, [2, -5], UP, 3.4);
  const js: [Vec2, number][] = [[x.at('fourth'), 0.8], [x.at('third'), 0.8], [x.at('escape'), 0.66]], mid = Z.bridge - 0.24;
  bridge(p, L.trainBridge.outline, [trainHollows(x)], [{ z0: Z.bridge0, z1: mid + 0.005, cuts: js.map(([a, r]) => circle(...a, r, 44)) }, { z0: mid, z1: Z.bridge, cuts: js.map(([a, r]) => circle(...a, r + 0.22, 48)) }], L.trainBridge.screws);
  for (const [a, r] of js) p.jewel(a, Z.bridge0 + 0.02, Z.bridge - 0.14, r, true, 0.13);
  return p;
}

/** Hacking lever: its long arm lies against the rim of the balance, almost along the tangent. */
export function stopLever(x: Ctx) {
  const { M } = x, p = new Part('stopLever', x, STOP, UP, 3.7), g = p.shaft(STOP), z: [number, number] = [x.Z.bridge + 0.05, x.Z.bridge + 0.17];
  const [bx, by] = x.at('balance'), R = x.L.balanceR, th = 173.3 * DEG, gap = 0.2;
  const at = (r: number, d = 0): P => [bx + r * Math.cos(th + d) - STOP[0], by + r * Math.sin(th + d) - STOP[1]];
  const toe = at(R + gap + 0.1), arm = smoothStrip([toe, [-0.95, -4.2], [-0.62, -2], [0, 0]], (t) => 0.42 + 0.4 * t);
  const tail = smoothStrip([[0, 0], [-0.95, 0.75], [-1.55, 1.85]], (t) => 0.8 - 0.3 * t);
  p.solid(cut(union(arm, tail, circle(0, 0, 0.75, 36)), circle(0, 0, 0.32, 24)), ...z, slots(M.steelPolished), { top: 0.03, bottom: 0.02 }, g);
  // Bent-down foot beside the rim, and the pin that meets the sliding pinion.
  p.solid(region([at(R + gap, -0.05), at(R + gap + 0.16, -0.05), at(R + gap + 0.16, 0.05), at(R + gap, 0.05)]), x.Z.rim[0] + 0.1, z[0] + 0.02, slots(M.steelPolished), { top: 0, bottom: 0.02 }, g);
  p.turn([[0.16, x.Z.crownWheel[1] + 0.06], [0.16, z[0] + 0.02]], M.steelPolished, p.shaft([-1.55, 1.85], g), 0.03);
  p.solid(cut(circle(0, 0, 0.42, 28), circle(0, 0, 0.3, 24)), z[1] + 0.005, z[1] + 0.05, slots(M.steelPolished), { top: 0.02 }, p.shaft(STOP));
  p.update = (_a, _m, pull) => { g.rotation.z = ((gap - 0.04) / 6.3) * Math.max(0, 2 * pull - 1); };
  return p;
}

export function autoBridge(x: Ctx) {
  const { M } = x, [z0, z1] = AUTO.low, p = new Part('autoBridge', x, [-3, -10.5], UP, 3.7);
  const axes = (['autoIdler', 'reduction', 'reverser', 'twin'] as const).map((k) => x.at(k));
  const outline = round([[-9.2, -7.5], [-8.6, -5.9], [-6.8, -6.0], [-5.3, -8.6], [-2.6, -9.8], [0.6, -9.2], [1.6, -8.2], [3.2, -8.8], [5.9, -9.7], [5.6, -11.8], [2.6, -10.9], [-1.2, -12.5], [-4.2, -12.3], [-7.0, -11.0], [-7.6, -9.4]], [1.1, 1.1, 1.1, 1.4, 1.4, 1.2, 1, 1.4, 1, 1, 1.4, 1.2, 1.4, 1.2, 0.8]);
  p.solid(cut(outline, ...axes.map((a) => circle(...a, 0.62, 36)), circle(...LOW_SCREW, 0.45, 20)), z0, z1, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0.05 });
  axes.forEach((a, i) => p.jewel(a, z0 + 0.02, z1 - 0.02, 0.62, true, i ? 0.14 : 0.3));
  p.screw(LOW_SCREW, z1, { r: 0.72, h: 0.2, slot: 0.11, shank: 0.9 });
  return p;
}
const pivotUp = AUTO.frame[1] - 0.04;
export function autoIdler(x: Ctx) {
  const at = x.at('autoIdler'), p = new Part('autoIdler', x, at, UP, 4.4), g = p.shaft(at);
  toothed(p, g, 'autoIdler', AUTO.a, { hub: 0.9, rim: 0.4, arm: 0.38, collet: 0.5 });
  pinion(p, g, 'autoIdlerPinion', 2.68, 2.92);
  p.turn([[0.27, 2.64], [0.27, 4.52], [0.12, 4.54], [0.12, pivotUp]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.autoIdler; };
  return p;
}
export function reduction(x: Ctx) {
  const at = x.at('reduction'), p = new Part('reduction', x, at, UP, 4), g = p.shaft(at);
  toothed(p, g, 'reductionWheel', [3.86, 3.98], { hub: 0.95, rim: 0.42, arm: 0.4, collet: 0.4 });
  pinion(p, g, 'reductionPinion', 4.32, 4.51);
  p.turn([[0.12, 3.58], [0.12, 3.76], [0.24, 3.78], [0.24, 4.52], [0.12, 4.54], [0.12, pivotUp]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.reduction; };
  return p;
}
/** Two discs on one axis that always turn against each other. Clicks between them couple whichever goes the right way to the pinion. */
export function reverser(x: Ctx) {
  const { M } = x, at = x.at('reverser'), p = new Part('reverser', x, at, UP, 4.3), low = p.shaft(at), a1 = p.shaft(at), b1 = p.shaft(at);
  const RA = x.pitch('reverserUp'), RB = x.pitch('reverserB'), [b0, bt] = AUTO.b, [a0, at1] = AUTO.a;
  p.solid(cut(wheelTeeth(x.teeth('reverserB'), RB, x.phase('reverserB')), circle(0, 0, 0.32, 24)), b0, bt, giltWheel(M, RB), { top: 0.02, bottom: 0.02 }, b1);
  p.solid(cut(wheelTeeth(x.teeth('reverserUp'), RA, x.phase('reverserUp')), ...spokeWindows(3, 0.95, RA - 0.72, 0.72, 0.22, 0.4)), a0, at1, giltWheel(M, RA), { top: 0.02, bottom: 0.02 }, a1);
  // Toothed core between the discs, fixed to the pinion, with the clicks of both discs.
  const saw: Ring = Array.from({ length: 12 }, (_, i) => { const t = (i * TAU) / 12; return [[1.3 * Math.cos(t), 1.3 * Math.sin(t)], [1.02 * Math.cos(t + 0.06), 1.02 * Math.sin(t + 0.06)]] as P[]; }).flat();
  p.solid(cut(saw, circle(0, 0, 0.24, 24)), bt + 0.03, a0 - 0.02, slots(M.steelPolished), { top: 0.02 }, low);
  for (let i = 0; i < 3; i++) {
    const t = 1.45 + (i * TAU) / 3, pivot = p.shaft([1.66 * Math.cos(t), 1.66 * Math.sin(t)], a1);
    p.solid(region(rotate(round([[-0.2, -0.16], [0.22, -0.18], [0.62, 0.24], [0.54, 0.34], [-0.1, 0.22]], 0.06), t + 1.95)), a0 - 0.06, a0 + 0.05, slots(M.steelPolished), { top: 0.02 }, pivot);
    p.turn([[0.1, a0 - 0.06], [0.1, at1 + 0.03]], M.steelPolished, pivot, 0.02);
  }
  pinion(p, low, 'reverserPinion', 3.82, 4.02);
  p.turn([[0.12, 3.58], [0.12, 3.76], [0.24, 3.78], [0.24, 4.52], [0.12, 4.54], [0.12, pivotUp]], M.steelPolished, low, 0.02);
  p.update = (a) => { low.rotation.z = a.reverserLow; a1.rotation.z = a.reverserUp; b1.rotation.z = a.reverserB; };
  return p;
}
export function twin(x: Ctx) {
  const at = x.at('twin'), p = new Part('twin', x, at, UP, 4.3), g = p.shaft(at), R = x.pitch('twinLarge');
  p.solid(cut(wheelTeeth(x.teeth('twinLarge'), R, x.phase('twinLarge')), circle(0, 0, 0.2, 24)), ...AUTO.b, giltWheel(p.M, R), { top: 0.02, bottom: 0.02 }, g);
  p.solid(region(wheelTeeth(x.teeth('twinSmall'), x.pitch('twinSmall'), x.phase('twinSmall'), { width: 0.42 })), AUTO.a[0] - 0.03, AUTO.a[1] + 0.02, slots(p.M.steelGrained(1.3), p.M.steel, p.M.polished, p.M.steelPolished), { top: 0.03, bottom: 0.03 }, g);
  p.turn([[0.12, 3.58], [0.12, 3.76], [0.3, 3.78], [0.3, 4.02], [0.62, 4.03], [0.62, 4.34], [0.24, 4.35], [0.24, 4.52], [0.12, 4.54], [0.12, pivotUp]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.twin; };
  return p;
}

export function autoFrame(x: Ctx) {
  const { M } = x, [z0, z1] = AUTO.frame, p = new Part('autoFrame', x, [-2, -8], UP, 4.8), [q1, q2, q3] = FRAME_SCREWS as [Vec2, Vec2, Vec2];
  const axes = (['autoIdler', 'reduction', 'reverser', 'twin'] as const).map((k) => x.at(k)), aux = x.at('aux'), rev = x.at('reverser'), twinAt = x.at('twin');
  const sector = round([[4.4, -3.6], [6.2, -6.2], [10.2, -7.3], [12.2, -7.7], [12.3, -9.7], [9.6, -10.9], [5.6, -12.4], [1.4, -13.9], [-3.4, -14.3], [-7.4, -13.5], [-10.6, -12.9], [-11.0, -10.4], [-10.3, -8.0], [-10.1, -5.6], [-7.6, -4.6], [-4.4, -4.2]], [2, 1.6, 2, 1, 1, 2, 3, 3, 3, 2, 1.2, 1.2, 2, 1.8, 1.6, 2]);
  const outline = inPlate(union(disc(0, 0, 6.05, 160), smoothStrip([[0.6, 2.6], [2.5, 6.6], [...q1]], (t) => 4.2 - 1.6 * t), disc(...q1, 1.45, 48), sector));
  // Windows that keep the reversing wheels in sight.
  const ringPart = (c: Vec2, r0: number, r1: number, from: number, to: number) => region([...arc(...c, r1, from * DEG, to * DEG, 22), ...arc(...c, r0, to * DEG, from * DEG, 16)]);
  const windows = [ringPart(rev, 1.1, 2.5, 150, 335), ringPart(twinAt, 1.05, 1.75, -110, 60)];
  const small = axes.map((a) => circle(...a, 0.56, 36));
  p.solid(cut(outline, circle(0, 0, 1.36, 60), circle(...aux, 1.12, 44), ...small, ...FRAME_SCREWS.map((s) => circle(...s, 0.5, 20)), ...windows), z0, z1 - 0.12, slots(M.rhodium), { top: 0, bottom: 0.03 });
  p.solid(cut(outline, circle(0, 0, 5.75, 160), circle(...aux, 1.12, 44), ...axes.map((a) => circle(...a, 0.74, 40)), ...FRAME_SCREWS.map((s) => circle(...s, 1.08, 40)), ...windows), z1 - 0.13, z1, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.06 });
  for (const a of axes) p.jewel(a, z0 + 0.02, z1 - 0.1, 0.56, true, 0.13);
  const foot = (s: Vec2, from: number) => p.solid(cut(disc(...s, 0.8, 40), circle(...s, 0.45, 20)), from, z0 + 0.01, slots(M.rhodium), { top: 0 });
  foot(q1, x.Z.bridge + 0.005); foot(q2, x.Z.plateTop); foot(q3, x.Z.bridge + 0.005);
  for (const s of FRAME_SCREWS) p.screw(s, z1 - 0.12, { r: 0.94, h: 0.22, shank: 1.2, slot: 0.14 });
  p.cover = true;
  return p;
}
export function auxReverser(x: Ctx) {
  const at = x.at('aux'), p = new Part('auxReverser', x, at, UP, 4.9), g = p.shaft(at), R = x.pitch('auxUp'), M = p.M;
  p.solid(cut(wheelTeeth(x.teeth('auxUp'), R, x.phase('auxUp')), ...spokeWindows(3, 0.95, R - 0.7, 0.6, 0.2, 0.2)), ...AUTO.gear, giltWheel(M, R), { top: 0.02, bottom: 0.02 }, g);
  pinion(p, g, 'auxPinion', 4.3, 4.92);
  p.turn([[0.5, 4.9], [0.5, 5.08], [0.14, 5.09], [0.14, 5.12]], M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.auxUp; };
  return p;
}

const BALLS = 5.62;
export function rotorBearing(x: Ctx) {
  const { M } = x, z = AUTO.frame[1] - 0.12, p = new Part('rotorBearing', x, [0, 0], UP, 5), R = x.pitch('rotor'), three = [0, 1, 2].map((i): Vec2 => [2.4 * Math.cos((i * TAU) / 3 + 0.5), 2.4 * Math.sin((i * TAU) / 3 + 0.5)]);
  // Fixed inner race, screwed to the frame.
  p.solid(cut(circle(0, 0, 3.5, 120), circle(0, 0, 1.36, 60), ...three.map((s) => circle(...s, 0.36, 20))), z + 0.005, 5.12, slots(M.steelBrushed, M.steel, M.polished, M.steelPolished), { top: 0.03 });
  p.solid(cut(circle(0, 0, 5.36, 150), circle(0, 0, 3.49, 120)), z + 0.005, 5.3, slots(M.steelGrained(5.4), M.steel, M.polished, M.steelPolished), { top: 0.05 });
  for (const s of three) p.screw(s, 5.12, { r: 0.7, h: 0.16, slot: 0.1, shank: 0.4 });
  const cage = p.shaft([0, 0]), ring = p.shaft([0, 0]), r = 0.215, zb = 5.13;
  const ball: P[] = Array.from({ length: 13 }, (_, i) => { const t = -Math.PI / 2 + (Math.PI * i) / 12; return [Math.max(0, r * Math.cos(t)), zb + r * Math.sin(t)]; });
  for (let i = 0; i < 7; i++) p.mesh(lathe(ball, 20, 1), M.casePolished, p.shaft([BALLS * Math.cos((i * TAU) / 7), BALLS * Math.sin((i * TAU) / 7)], cage));
  // Outer race with the teeth that drive the reversing wheels.
  p.solid(cut(wheelTeeth(x.teeth('rotor'), R, x.phase('rotor')), circle(0, 0, 5.88, 150)), ...AUTO.gear, giltWheel(M, R), { top: 0.02, bottom: 0.02 }, ring);
  p.solid(cut(circle(0, 0, 6.3, 150), circle(0, 0, 5.88, 150)), AUTO.gear[1] - 0.01, 5.34, slots(M.steelGrained(6.3), M.steel, M.polished, M.steelPolished), { top: 0.03 }, ring);
  p.update = (a) => { ring.rotation.z = a.rotor; cage.rotation.z = a.rotor * 0.5; };
  return p;
}
export function rotor(x: Ctx) {
  const { M } = x, p = new Part('rotor', x, [-8, 0], UP, 5.3), g = p.shaft([0, 0]), half = 90 * DEG;
  const fan = (r0: number, r1: number, h: number): Ring => [...arc(0, 0, r1, Math.PI - h, Math.PI + h, 110), ...arc(0, 0, r0, Math.PI + h, Math.PI - h, 80)];
  const web = cut(union(fan(6.6, 15.3, half), disc(0, 0, 9.4, 160)), circle(0, 0, 6.34, 150));
  p.solid(web, 5.14, 5.35, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.05, bottom: 0.04 }, g);
  // Lock ring: a quarter turn holds the weight on the bearing.
  const notches = [0, 1, 2, 3].map((i) => rotate(rect(7.15, -0.42, 8.2, 0.42), (i * TAU) / 4 + 0.785));
  p.solid(cut(circle(0, 0, 7.7, 160), circle(0, 0, 5.98, 150), ...notches), 5.355, 5.47, slots(M.steelGrained(7.7), M.steel, M.polished, M.steelPolished), { top: 0.03 }, g);
  // Heavy segment, keyed into the web by a row of small teeth.
  const keys = Array.from({ length: 17 }, (_, i) => { const t = Math.PI + (i - 8) * 10 * DEG; return rotate(rect(14.45, -0.42, 15.0, 0.42), t); });
  p.solid(union(region(fan(14.9, 17.6, half)), ...keys), 4.99, 5.5, slots(M.steelGrained(17.6), M.darkSteel, M.polished, M.darkSteel), { top: 0.09, bottom: 0.07 }, g);
  p.update = (a) => { g.rotation.z = a.rotor; };
  p.object.userData.rotor = g;
  return p;
}
