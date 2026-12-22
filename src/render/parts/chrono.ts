import type { Group } from 'three';
import type { PartId } from '../../sim/calibre';
import { DEG, TAU, type Vec2 } from '../../sim/constants';
import { mod } from '../../sim/calibre';
import { arc, circle, clip, cut, disc, rect, region, round, stroke, union, type P, type Region, type Ring } from '../../geo/poly';
import { pinionTeeth, spokeWindows, wheelTeeth } from '../../geo/gear';
import { lathe } from '../../geo/solid';
import { slots } from '../materials';
import { Part, UP, type Ctx } from './common';
import { shock, smoothStrip } from './body';
import { bridgeEngraving } from './finish';
import * as power from './power';
import { clubTeeth, giltWheel, pinion, toothed } from './train';

/** Bridge side of the ETA 7750: train, chronograph and self-winding device. Heights from the plate upwards. */
const CAM: [number, number][] = [[3.5, 3.72], [3.76, 3.98], [4.02, 4.3]];
const SLAB: [number, number] = [3.64, 4.04];
const WHEEL: [number, number] = [4.08, 4.2];
const HEART: [number, number] = [4.42, 4.62];
const HAMMER: [number, number] = [4.66, 4.84];
const FLOOR: [number, number] = [4.9, 5.04];
const FRAME: [number, number] = [5.3, 5.74];
const DISH = 3.78;
/** Chronograph wheel: 200 teeth, driven by the 25-leaf end of the oscillating pinion. */
const CHRONO_R = 4.331, UPPER_R = 0.541;
const SLAB_SCREWS: Vec2[] = [[-7.6, 10.4], [-6.3, -9.4]], FRAME_SCREWS: Vec2[] = [[-8.6, 5.7], [-7.4, -4.4], [5.5, -1.7]];

const steel = (x: Ctx, r = 6) => slots(x.M.steelGrained(r), x.M.steel, x.M.polished, x.M.steelPolished);
const flat = (x: Ctx) => slots(x.M.steelBrushed, x.M.steel, x.M.polished, x.M.steelPolished);
const from = ([a, b]: Vec2, pts: P[]): P[] => pts.map(([x, y]) => [x - a, y - b]);
const hole = (at: Vec2, r: number, n = 32) => circle(...at, r, n);

/** Slot for the pinions on the stem. The sliding pinion travels far: it has three places to be. */
export const slot7750 = union(rect(-1.95, 13.7, 1.95, 15.1), rect(-1.72, 8.6, 1.72, 13.9));

function plate(x: Ctx) {
  const { M, L, Z } = x, p = new Part('plate', x, [0, 0], UP.clone().negate(), 0.5);
  const bore = rect(-0.62, 15.0, 0.62, 20);
  const holes = [...L.plate.holes.map(([a, b, r]) => circle(a, b, r, 28)), ...L.plate.views.map(([a, b, r]) => circle(a, b, r, 30)), ...L.plate.screws.map((s) => hole(s, 0.5, 20)), hole(x.at('minuteCounter'), 0.4, 20)];
  const jewels = (['great', 'third', 'fourth', 'escape', 'pallet', 'oscillator'] as const).map((k) => ({ at: x.at(k), r: k === 'great' ? 0.72 : 0.6, hole: k === 'great' ? 0.33 : k === 'fourth' ? 0.2 : 0.12 }));
  const through = [slot7750, ...holes, circle(0, 0, 0.62, 36), hole(x.at('balance'), 1.3, 40), ...jewels.map((j) => hole(j.at, j.r)), hole(x.at('barrel'), 1.3, 40)];
  const base = disc(0, 0, 18.3, 220);
  const recess = union(disc(0, 0, 2.7), disc(...x.at('great'), 2.3), disc(...x.at('minute'), 3.75), disc(...x.at('intermediate'), 2.2), disc(...x.at('hourCounter'), 3.0), disc(...x.at('barrel'), 1.5), disc(...x.at('dateGear'), 1.2),
    region(round([[-3.9, 4.2], [3.6, 4.2], [6.0, 7.0], [15.2, 6.2], [15.6, 9.4], [11.4, 14.0], [5.8, 17.4], [-3.2, 17.7], [-9.8, 14.6], [-10.6, 10.4], [-5.6, 8.4]], [1.6, 1.4, 1, 0.8, 1, 2, 1, 1, 1.2, 1, 1.6])));
  p.solid(cut(base, recess, ...through), Z.plateDial, Z.recess, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.08 });
  p.solid(cut(base, ...through), Z.recess - 0.01, Z.floor, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0 });
  const well = (at: Vec2, r: number) => disc(...at, r);
  const pockets = union(well(x.at('barrel'), x.pitch('barrel') + 0.4), well(x.at('escape'), x.c.spec.escape.radius + 0.4), well(x.at('fourth'), x.pitch('fourthWheel') + 0.45), well(x.at('third'), x.pitch('thirdWheel') + 0.45),
    well(x.at('great'), x.pitch('greatPinion') + 0.6), well(x.at('oscillator'), 1.1), region(stroke([[...x.at('pallet')], [...x.at('balance')]], 5.2)), well(x.at('balance'), L.balanceR - 0.4));
  p.solid(cut(disc(0, 0, 17.85, 220), pockets, bore, slot7750, ...holes), Z.floor - 0.01, Z.plateTop, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0.07 });
  for (const j of jewels) p.jewel(j.at, 0.34, 0.7, j.r, false, j.hole);
  shock(p, x.at('balance'), 0.36, false);
  const post = (at: Vec2, r: number, z: number) => p.turn([[r, z], [r, Z.recess]], M.steelPolished, p.shaft(at));
  post(x.at('yoke'), 0.5, 0.1); post(x.at('settingLever'), 0.42, 0.1); post(x.at('rocker'), 0.55, 0.1); post(x.at('intermediate'), 0.5, -0.36); post(x.at('minute'), 0.24, -0.78);
  post(x.at('dateGear'), 0.24, -1.02); post(x.at('dateWheel'), 0.3, -1.02); post(x.at('dayWheel'), 0.3, -1.02); post(x.at('hourCounter'), 0.5, 0.2);
  // Tube for the hands' wheels; the chronograph arbor turns inside it.
  p.mesh(lathe([[0.27, -2.2], [0.42, -2.2], [0.42, 0.3], [0.64, 0.3], [0.64, 0.75], [0.27, 0.75], [0.27, -2.2]], 40), M.giltPolished);
  return p;
}

