import type { Group } from 'three';
import { TAU, type Vec2 } from '../../sim/constants';
import { ROCK } from '../../sim/calibres/c7750';
import { circle, clip, cut, rect, region, rotate, round, union, type P, type Region } from '../../geo/poly';
import { pinionTeeth, wheelTeeth } from '../../geo/gear';
import { slots } from '../materials';
import { smoothStrip } from './body';
import { DOWN as D, Part, type Ctx } from './common';
import { faceTeeth, stemFrame } from './keyless';
import { giltWheel, pinion } from './train';

/** Setting works and motion works of the ETA 7750, on the dial side. */
const LEVER: [number, number] = [0.06, 0.27];
const from = ([a, b]: Vec2, pts: P[]): P[] => pts.map(([x, y]) => [x - a, y - b]);
const face = (x: Ctx) => slots(x.M.steel, x.M.steelBrushed, x.M.polished, x.M.steelPolished);
const polished = (x: Ctx) => slots(x.M.steelPolished, x.M.steelPolished, x.M.polished, x.M.steel);
const PULL = 0.18;
/** Pin on the setting lever that drops into the notches of the jumper. */
const PIN: Vec2 = [-8.4, 11.6];

function slidingPinion(x: Ctx) {
  const p = new Part('slidingPinion', x, [0, 12.6], D, 0), { outer, spin } = stemFrame(p), S = polished(x), bore = rect(-0.36, -0.36, 0.36, 0.36);
  outer.position.y = 0;
  const ring = (r: number, a: number, b: number, o = {}) => p.solid(cut(circle(0, 0, r), bore), a, b, S, { top: 0.03, bottom: 0.03, ...o }, spin);
  ring(1.15, 12.87, 13.55); ring(0.72, 12.28, 12.9, { top: 0, bottom: 0 }); ring(1.15, 11.83, 12.3);
  p.solid(faceTeeth(12, 0.75, 1.15, 0.5).map((r) => [r]), 13.55, 13.75, S, { top: 0.03 }, spin);
  p.solid(cut(wheelTeeth(x.c.spec.slidingPinion, 1.25, 0, { add: 0.9, ded: 1.4, width: 0.42 }), bore), 11.1, 11.84, S, { top: 0, bottom: 0.1 }, spin);
  p.update = (a, _m, pull) => { spin.rotation.z = -a.crown; outer.position.y = -x.L.keyless.travel * pull; };
  return p;
}

function settingLever(x: Ctx) {
  const S = x.at('settingLever'), p = new Part('settingLever', x, [-3, 15.4], D, 0.1), g = p.shaft(S);
  const shape = round([[0.55, 15.1], [0.6, 15.8], [-1.4, 16.4], [-3.8, 16.1], [-6.8, 14.9], [-9.0, 12.6], [-9.0, 11.1], [-7.8, 11.0], [-7.0, 12.0], [-5.2, 12.2], [-4.3, 12.8], [-2.9, 14.7], [-1.2, 15.1]], [0.2, 0.2, 1, 1.5, 2, 1, 0.5, 0.5, 1, 0.8, 0.8, 1, 0.5]);
  p.solid(cut(from(S, shape), circle(0, 0, 0.45, 24)), ...LEVER, face(x), { top: 0.03, bottom: 0.05 }, g);
  p.turn([[0.16, -0.44], [0.16, 0.1]], x.M.steelPolished, p.shaft([PIN[0] - S[0], PIN[1] - S[1]], g));
  // Pin in the groove of the stem.
  p.turn([[0.21, 0.24], [0.21, 1.02]], x.M.steelPolished, p.shaft([0 - S[0], 15.45 - S[1]], g));
  g.add(p.screw([0, 0], LEVER[0], { r: 0.8, h: 0.16, up: false, shank: 0.6, slot: 0.12, mat: x.M.steelPolished }));
  p.update = (_a, _m, pull) => { g.rotation.z = PULL * pull; };
  return p;
}