// ---------- train ----------
function barrel(x: Ctx) {
  const p = power.barrel(x), g = p.object.children[0] as Group;
  // Reaches through the plate and drives the hour counter.
  pinion(p, g, 'hourDriver', -0.46, 0.3, 0.64);
  p.turn([[0.95, 0.28], [0.95, x.Z.drum + 0.02]], x.M.giltPolished, g, 0.02);
  return p;
}
function wheel(id: PartId, x: Ctx, at: Vec2, build: (p: Part, g: Group) => void, angle: (a: Parameters<NonNullable<Part['update']>>[0]) => number, z = 2) {
  const p = new Part(id, x, at, UP, z), g = p.shaft(at);
  build(p, g);
  p.update = (a) => { g.rotation.z = angle(a); };
  return p;
}
const shaftSteps = (p: Part, g: Group, steps: P[]) => p.turn(steps, p.M.steelPolished, g, 0.02);

const escapeWheel = (x: Ctx) => wheel('escapeWheel', x, x.at('escape'), (p, g) => {
  const R = x.c.spec.escape.radius;
  p.solid(cut(clubTeeth(x), ...spokeWindows(4, 0.62, R * 0.655, 0.3, 0.18)), ...x.Z.escape, slots(x.M.steelPolished, x.M.steelGrained(3.2), x.M.polished, x.M.steelPolished), { top: 0.02, bottom: 0.02 }, g);
  pinion(p, g, 'escapePinion', 1.16, 1.5);
  shaftSteps(p, g, [[0.1, 0.4], [0.1, 0.72], [0.2, 0.78], [0.2, 2.4], [0.1, 2.46], [0.1, 2.96]]);
}, (a) => a.escape, 1);
const fourthWheel = (x: Ctx) => wheel('fourthWheel', x, x.at('fourth'), (p, g) => {
  toothed(p, g, 'fourthWheel', x.Z.fourth, { hub: 0.9, rim: 0.5, arm: 0.4 });
  pinion(p, g, 'fourthPinion', 1.4, 1.74);
  shaftSteps(p, g, [[0.09, -3.0], [0.13, -2.6], [0.13, 0.74], [0.27, 0.78], [0.27, 2.4], [0.12, 2.46], [0.12, 2.96]]);
}, (a) => a.fourth);
const thirdWheel = (x: Ctx) => wheel('thirdWheel', x, x.at('third'), (p, g) => {
  toothed(p, g, 'thirdWheel', x.Z.third, { hub: 0.95, rim: 0.5, arm: 0.42 });
  pinion(p, g, 'thirdPinion', 2.1, 2.4);
  shaftSteps(p, g, [[0.12, 0.4], [0.12, 0.72], [0.32, 0.76], [0.32, 2.42], [0.12, 2.46], [0.12, 2.96]]);
}, (a) => a.third);
const greatWheel = (x: Ctx) => wheel('greatWheel', x, x.at('great'), (p, g) => {
  toothed(p, g, 'greatWheel', x.Z.centre, { hub: 1.7, rim: 0.55, arm: 0.6 });
  pinion(p, g, 'greatPinion', 1.68, 2.16);
  shaftSteps(p, g, [[0.3, -0.46], [0.3, 0.74], [0.6, 0.78], [0.6, 2.4], [0.14, 2.46], [0.14, 2.96]]);
}, (a) => a.great);

const STOP: P[] = [[1.75, 12.9], [2.5, 9.0], [2.9, 4.6], [3.1, 0.2], [4.0, -2.4]];
function stopLever(x: Ctx) {
  const p = new Part('stopLever', x, [2.9, 5], UP, 2), g = p.shaft([0, 0]);
  p.solid(union(smoothStrip(STOP, (t) => 1.0 - 0.45 * t), circle(2.5, 9.0, 0.85, 36)), 1.66, 1.82, flat(x), { top: 0.03, bottom: 0.03 }, g);
  // Bent-up finger that brakes the rim of the balance.
  p.solid(region(round([[3.75, -2.75], [4.35, -2.35], [4.2, -2.1], [3.6, -2.5]], 0.05)), 1.8, 2.42, slots(x.M.steelPolished), { top: 0.03 }, g);
  p.turn([[0.34, 1.5], [0.34, 1.98]], x.M.steelPolished, p.shaft([2.5, 9.0]));
  p.update = (_a, _m, pull) => { const t = Math.max(0, 2 * pull - 1); g.position.set(0.26 * t, -0.24 * t, 0); };
  return p;
}

function barrelBridge(x: Ctx) {
  const { M, L, Z } = x, { outline, screws } = L.barrelBridge, p = new Part('barrelBridge', x, [-3, 2], UP, 3);
  const swing = disc(...x.at('balance'), L.balanceR + 0.25), B = x.at('barrel'), W = x.at('crownWheel');
  const bearings: [Vec2, number][] = [[x.at('great'), 0.8], [x.at('third'), 0.76], [x.at('fourth'), 0.76], [x.at('escape'), 0.7], [[0, 0], 0.8]];
  const room = (at: Vec2, r: number) => disc(...at, r);
  const hollow = [room(B, x.pitch('barrel') + 0.4), room(x.at('great'), x.pitch('greatWheel') + 0.4), room(x.at('third'), x.pitch('thirdWheel') + 0.4), room(x.at('fourth'), x.pitch('fourthWheel') + 0.4), room(x.at('escape'), 3.7),
    room(x.at('oscillator'), 1.1), region(stroke([[...x.at('escape')], [...x.at('pallet')]], 5.4)), rect(-0.62, 15, 0.62, 20), slot7750, region(stroke(STOP, 2.1)), hole([2.5, 9.0], 1.3), disc(0, 0, 1.4)];
  const window = clip(slot7750, rect(-3, 8, 3, 15.2));
  const cuts = [hole(B, 1.15, 40), window, hole(x.at('oscillator'), 1.05), hole(x.at('minuteCounter'), 0.34, 20), hole([12.0, 3.6], 1.35, 40), hole([-11.6, -9.6], 1.6, 44), hole([-1.7, -12.4], 0.5)];
  p.solid(cut(outline, swing, ...hollow, ...screws.map((s) => hole(s, 0.5, 20))), Z.plateTop, Z.bridge0, slots(M.rhodium), { top: 0 });
  p.solid(cut(outline, swing, ...cuts, ...screws.map((s) => hole(s, 0.5, 20)), ...bearings.map(([a, r]) => hole(a, r, 40))), Z.bridge0 - 0.01, 2.86, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0 });
  p.solid(cut(outline, swing, ...cuts, disc(...W, x.pitch('crownWheel') + 0.4), ...screws.map((s) => hole(s, 1.15, 44)), ...bearings.map(([a, r]) => hole(a, r + 0.2, 44))), 2.85, Z.bridge, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0.07 });
  for (const [a, r] of bearings) p.jewel(a, Z.bridge0 + 0.03, 2.9, r, true, a[0] === 0 && a[1] === 0 ? 0.22 : 0.14);
  for (const s of screws) p.screw(s, 2.86, { h: 0.32, r: 1.0 });
  const post = (at: Vec2, r: number, z: number) => p.turn([[r, 2.9], [r, z]], M.steelPolished, p.shaft(at), 0.04);
  post(x.at('counterDrive'), 0.3, 3.98); post(x.at('lock'), 0.55, 3.98); post(x.at('lever'), 0.7, 4.06); post(x.at('detent'), 0.5, 4.52);
  p.cover = true;
  return p;
}

// ---------- winding ----------
function counterDriver(x: Ctx) {
  return wheel('counterDriver', x, x.at('counterDrive'), (p, g) => {
    const R = x.pitch('counterDrive');
    p.solid(cut(wheelTeeth(x.teeth('counterDrive'), R, x.phase('counterDrive'), { width: 0.4, add: 1.1, ded: 1.3 }), circle(0, 0, 0.32, 24)), 3.74, 3.92, giltWheel(x.M, R), { top: 0.03, bottom: 0.03 }, g);
    p.turn([[0.75, 3.1], [0.75, 3.94]], x.M.giltPolished, g, 0.04);
  }, (a) => a.counterDrive, 3.6);
}
function clickSpring(x: Ctx) {
  const C = x.at('click'), p = new Part('clickSpring', x, C, UP, 3.1), foot: Vec2 = [-11.2, -12.6], g = p.shaft(foot), B = x.at('barrel');
  const n = x.teeth('ratchet'), R = x.pitch('ratchet');
  // The tip rests in a gap of the ratchet wheel.
  const near = 231 * DEG, gap = near + ((0.5 - mod(((near - x.phase('ratchet')) * n) / TAU, 1)) * TAU) / n, tip: P = [B[0] + (R - 0.05) * Math.cos(gap), B[1] + (R - 0.05) * Math.sin(gap)];
  const wire = smoothStrip(from(foot, [[-10.7, -13.1], [...foot], [-12.4, -8.4], [-13.7, -4.0], [-14.0, -3.0], [-13.5, -2.5], tip]), 0.24, 8);
  p.solid(region(wire), 3.13, 3.32, slots(x.M.steelPolished), { top: 0.07, bottom: 0.07 }, g);
  p.turn([[0.45, 3.04], [0.45, 3.36]], x.M.steelPolished, p.shaft([-11.2, -12.6]), 0.05);
  p.update = (a) => {
    const t = mod((-a.arbor * n) / TAU, 1), lift = t < 0.8 ? Math.sin((t / 0.8) * Math.PI * 0.5) : 1 - (t - 0.8) / 0.2;
    g.rotation.z = t < 1e-6 ? 0 : 0.026 * lift;
  };
  return p;
}
const crownWheel = (x: Ctx) => wheel('crownWheel', x, x.at('crownWheel'), (p, g) => {
  p.solid(cut(wheelTeeth(x.teeth('crownWheel'), x.pitch('crownWheel'), x.phase('crownWheel'), { width: 0.42 }), circle(0, 0, 3.86, 90)), ...x.Z.crownWheel, steel(x, 5), { top: 0.05, bottom: 0.04 }, g);
}, (a) => a.crownWheel, 3.2);
function crownCore(x: Ctx) {
  const { M } = x, W = x.at('crownWheel'), p = new Part('crownCore', x, W, UP, 3.4), g = p.shaft(W), sc: P[] = [[-2.3, 0.6], [2.3, -0.6]];
  p.solid(cut(circle(0, 0, 3.8, 90), circle(0, 0, 0.5, 24), ...sc.map(([a, b]) => circle(a, b, 0.82, 30))), 2.95, 3.3, steel(x, 3.8), { top: 0.06 }, g);
  p.solid(cut(circle(0, 0, 3.7, 90), circle(0, 0, 0.5, 24), ...sc.map(([a, b]) => circle(a, b, 0.4, 20))), 2.88, 3.12, slots(M.steel), { top: 0 }, g);
  p.solid(cut(circle(0, 0, 4.1, 90), circle(0, 0, 3.7, 90)), 3.36, 3.4, slots(M.steelPolished), { top: 0.01 }, g);
  p.solid(cut(circle(0, 0, 4.1, 90), circle(0, 0, 0.5, 24), ...sc.map(([a, b]) => circle(a, b, 0.82, 30))), 3.29, 3.37, steel(x, 3.8), { top: 0.01 }, g);
  p.turn([[0.7, 2.9], [0.7, 4.3]], M.steelPolished, g, 0.05);
  for (const [a, b] of sc) p.screw([W[0] + a, W[1] + b], 3.12, { r: 0.76, h: 0.24, slot: 0.11, shank: 0.4 });
  return p;
}
function ratchet(x: Ctx) {
  const B = x.at('barrel'), p = new Part('ratchet', x, B, UP, 3.3), g = p.shaft(B), R = x.pitch('ratchet');
  const win = [0, 1, 2, 3].map((i) => circle(3.35 * Math.cos((i * TAU) / 4 + 0.5), 3.35 * Math.sin((i * TAU) / 4 + 0.5), 0.95, 40));
  p.solid(cut(wheelTeeth(x.teeth('ratchet'), R, x.phase('ratchet'), { width: 0.44 }), rect(-0.7, -0.7, 0.7, 0.7), ...win), ...x.Z.ratchet, steel(x, 6), { top: 0.05, bottom: 0.03 }, g);
  const s = p.screw(B, x.Z.ratchet[1], { r: 1.2, h: 0.2, slot: 0.13, shank: 0.4 });
  p.update = (a) => { g.rotation.z = a.arbor; s.rotation.z = a.arbor; };
  return p;
}

// ---------- chronograph ----------
/** The cam snaps between two positions, a little beyond its middle on the way. */
const camAngle = (clutch: number) => (0.14 - 0.28 * clutch) * -1;