function yoke(x: Ctx) {
  const Y = x.at('yoke'), p = new Part('yoke', x, [4, 12.4], D, 0.1), g = p.shaft(Y);
  const arm = smoothStrip(from(Y, [[...Y], [5.4, 12.25], [3, 12.5], [0.6, 12.58], [-1.7, 12.55]]), (t) => 1.7 - 1.0 * Math.min(1, t * 1.2));
  p.solid(cut(union(arm, circle(0, 0, 1.05, 40)), circle(0, 0, 0.52, 26)), ...LEVER, face(x), { top: 0.03, bottom: 0.05 }, g);
  p.solid(region(from(Y, rect(-0.6, 12.32, 0.6, 12.84))), 0.22, 0.62, polished(x), { top: 0.02 }, g);
  p.update = (_a, _m, pull) => { g.rotation.z = (x.L.keyless.travel * pull) / Y[0]; };
  return p;
}
function yokeSpring(x: Ctx) {
  const p = new Part('yokeSpring', x, [13.6, 8.6], D, 0.1), at: Vec2 = [13.6, 8.6];
  const body = round([[12.7, 6.9], [14.8, 6.9], [14.95, 9.4], [13.6, 11.2], [12.6, 10.9]], [0.4, 0.5, 0.8, 0.5, 0.4]);
  const a = smoothStrip([[13.2, 10.9], [10.4, 11.15], [7.4, 11.1], [4.7, 11.55]], (t) => 0.5 - 0.24 * t), b = smoothStrip([[13.2, 7.3], [10.4, 7.35], [7.4, 7.3], [4.6, 7.38]], (t) => 0.5 - 0.24 * t);
  p.solid(cut(union(body, a, b), circle(...at, 0.45, 20)), LEVER[0], LEVER[1] - 0.02, face(x), { top: 0.03, bottom: 0.04 });
  p.screw(at, LEVER[0], { r: 0.85, h: 0.2, up: false, shank: 0.6, slot: 0.12 });
  return p;
}

/** Where the rocking bar stands: at the corrector until the crown is pulled out fully. */
const rock = (pull: number) => -ROCK * (1 - Math.min(1, Math.max(0, 2 * pull - 1)));
function rockingBar(x: Ctx) {
  const R = x.at('rocker'), S = x.at('setting'), end: P = [S[0] - R[0], S[1] - R[1]], p = new Part('rockingBar', x, [4, 8.6], D, 0.1), g = p.shaft(R);
  const bar = smoothStrip([[0, 0], [-2.8, -0.35], [-5.4, -1.5], end], (t) => 1.9 - 0.7 * t);
  p.solid(cut(union(bar, circle(0, 0, 1.1, 40), circle(...end, 0.85, 36)), circle(0, 0, 0.57, 28)), 0.1, 0.28, face(x), { top: 0.03, bottom: 0.04 }, g);
  p.turn([[0.41, -0.5], [0.41, 0.14]], x.M.steelPolished, p.shaft(end, g), 0.05);
  p.update = (_a, _m, pull) => { g.rotation.z = rock(pull); };
  return p;
}
function settingWheel(x: Ctx) {
  const R = x.at('rocker'), S = x.at('setting'), p = new Part('settingWheel', x, S, D, 0), lever = p.shaft(R), g = p.shaft([S[0] - R[0], S[1] - R[1]], lever), n = x.teeth('setting'), M = slots(x.M.steelPolished, x.M.steelGrained(2), x.M.polished, x.M.steel);
  p.solid(cut(wheelTeeth(n, x.pitch('setting'), x.phase('setting'), { width: 0.44 }), circle(0, 0, 0.44, 28)), -0.22, 0.09, M, { top: 0.04, bottom: 0.04 }, g);
  p.solid(cut(wheelTeeth(18, 1.3, 0, { width: 0.44 }), circle(0, 0, 0.44, 28)), -0.46, -0.21, M, { top: 0, bottom: 0.04 }, g);
  p.update = (a, _m, pull) => { lever.rotation.z = rock(pull); g.rotation.z = a.setting - lever.rotation.z; };
  return p;
}
function wheel(id: 'intermediateWheel' | 'minuteWheel' | 'dateGear' | 'drivingPinion', x: Ctx, at: Vec2, z: number, build: (p: Part, g: Group) => void, angle: (a: Parameters<NonNullable<Part['update']>>[0]) => number) {
  const p = new Part(id, x, at, D, z), g = p.shaft(at);
  build(p, g); p.update = (a) => { g.rotation.z = angle(a); };
  return p;
}
const intermediateWheel = (x: Ctx) => wheel('intermediateWheel', x, x.at('intermediate'), 0, (p, g) =>
  p.solid(cut(wheelTeeth(x.teeth('intermediate'), x.pitch('intermediate'), x.phase('intermediate'), { width: 0.44 }), circle(0, 0, 0.52, 30)), -0.25, -0.03, slots(x.M.steelPolished, x.M.steelGrained(2), x.M.polished, x.M.steel), { top: 0.03, bottom: 0.04 }, g), (a) => a.intermediate);