function camJumper(x: Ctx) {
  const p = new Part('camJumper', x, [-12, 6], UP, 3.5), g = p.shaft([-13.8, 5.8]);
  const foot = smoothStrip([[-15.7, 1.7], [-15.0, 4.2], [-14.2, 6.6], [-12.9, 9.5]], (t) => 1.9 - 1.0 * Math.sin(Math.PI * t) * 0.4);
  const arm = stroke([[-14.4, 5.9], [-9, 5.72], [-4, 5.7], [0.9, 5.72]] as P[], (t) => 0.95 - 0.45 * t);
  const nose = round([[-0.45, 5.7], [0, 6.62], [0.45, 5.7]], [0, 0.1, 0]);
  const fix: Vec2[] = [[-15.7, 1.7], [-12.9, 9.5]];
  const body = cut(union(foot, ...fix.map((f) => disc(...f, 0.98, 40)), arm, nose), ...fix.map((f) => hole(f, 0.4, 20)));
  p.solid(body.map((poly) => poly.map((r) => from([-13.8, 5.8], r as P[]))) as Region, 3.44, 3.58, flat(x), { top: 0.03, bottom: 0.03 }, g);
  for (const f of fix) { p.turn([[0.85, 3.02], [0.85, 3.45]], x.M.steelPolished, p.shaft(f), 0.04); p.screw(f, 3.58, { r: 0.8, h: 0.24, slot: 0.11, shank: 0.4 }); }
  p.update = (a) => { g.rotation.z = -0.03 * Math.sin(Math.PI * a.clutch); };
  return p;
}
function chronoCam(x: Ctx) {
  const { M } = x, W = x.at('crownWheel'), p = new Part('chronoCam', x, W, UP, 4), g = p.shaft(W), bore = circle(0, 0, 0.72, 32);
  const at = (r: number, d: number): P => [r * Math.cos(d * DEG), r * Math.sin(d * DEG)];
  // Bottom plate: two notches side by side for the jumper.
  const low = round([at(3.1, 20), at(2.6, 80), at(3.0, 150), at(3.2, 215), at(3.55, 250), at(3.5, 255), at(3.05, 262), at(3.42, 270), at(3.05, 278), at(3.5, 285), at(3.55, 290), at(3.3, 325)], [1, 1, 1, 1, 0.3, 0.2, 0.12, 0.12, 0.12, 0.2, 0.3, 1]);
  const mid = round([at(3.3, 12), at(2.5, 60), at(3.6, 118), at(2.4, 165), at(3.1, 205), at(2.5, 246), at(3.2, 262), at(3.0, 300), at(2.3, 338)], [0.7, 1, 0.6, 1, 0.8, 0.5, 0.4, 1, 0.8]);
  const top = round([at(3.4, 0), at(2.5, 48), at(2.7, 112), at(4.3, 176), at(3.3, 205), at(2.5, 262), at(2.4, 300)], [0.5, 1, 1, 0.25, 0.5, 1, 1.2]);
  const S = steel(x, 4);
  p.solid(cut(low, bore), ...CAM[0]!, S, { top: 0.04, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 1.9, 48), bore), 3.7, 4.04, slots(M.steel), { top: 0 }, g);
  p.solid(cut(mid, bore), ...CAM[1]!, S, { top: 0.04, bottom: 0.03 }, g);
  p.solid(cut(top, bore), ...CAM[2]!, S, { top: 0.06, bottom: 0.03 }, g);
  p.screw(W, 4.3, { r: 1.28, h: 0.2, slot: 0.13, shank: 0.4 });
  p.update = (a) => { g.rotation.z = camAngle(a.clutch); };
  return p;
}
function detent(x: Ctx) {
  const D = x.at('detent'), p = new Part('detent', x, D, UP, 4.3), g = p.shaft(D);
  const arm = smoothStrip(from(D, [[-9.1, 14.9], [-8.1, 13.4], [...D], [-4.9, 12.3], [-4.1, 11.4]]), (t) => 0.95 + 0.7 * Math.sin(Math.PI * t) ** 2);
  p.solid(cut(union(arm, circle(0, 0, 0.98, 40)), circle(0, 0, 0.52, 24)), 4.32, 4.48, flat(x), { top: 0.03, bottom: 0.03 }, g);
  // Bent-down tab the pusher works on.
  p.solid(region(round([[-3.1, 2.0], [-2.1, 2.6], [-1.95, 2.35], [-2.95, 1.75]], 0.05)), 3.2, 4.34, slots(x.M.steelPolished), { top: 0 }, g);
  p.turn([[0.78, 4.5], [0.78, 4.6]], x.M.steelPolished, p.shaft(D), 0.03);
  p.update = (a) => { g.rotation.z = 0.1 * a.pushB; };
  return p;
}
const autoDriver = (x: Ctx) => wheel('autoDriver', x, x.at('autoDriver'), (p, g) => {
  toothed(p, g, 'driverWheel', [3.44, 3.57], { hub: 1.3, rim: 0.7, arm: 0.6 });
  pinion(p, g, 'driverPinion', 3.09, 3.38);
  shaftSteps(p, g, [[0.14, 2.9], [0.14, 3.06], [0.45, 3.08], [0.45, 3.6], [0.14, 3.63], [0.14, 3.98]]);
}, (a) => a.autoDriver, 3.4);
function frictionSpring(x: Ctx) {
  const p = new Part('frictionSpring', x, [0, 0], UP, 3.3), S = slots(x.M.steelPolished);
  p.solid(cut(union(circle(0, 0, 0.95, 40), round(rect(-0.5, -2.5, 0.5, 2.5), 0.45)), circle(0, 0, 0.42, 28)), 3.05, 3.16, S, { top: 0.02 });
  for (const s of [1, -1]) {
    p.solid(region(smoothStrip([[0, 2.2 * s], [0.75, 1.9 * s], [0.9, 0.9 * s], [0.28, 0.25 * s]], 0.2)), 3.44, 3.54, S, { top: 0.02, bottom: 0.02 });
    p.turn([[0.26, 3.14], [0.26, 3.56]], x.M.steelPolished, p.shaft([0, 2.2 * s]), 0.03);
  }
  return p;
}
function chronoLock(x: Ctx) {
  const K = x.at('lock'), p = new Part('chronoLock', x, K, UP, 4), g = p.shaft(K);
  const arm = smoothStrip(from(K, [[...K], [6.1, 7.2], [5.35, 4.2], [5.0, 1.8], [4.85, -0.1]]), (t) => 2.2 - 1.55 * Math.min(1, t * 1.15));
  p.solid(cut(union(arm, circle(0, 0, 1.25, 44)), circle(0, 0, 0.45, 24), circle(-1.15, -4.4, 0.28, 20)), 3.98, 4.08, flat(x), { top: 0.02, bottom: 0.02 }, g);
  // Tip bent up to the rim of the chronograph wheel.
  p.solid(region(round(from(K, [[4.56, -0.45], [5.0, -0.45], [5.05, 0.3], [4.62, 0.3]]), 0.06)), 4.02, 4.24, slots(x.M.steelPolished), { top: 0.03 }, g);
  p.solid(region(smoothStrip(from(K, [[7.6, 9.4], [9.4, 6.4], [12.2, 3.4], [13.2, 2.6]]), 0.16)), 3.6, 3.96, slots(x.M.steelPolished), { top: 0.03, bottom: 0.03 }, g);
  p.screw(K, 4.08, { r: 1.0, h: 0.24, slot: 0.12, shank: 0.5 });
  p.update = (a) => { g.rotation.z = 0.02 - 0.031 * a.brake; };
  return p;
}
const chronoOutline = (): Region => {
  const back = round([[-5.9, 11.7], [-7.4, 22], [-24, 22], [-24, -24], [-3.6, -24], [-4.2, -12.8], [4.3, -4.1], [6.3, -2.9], [6.6, -1.2], [5.4, -0.5], [4.4, -1.3], [0, 0], [-2.7, 2.5], [-4.3, 3.6], [-4.5, 7.2], [-5.4, 9.6]], [0.6, 0, 0, 0, 0, 0.7, 1, 0.9, 0.8, 0.4, 0.3, 0, 0.6, 0.8, 1.4, 1.6]);
  return clip(cut(back, circle(0, 0, 3.25, 80)), circle(1.0, 0, 14.6, 200));
};
function chronoBridge(x: Ctx) {
  const { M } = x, p = new Part('chronoBridge', x, [-7, 0], UP, 3.9), o = chronoOutline();
  const R1 = x.at('autoDriver'), R3 = x.at('reverser'), bush = x.at('reduction');
  const holes = [hole(x.at('oscillator'), 1.0), hole(bush, 0.98, 40), hole([-10.4, 7.0], 0.95, 36), hole([-10.0, -7.4], 0.95, 36), hole([-2.0, -7.4], 0.5, 28)];
  const jewels: [Vec2, number][] = [[R1, 0.62], [R3, 0.62]];
  p.solid(cut(o, ...holes, ...jewels.map(([a, r]) => hole(a, r)), ...SLAB_SCREWS.map((s) => hole(s, 0.45, 20))), SLAB[0], SLAB[1] - 0.18, slots(M.rhodium), { top: 0, bottom: 0.04 });
  p.solid(cut(o, ...holes, ...jewels.map(([a, r]) => hole(a, r + 0.18)), ...SLAB_SCREWS.map((s) => hole(s, 1.05, 40))), SLAB[1] - 0.19, SLAB[1], slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.07 });
  for (const [a, r] of jewels) p.jewel(a, SLAB[0] + 0.02, SLAB[1] - 0.06, r, true, 0.14);
  p.solid(cut(circle(...bush, 1.3, 48), hole(bush, 0.92, 40)), SLAB[1] - 0.01, SLAB[1] + 0.05, slots(M.steelPolished), { top: 0.03 });
  for (const s of [...SLAB_SCREWS, FRAME_SCREWS[2]!]) p.solid(cut(circle(...s, s === FRAME_SCREWS[2] ? 0.7 : 0.95, 40), hole(s, 0.35, 20)), 3.02, SLAB[0] + 0.01, slots(M.rhodium), { top: 0 });
  for (const s of SLAB_SCREWS) p.screw(s, SLAB[1] - 0.18, { r: 0.92, h: 0.26, slot: 0.12, shank: 0.8 });
  const post = (at: Vec2, r: number, z: number) => p.turn([[r, SLAB[1] - 0.02], [r, z]], M.steelPolished, p.shaft(at), 0.04);
  post(x.at('hammer'), 0.5, 4.96); post(x.at('clutch'), 0.42, 4.5);
  p.cover = true;
  return p;
}
function leverSpring(x: Ctx) {
  const p = new Part('leverSpring', x, [0, 17], UP, 3.2), at = (r: number, d: number): P => [r * Math.cos(d * DEG), r * Math.sin(d * DEG)];
  const wire = stroke([at(15.7, 54), at(16.9, 57), ...arc(0, 0, 17.2, 60 * DEG, 120 * DEG, 40), at(16.9, 123), at(15.7, 126)], 0.24), S = slots(x.M.steelPolished);
  p.solid(region(wire), 3.1, 3.32, S, { top: 0.09, bottom: 0.09 });
  for (const d of [76, 104]) p.turn([[0.36, 3.02], [0.36, 3.4]], x.M.steelPolished, p.shaft(at(16.75, d)), 0.05);
  return p;
}
function operatingLever(x: Ctx) {
  const V = x.at('lever'), p = new Part('operatingLever', x, V, UP, 4.1), g = p.shaft(V);
  const body = round(from(V, [[10.2, 8.3], [12.0, 8.5], [14.4, 4.2], [16.1, 4.9], [15.4, 7.7], [13.0, 10.9], [10.6, 13.6], [8.7, 15.1], [6.6, 14.9], [3.0, 12.6], [3.2, 11.4], [6.8, 12.9], [8.9, 12.2], [9.4, 9.6]]), [0.7, 0.8, 0.7, 0.8, 1.2, 2, 1, 0.5, 0.9, 0.3, 0.3, 1.2, 1, 0.8]);
  p.solid(cut(body, circle(0, 0, 0.62, 28), circle(3.2, -2.8, 0.28, 20), circle(4.3, -4.4, 0.5, 26)), 4.08, 4.26, flat(x), { top: 0.04, bottom: 0.03 }, g);
  p.solid(region(round(from(V, [[8.2, 15.35], [9.75, 14.4], [9.55, 14.1], [8.0, 15.05]]), 0.05)), 3.16, 4.1, slots(x.M.steelPolished), { top: 0 }, g);
  p.screw(V, 4.26, { r: 1.12, h: 0.24, slot: 0.13, shank: 0.6 });
  p.update = (a) => { g.rotation.z = 0.055 * a.pushA; };
  return p;
}

/** Heart cam: pressed by a flat face it always turns the same side up. Points away from the hammer at rest. */
export const heart = (k = 1): Ring => {
  const n = 40, out: P[] = [];
  for (let i = -n; i < n; i++) { const t = (i / n) * Math.PI, r = k * (0.75 + 0.557 * Math.abs(t)); out.push([-r * Math.sin(t), r * Math.cos(t)]); }
  return out;
};
/** Height of the hammer's face above the axes when it rests on both hearts. */
const FACE = 0.9;
const heartOn = (p: Part, g: Group, z: readonly [number, number]) => {
  p.solid(cut(heart(), circle(0, 0, 0.25, 20)), ...z, slots(p.M.steelGrained(2.4), p.M.steel, p.M.polished, p.M.steelPolished), { top: 0.03, bottom: 0.03 }, g);
  p.solid(region(Array.from({ length: 6 }, (_, i) => [0.42 * Math.cos((i * TAU) / 6), 0.42 * Math.sin((i * TAU) / 6)] as P)), z[1] - 0.01, z[1] + 0.12, slots(p.M.steelPolished), { top: 0.02 }, g);
};
const chronoWheel = (x: Ctx) => wheel('chronoWheel', x, [0, 0], (p, g) => {
  const { M } = x;
  p.solid(cut(wheelTeeth(200, CHRONO_R, 0, { width: 0.46 }), ...spokeWindows(5, 1.75, CHRONO_R - 0.75, 0.55, 0.25, 0.3)), ...WHEEL, giltWheel(M, CHRONO_R), { top: 0.015, bottom: 0.015 }, g);
  p.turn([[0.75, 3.7], [0.75, 4.1]], M.steelPolished, g, 0.03);
  p.turn([[0.6, 4.18], [0.6, HEART[0]]], M.steelPolished, g, 0.02);
  heartOn(p, g, HEART);
  // Springy finger that moves the minute counter.
  const a = 37 * DEG, pt = (r: number, d: number): P => [r * Math.cos(a + d), r * Math.sin(a + d)];
  p.solid(region(smoothStrip([pt(0.6, -1.6), pt(1.7, -1.3), pt(2.35, -0.6), pt(2.3, -0.12), pt(2.82, 0)], 0.13)), 3.78, 3.92, slots(M.steelPolished), { top: 0.02, bottom: 0.02 }, g);
  shaftSteps(p, g, [[0.13, -3.95], [0.19, -3.6], [0.19, 3.6], [0.26, 3.64], [0.26, 4.76], [0.12, 4.8], [0.12, 4.98]]);
}, (a) => a.chrono, 4.2);
const minuteCounter = (x: Ctx) => wheel('minuteCounter', x, x.at('minuteCounter'), (p, g) => {
  const R = x.pitch('minuteCounter');
  p.solid(cut(wheelTeeth(30, R, x.phase('minuteCounter'), { width: 0.36, add: 1.15, ded: 1.7 }), ...spokeWindows(3, 1.2, R - 1.0, 0.7, 0.3, 0.5)), 3.74, 3.92, giltWheel(x.M, R), { top: 0.03, bottom: 0.03 }, g);
  p.turn([[0.6, 3.9], [0.6, HEART[0]]], x.M.steelPolished, g, 0.02);
  heartOn(p, g, HEART);
  shaftSteps(p, g, [[0.09, -3.0], [0.13, -2.6], [0.13, 2.4], [0.28, 2.44], [0.28, 4.9], [0.13, 4.94], [0.13, 5.56]]);
}, (a) => a.minuteCounter, 4);