const PLATE: [number, number] = [-0.42, -0.26];
function jumper(x: Ctx) {
  const p = new Part('jumper', x, [6, 11], D, -0.3), S = x.at('settingLever'), T = x.at('setting'), screws: Vec2[] = [[10.9, 9.55], [5.2, 14.3]];
  const body = round([[11.8, 8.3], [12.5, 10.8], [10.2, 13.6], [6.4, 15.6], [3.6, 15.0], [2.3, 11.8], [-1.4, 11.2], [-3.0, 9.8], [-2.7, 6.9], [-0.8, 5.95], [2.6, 6.2], [5.2, 8.0], [9.0, 7.6]], [1, 1, 1.4, 1, 1, 1, 0.8, 1.2, 1.4, 1.2, 1.4, 1.2, 1.2]);
  // Three notches, one for each place of the crown, along the path of the lever's pin.
  const spots = [0, 0.25, 0.5, 0.75, 1].map((t) => rotate([[...PIN]], PULL * t, ...S)[0]!), a = spots[0]!, b = spots[4]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]), u: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n: P = [u[1], -u[0]];
  const off = (q: P, d: number, s = 0): P => [q[0] + n[0] * d + u[0] * s, q[1] + n[1] * d + u[1] * s];
  const far = n[0] < 0 ? 1 : -1, W = 0.36 * far;
  const arm = smoothStrip([[-1.8, 10.2], [-4.2, 9.6], [-6.4, 9.7], off(b, W, 0.5), off(spots[2]!, W), off(a, W, -0.35)], (t) => 0.62 - 0.24 * t);
  const teeth = [spots[1]!, spots[3]!].map((q) => region([off(q, W, -0.13), off(q, 0.05 * far), off(q, W, 0.13)]));
  const open = clip(union(circle(...T, 1.62, 50), circle(0, 8.29, 1.62, 50), [[T[0] - 1.6, T[1]], [T[0] + 1.6, T[1]], [1.6, 8.29], [-1.6, 8.29]]), rect(-4, 0, 4, 20)) as Region;
  p.solid(cut(union(body, arm, ...teeth), open, ...screws.map((s) => circle(...s, 0.4, 20))), ...PLATE, face(x), { top: 0.02, bottom: 0.05 });
  for (const s of screws) { p.turn([[0.6, PLATE[1] - 0.01], [0.6, 0.31]], x.M.steelPolished, p.shaft(s), 0.03); p.screw(s, PLATE[0], { r: 0.8, h: 0.16, up: false, shank: 0.6, slot: 0.12 }); }
  p.cover = true;
  return p;
}