const LOWER = 0.62, TILT = 0.067;
function oscillator(x: Ctx) {
  const { M } = x, at = x.at('oscillator'), p = new Part('oscillator', x, at, UP, 3), lean = p.shaft(at), g = p.shaft([0, 0], lean);
  lean.position.z = LOWER; g.position.z = -LOWER;
  pinion(p, g, 'oscillatorLow', 1.16, 1.44);
  p.solid(region(pinionTeeth(25, UPPER_R, 0)), 4.05, 4.23, slots(M.giltPolished), { top: 0.02, bottom: 0.02 }, g);
  shaftSteps(p, g, [[0.08, 0.44], [0.08, 0.66], [0.2, 0.7], [0.2, 4.24], [0.09, 4.26], [0.09, 4.44]]);
  // Leans by the way the clutch moves its upper bearing.
  p.update = (a) => { lean.rotation.x = ((1 - a.clutch) * TILT * 5.19) / (4.33 - LOWER); g.rotation.z = a.oscillator; };
  return p;
}
function clutch(x: Ctx) {
  const { M } = x, C = x.at('clutch'), O = x.at('oscillator'), p = new Part('clutch', x, C, UP, 4.3), g = p.shaft(C);
  const reach = smoothStrip(from(C, [[...C], [-1.6, -4.6], [...O]]), (t) => 2.3 - 1.1 * t);
  const arm = smoothStrip(from(C, [[-3.9, -5.4], [-4.35, -2.4], [-4.3, 0.6], [-3.9, 3.0], [-2.7, 4.9], [-1.2, 5.9]]), (t) => 1.7 - 1.0 * t);
  const tail = smoothStrip(from(C, [[...C], [-3.4, -7.0], [-2.7, -8.6]]), (t) => 1.7 - 0.7 * t);
  const nose = from(C, [[-1.65, 5.9], [-0.75, 5.55], [-0.35, 6.2], [-0.8, 6.55]]);
  p.solid(cut(union(reach, arm, tail, circle(0, 0, 1.15, 40), circle(O[0] - C[0], O[1] - C[1], 0.72, 36)), circle(0, 0, 0.44, 24), circle(O[0] - C[0], O[1] - C[1], 0.3, 24)), 4.26, 4.39, flat(x), { top: 0.03, bottom: 0.03 }, g);
  p.solid(region(round(nose, 0.12)), 3.78, 4.3, slots(M.steelPolished), { top: 0 }, g);
  p.solid(region(round(from(C, [[-1.9, 5.7], [-1.0, 5.4], [-0.35, 6.2], [-0.8, 6.55]]), 0.15)), 4.27, 4.38, flat(x), { top: 0.02 }, g);
  const s = p.shaft([O[0] - C[0], O[1] - C[1]], g);
  p.mesh(lathe([[0.1, 4.28], [0.3, 4.28], [0.3, 4.46], [0.2, 4.46], [0.1, 4.4], [0.1, 4.28]], 32), M.ruby, s);
  p.turn([[0.7, 4.4], [0.7, 4.5]], M.steelPolished, p.shaft(C), 0.03);
  p.update = (a) => { g.rotation.z = -TILT * (1 - a.clutch); };
  return p;
}
const reduction = (x: Ctx) => wheel('reduction', x, x.at('reduction'), (p, g) => {
  toothed(p, g, 'reductionWheel', [4.13, 4.25], { hub: 1.05, rim: 0.5, arm: 0.42 });
  pinion(p, g, 'reductionPinion', 3.4, 3.62);
  shaftSteps(p, g, [[0.6, 3.6], [0.6, 4.3], [0.3, 4.32], [0.3, 5.2], [0.12, 5.24], [0.12, FRAME[1] - 0.06]]);
}, (a) => a.reduction, 4.2);

const LIFT = 20 * DEG;
function hammer(x: Ctx) {
  const H = x.at('hammer'), p = new Part('hammer', x, [0, 5], UP, 4.7), g = p.shaft(H), S = flat(x);
  const body = smoothStrip(from(H, [[...H], [-4.2, 6.6], [-1.6, 4.95], [1.4, 4.0], [4.3, 3.3], [6.6, 2.9]]), (t) => 2.1 - 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.05)));
  const tail = smoothStrip(from(H, [[...H], [-6.2, 9.7], [-5.4, 11.0], [-4.6, 11.2]]), (t) => 1.9 - 1.1 * t);
  p.solid(cut(union(body, tail, circle(0, 0, 1.15, 40), circle(6.6 - H[0], 2.9 - H[1], 0.98, 40)), circle(0, 0, 0.52, 24)), ...HAMMER, S, { top: 0.04, bottom: 0.03 }, g);
  // Second piece on a rivet: its two faces settle on both hearts at once.
  const faces = round(from(H, [[-1.05, FACE], [1.2, FACE], [1.5, 1.7], [3.4, 2.1], [6.2, 1.9], [8.2, 1.7], [8.5, FACE], [10.7, FACE], [10.5, 1.9], [8.7, 3.0], [5.6, 3.4], [2.2, 3.5], [-0.6, 2.4]]), [0.1, 0.1, 0.4, 1.2, 1.2, 0.4, 0.1, 0.1, 0.6, 1.2, 1.4, 1.2, 0.7]);
  p.solid(region(faces), ...HEART, S, { top: 0.03, bottom: 0.03 }, g);
  p.turn([[0.45, HEART[1] - 0.02], [0.45, HAMMER[1] + 0.05]], x.M.steelPolished, p.shaft([4.4 - H[0], 2.85 - H[1]], g), 0.04);
  p.turn([[0.85, HAMMER[1] + 0.01], [0.85, HAMMER[1] + 0.12]], x.M.steelPolished, p.shaft(H), 0.03);
  p.update = (a) => { g.rotation.z = LIFT * (1 - a.hammer); };
  return p;
}
function reverser(x: Ctx) {
  const { M } = x, at = x.at('reverser'), R = x.pitch('reverserUp'), p = new Part('reverser', x, at, UP, 5), low = p.shaft(at), up = p.shaft(at);
  pinion(p, low, 'reverserPinion', 4.09, 4.29);
  const saw: Ring = Array.from({ length: 14 }, (_, i) => { const a = (i * TAU) / 14; return [[1.62 * Math.cos(a), 1.62 * Math.sin(a)], [1.3 * Math.cos(a + 0.05), 1.3 * Math.sin(a + 0.05)]] as P[]; }).flat();
  p.solid(cut(saw, circle(0, 0, 0.3, 24)), 4.94, 5.05, slots(M.steelPolished), { top: 0.02, bottom: 0.02 }, low);
  p.solid(cut(wheelTeeth(30, R, x.phase('reverserUp')), ...[0, 1, 2, 3, 4, 5].map((i) => circle(1.62 * Math.cos((i * TAU) / 6), 1.62 * Math.sin((i * TAU) / 6), 0.42, 28)), circle(0, 0, 0.36, 24)), 5.08, 5.21, giltWheel(M, R), { top: 0.02, bottom: 0.02 }, up);
  p.turn([[0.62, 5.18], [0.62, 5.27]], M.steelPolished, up, 0.02);
  shaftSteps(p, low, [[0.13, 3.72], [0.13, 4.02], [0.3, 4.05], [0.3, 5.28], [0.12, 5.3], [0.12, FRAME[1] - 0.06]]);
  p.update = (a) => { low.rotation.z = a.reverserLow; up.rotation.z = a.reverserUp; };
  return p;
}