// ---------- motion works ----------
const drivingPinion = (x: Ctx) => wheel('drivingPinion', x, x.at('great'), -0.2, (p, g) => {
  pinion(p, g, 'driver', -0.25, -0.05, 0.3);
  p.solid(cut(circle(0, 0, 0.95, 40), circle(0, 0, 0.3, 24)), -0.42, -0.24, polished(x), { top: 0, bottom: 0.05 }, g);
}, (a) => a.driver);

function cannon(x: Ctx) {
  const { M, Z } = x, p = new Part('cannon', x, [0, 0], D, -0.6), g = p.shaft([0, 0]), S = polished(x);
  p.solid(cut(pinionTeeth(x.teeth('cannon'), x.pitch('cannon'), x.phase('cannon')), circle(0, 0, 0.44, 32)), -0.3, 0, S, { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.72, 40), circle(0, 0, 0.44, 32)), Z.minute - 0.02, -0.28, slots(M.steelPolished), { top: 0, bottom: 0.04 }, g);
  p.solid(cut(circle(0, 0, 1.0, 40), circle(0, 0, 0.44, 32)), -0.56, -0.29, slots(M.steelPolished), { top: 0, bottom: 0.04 }, g);
  p.update = (a) => { g.rotation.z = a.cannon; };
  return p;
}
const holes3 = (r: number, h: number, a = 0.5) => [0, 1, 2].map((i) => circle(r * Math.cos((i * TAU) / 3 + a), r * Math.sin((i * TAU) / 3 + a), h, 32));
const minuteWheel = (x: Ctx) => wheel('minuteWheel', x, x.at('minute'), -0.3, (p, g) => {
  const R = x.pitch('minuteWheel');
  p.solid(cut(wheelTeeth(x.teeth('minuteWheel'), R, x.phase('minuteWheel'), { width: 0.44 }), circle(0, 0, 0.25, 20), ...holes3(R * 0.58, 0.68)), -0.25, -0.05, giltWheel(x.M, R), { top: 0.03, bottom: 0.03 }, g);
  pinion(p, g, 'minutePinion', -0.76, -0.24, 0.25);
}, (a) => a.minute);
const dateGear = (x: Ctx) => wheel('dateGear', x, x.at('dateGear'), -0.8, (p, g) => {
  const R = x.pitch('dateGear');
  p.solid(cut(wheelTeeth(x.teeth('dateGear'), R, x.phase('dateGear'), { width: 0.44 }), circle(0, 0, 0.25, 20)), -0.72, -0.58, giltWheel(x.M, R), { top: 0.02, bottom: 0.03 }, g);
  p.turn([[0.6, -0.59], [0.6, -0.5]], x.M.giltPolished, g, 0.02);
  pinion(p, g, 'datePinion', -0.96, -0.71, 0.25);
}, (a) => a.dateGear);
function hourWheel(x: Ctx) {
  const { M, Z } = x, p = new Part('hourWheel', x, [0, 0], D, -0.7), g = p.shaft([0, 0]), R = x.pitch('hourWheel'), bore = circle(0, 0, 0.76, 40);
  p.solid(cut(wheelTeeth(x.teeth('hourWheel'), R, x.phase('hourWheel'), { width: 0.44 }), bore), -0.72, -0.58, giltWheel(M, R), { top: 0.02, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 1.12, 48), bore), Z.hour - 0.06, -0.7, slots(M.giltPolished), { top: 0, bottom: 0.05 }, g);
  p.solid(cut(circle(0, 0, 1.7, 48), bore), -0.8, -0.71, giltWheel(M, 1.7), { top: 0, bottom: 0.03 }, g);
  p.update = (a) => { g.rotation.z = a.hour; };
  return p;
}

export const parts = { slidingPinion, settingLever, yoke, yokeSpring, rockingBar, settingWheel, intermediateWheel, jumper, drivingPinion, cannon, minuteWheel, dateGear, hourWheel };