function autoFrame(x: Ctx) {
  const { M } = x, p = new Part('autoFrame', x, [-3, -1], UP, 5.4), R = x.at('reduction'), V = x.at('reverser'), C = x.at('minuteCounter');
  const outline = union(round([[-12.4, 4.6], [-10.6, 7.3], [-7.6, 7.4], [-4.6, 4.6], [-2.6, 4.3], [2.6, 4.0], [4.6, 1.5], [9.4, 1.15], [10.9, 0], [9.6, -1.25], [6.6, -2.9], [4.2, -3.6], [1.4, -5.3], [-4.0, -6.3], [-8.4, -6.0], [-11.6, -3.6], [-12.9, 0]], [1.8, 1.4, 1.2, 1.4, 1.6, 2, 1.8, 1.1, 1.1, 1.1, 1.2, 1.6, 2, 2.4, 1.6, 2.2, 4]), disc(0, 0, DISH + 0.5), disc(...C, 1.3, 50));
  const bearings: [Vec2, number][] = [[R, 0.64], [V, 0.64], [C, 0.5]], bores = [...bearings.map(([a, r]) => hole(a, r)), ...FRAME_SCREWS.map((s) => hole(s, 0.45, 20))];
  const views = [hole([-10.9, -1.7], 0.85, 36), hole([-7.7, -1.4], 0.95, 36), region([...arc(...V, 2.25, 0.9, 2.6, 18), ...arc(...V, 1.1, 2.6, 0.9, 14)]), hole([1.0, -4.55], 0.42, 26)];
  p.solid(cut(outline, circle(0, 0, DISH, 120), ...bores, ...views), FRAME[0], FRAME[1] - 0.2, slots(M.rhodium), { top: 0, bottom: 0.05 });
  p.solid(cut(outline, circle(0, 0, DISH, 120), ...bearings.map(([a, r]) => hole(a, r + 0.2, 40)), ...FRAME_SCREWS.map((s) => hole(s, 1.0, 40)), ...views), FRAME[1] - 0.21, FRAME[1], slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.09 });
  // Sunk centre with the rotor's bearing, open towards the reversing wheel.
  const well = disc(...V, x.pitch('reverserUp') + 0.3), rim = disc(0, 0, DISH + 0.28, 120);
  p.solid(cut(rim, circle(0, 0, DISH, 120), well), FLOOR[0], FRAME[0] + 0.01, slots(M.rhodium), { top: 0 });
  p.solid(cut(rim, circle(0, 0, 0.55, 40), well), ...FLOOR, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0 });
  p.jewel([0, 0], FLOOR[0] - 0.02, FLOOR[1] - 0.02, 0.55, false, 0.13);
  p.solid(cut(circle(0, 0, 0.92, 44), circle(0, 0, 0.5, 30)), FLOOR[1] - 0.01, 5.16, slots(M.steelPolished), { top: 0.02 });
  for (const [a, r] of bearings) p.jewel(a, FRAME[1] - 0.36, FRAME[1] - 0.1, r, true, 0.14);
  for (const s of FRAME_SCREWS) { p.solid(cut(circle(...s, s === FRAME_SCREWS[2] ? 0.68 : 0.86, 40), hole(s, 0.4, 20)), SLAB[1], FRAME[0] + 0.01, slots(M.rhodium), { top: 0 }); p.screw(s, FRAME[1] - 0.2, { h: 0.28, r: 0.9, shank: 1.4, slot: 0.12 }); }
  p.cover = true;
  return p;
}
function hammerSpring(x: Ctx) {
  const p = new Part('hammerSpring', x, [-12, 2], UP, 4.5), foot: Vec2 = [-11.4, -6.2], g = p.shaft(foot), fix: Vec2[] = [[-9.5, -8.3], foot];
  const strip = smoothStrip(from(foot, [[-8.7, -9.0], [-11.4, -6.2], [-13.0, -2.6], [-13.35, 1.4], [-12.4, 5.6], [-10.2, 8.9], [-7.6, 10.6], [-6.4, 10.75]]), (t) => 1.5 - 1.2 * Math.min(1, t * 1.6));
  p.solid(cut(strip, ...fix.map((f) => circle(f[0] - foot[0], f[1] - foot[1], 0.34, 20))), 4.34, 4.56, flat(x), { top: 0.05, bottom: 0.04 }, g);
  for (const f of fix) { p.turn([[0.62, SLAB[1] - 0.02], [0.62, 4.36]], x.M.steelPolished, p.shaft(f), 0.03); p.screw(f, 4.56, { r: 0.66, h: 0.22, slot: 0.1, shank: 0.4 }); }
  p.update = (a) => { g.rotation.z = 0.022 * (1 - a.hammer); };
  return p;
}
function minuteJumper(x: Ctx) {
  const { M } = x, C = x.at('minuteCounter'), F: Vec2 = [-1.0, -10.6], p = new Part('minuteJumper', x, [3, -7], UP, 3.8), g = p.shaft(F), R = x.pitch('minuteCounter');
  // The nose sits midway between two teeth below the wheel.
  const near = -82 * DEG, a = near + ((0.5 - mod(((near - x.phase('minuteCounter')) * 30) / TAU, 1)) * TAU) / 30, pt = (r: number, d: number): P => [C[0] + r * Math.cos(a + d), C[1] + r * Math.sin(a + d)];
  p.solid(cut(round(from(F, [[-2.9, -13.2], [-1.6, -13.4], [0.3, -10.6], [-0.1, -8.4], [-0.8, -8.2], [-2.0, -10.6]]), [0.6, 0.6, 0.8, 0.3, 0.3, 0.8]), circle(0, 0, 0.4, 20)), 3.06, 3.2, flat(x), { top: 0.03 }, g);
  const blade = union(smoothStrip(from(F, [[-0.35, -8.5], [1.6, -7.7], pt(R + 1.5, -0.5), pt(R + 0.42, -0.02)]), 0.12), from(F, [pt(R + 0.5, -0.05), pt(R - 0.16, -0.012), pt(R - 0.16, 0.012), pt(R + 0.5, 0.05)]));
  p.solid(blade, 3.76, 4.02, slots(M.steelPolished), { top: 0.03, bottom: 0.03 }, g);
  p.solid(region(round(from(F, [[-0.75, -8.75], [-0.2, -8.62], [0.2, -8.2], [-0.35, -8.3]]), 0.05)), 3.1, 4.0, slots(M.steelPolished), { top: 0.03 }, g);
  p.screw(F, 3.2, { r: 0.8, h: 0.24, slot: 0.11, shank: 0.5 });
  p.update = (q) => { const t = (q.minuteCounter * 30) / TAU, f = Math.abs(t - Math.round(t)); g.rotation.z = -0.036 * Math.min(1, f / 0.5); };
  return p;
}
function clutchSpring(x: Ctx) {
  const p = new Part('clutchSpring', x, [-2, -8], UP, 4.5), S = slots(x.M.steelPolished);
  p.solid(region(smoothStrip([[-5.0, -3.5], [-4.6, -5.6], [-3.9, -8.2], [-3.3, -10.0], [-2.5, -10.8], [-1.6, -10.5], [-1.3, -9.7], [-1.8, -8.7], [-1.5, -7.9]], 0.2)), 4.44, 4.62, S, { top: 0.07, bottom: 0.07 });
  p.turn([[0.42, SLAB[1] - 0.02], [0.42, 4.66]], x.M.steelPolished, p.shaft([-1.95, -7.7]), 0.05);
  return p;
}
function rotor(x: Ctx) {
  const { M } = x, p = new Part('rotor', x, [-8, 0], UP, 6), g = p.shaft([0, 0]), half = 96 * DEG;
  const fan = (r0: number, r1: number, h: number): Ring => [...arc(0, 0, r1, Math.PI - h, Math.PI + h, 90), ...arc(0, 0, r0, Math.PI + h, Math.PI - h, 70)];
  p.solid(cut(wheelTeeth(x.teeth('rotor'), x.pitch('rotor'), x.phase('rotor')), circle(0, 0, 1.0, 40)), 5.09, 5.34, giltWheel(M, 3.3), { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 2.2, 60), circle(0, 0, 1.0, 40)), 5.32, 5.86, slots(M.steelPolished), { top: 0 }, g);
  p.solid(cut(union(fan(0.5, 13.6, half), disc(0, 0, 3.7)), circle(0, 0, 1.55, 48)), 5.84, 6.09, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.08, bottom: 0.05 }, g);
  // Heavy rim, bevelled towards the outside.
  p.solid(region(fan(13.3, 16.95, half)), 5.06, 5.86, slots(M.steelGrained(16.9), M.darkSteel, M.polished, M.darkSteel), { top: 0.1, bottom: 0.1 }, g);
  p.solid(region(fan(13.3, 15.7, half)), 5.84, 6.24, slots(M.steelGrained(15.7), M.darkSteel, M.polished, M.polished), { top: 0.16 }, g);
  // Bearing with its locking ring.
  p.solid(cut(circle(0, 0, 2.95, 80), circle(0, 0, 2.2, 60), ...[0, 1, 2, 3].map((i) => { const a = (i * TAU) / 4 + 0.4; return circle(2.95 * Math.cos(a), 2.95 * Math.sin(a), 0.26, 18); })), 6.08, 6.16, slots(M.steelPolished), { top: 0.03 }, g);
  p.mesh(lathe([[1.55, 5.74], [1.95, 5.74], [1.95, 6.18], [1.55, 6.18], [1.55, 5.74]], 60), M.steelPolished, g);
  for (let i = 0; i < 7; i++) p.turn([[0.12, 5.94], [0.17, 6.04], [0.12, 6.13]], M.casePolished, p.shaft([1.4 * Math.cos((i * TAU) / 7), 1.4 * Math.sin((i * TAU) / 7)], g), 0.05);
  p.turn([[1.24, 5.1], [1.24, 6.08]], M.steel, undefined, 0.04);
  const text = bridgeEngraving(x); text.position.z = 6.095; g.add(text);
  p.screw([0, 0], 6.07, { r: 0.95, h: 0.22, slot: 0.14, shank: 0.5 });
  p.update = (a) => { g.rotation.z = a.rotor; };
  p.object.userData.rotor = g;
  return p;
}

export const parts = {
  plate, barrel, escapeWheel, fourthWheel, thirdWheel, greatWheel, stopLever, barrelBridge, counterDriver, clickSpring, crownWheel, crownCore, ratchet,
  camJumper, chronoCam, detent, autoDriver, frictionSpring, chronoLock, chronoBridge, leverSpring, operatingLever, chronoWheel, minuteCounter, oscillator, clutch, reduction, hammer, reverser, autoFrame, hammerSpring, minuteJumper, clutchSpring, rotor,
};
