import type { Angles, Movement } from '../../sim/movement';
import type { PartId } from '../../sim/calibre';
import { mod } from '../../sim/calibre';
import { DEG, TAU, type Vec2 } from '../../sim/constants';
import { arc, circle, cut, disc, rect, region, rotate, round, slot, union, type P, type Region, type Ring } from '../../geo/poly';
import { pinionTeeth, spokeWindows, wheelTeeth } from '../../geo/gear';
import { lathe } from '../../geo/solid';
import { slots } from '../materials';
import { CORRECTOR_WAY, correctorAt, LEVER_PIVOT, Z_GMT } from '../layout2893';
import { PLATE_R } from '../layout';
import { DOWN, Part, UP, type Ctx } from './common';
import { DATE_SEAT, shock, smoothStrip, stemBore, stemSlot } from './body';
import { SPRING_FOOT } from './date';
import { at, flatHand, FONT, print } from './finish';
import * as keyless from './keyless';
import { dateReach } from './keyless';
import * as thin from './thin';
import { giltWheel, pinion } from './train';

/** Plate and dial side of the 2893-2: motion works, date, and the 24-hour hand with its hour star. */
const D = DOWN;
const COVER: [number, number] = [-1.38, -1.24]; // covers, 24-hour wheel and the wheels beside it
const UPPER: [number, number] = [-1.06, -0.94]; // upper teeth of the hour wheel and what they drive
const LOWER: [number, number] = [-0.58, -0.42]; // corrector's wheels, half sunk in the plate
const LOW_BRIDGE: [number, number] = [-1.03, -0.9];
const MINUTE_SCREWS: Vec2[] = [[6.3, 4.6], [-2.55, 10.72]];
const HOLDER_SCREW: Vec2 = [-9.72, -4.0];
const DATE_SCREW: Vec2 = [0.29, -9.58];
/** Pin of the setting lever in the groove of the stem, and the pin its jumper rests on. */
const GROOVE: Vec2 = [0, 11.85];
const DETENT: Vec2 = [7.1, 12.9];

export function plate(x: Ctx) {
  const { M, L, Z } = x, p = new Part('plate', x, [0, 0], D, 0.5), R = x.at('third'), W = x.at('dateWheel');
  const holes = L.plate.holes.map(([a, b, r]) => circle(a, b, r, 28)), tapped = L.plate.screws.map(([a, b]) => circle(a, b, 0.5, 20)), views = L.plate.views.map(([a, b, r]) => circle(a, b, r, 30));
  const jewels = (['great', 'escape', 'pallet'] as const).map((k) => ({ at: x.at(k), r: k === 'great' ? 0.62 : 0.52 }));
  const slot0 = stemSlot(x), bore = stemBore(x), pin = slot(GROOVE as P, [GROOVE[0], GROOVE[1] + 0.95], 0.36);
  const through = [slot0, ...holes, ...tapped, ...views, circle(0, 0, 0.62, 36), circle(...x.at('balance'), 1.3, 40), ...jewels.map((j) => circle(...j.at, j.r + 0.12, 32)), circle(...R, 1.02, 36), pin];
  const base = disc(0, 0, PLATE_R, 220);
  p.solid(cut(base, L.keyless.recess, ...through), Z.plateDial, Z.recess, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.08 });
  p.solid(cut(base, ...through), Z.recess - 0.01, Z.floor, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0 });
  const pockets = union(
    disc(...x.at('barrel'), x.pitch('barrel') + 0.75), disc(...x.at('escape'), x.c.spec.escape.radius + 0.45), disc(...x.at('great'), x.pitch('greatWheel') + 0.6), disc(...R, 1.5),
    region(slot(x.at('pallet') as P, x.at('balance') as P, 2.6)), disc(...x.at('balance'), L.balanceR - 0.5), disc(0, 0, 2.2),
  );
  p.solid(cut(disc(0, 0, PLATE_R - 0.45, 220), pockets, bore, slot0, ...holes, ...tapped), Z.floor - 0.01, Z.plateTop, slots(M.perlage, M.perlage, M.polished, M.rhodium), { top: 0.07 });
  for (const j of jewels) p.jewel(j.at, 0.34, 0.7, j.r + 0.12, false, 0.12);
  shock(p, x.at('balance'), 0.36, false);
  const post = (q: Vec2, r: number, z: number, to = Z.recess + 0.02, m = M.steelPolished) => p.turn([[r, z], [r, to]], m, p.shaft(q));
  post(x.at('settingLever'), 0.42, 0.02); post(x.at('yoke'), 0.46, 0.0); post(LEVER_PIVOT, 0.36, 0.03);
  post(x.at('minute'), 0.2, -0.99); post(x.at('intermediate'), 0.3, -0.99); post(W, 0.5, -1.2); post(x.at('dateGear'), 0.22, -1.27);
  post(x.at('hourStar'), 0.34, -1.3); post(x.at('gmtCorrector'), 0.3, -1.3); post(SPRING_FOOT, 0.34, -1.23);
  post(L.keyless.jumperScrews[0]!, 0.62, -0.09, Z.recess + 0.02, M.rhodium); post(MINUTE_SCREWS[0]!, 0.66, LOW_BRIDGE[1] + 0.005, Z.recess + 0.02, M.rhodium); post(MINUTE_SCREWS[1]!, 0.48, LOW_BRIDGE[1] + 0.005, Z.recess + 0.02, M.rhodium);
  for (const s of [HOLDER_SCREW, DATE_SCREW]) post(s, 0.72, COVER[1] + 0.005, Z.recess + 0.02, M.rhodium);
  // Fixed tube that carries the wheels of the hands; the seconds arbor turns inside it.
  p.mesh(lathe([[0.27, -1.9], [0.42, -1.9], [0.42, 0.3], [0.64, 0.3], [0.64, 0.75], [0.27, 0.75], [0.27, -1.9]], 40), M.giltPolished);
  p.jewel(R, -0.5, -0.34, 0.42, false, 0.1);
  p.solid(cut(disc(...R, 1.35, 40), circle(...R, 0.41, 30), circle(0, 0, 3.86, 90)), -0.49, -0.34, slots(M.rhodium), { top: 0, bottom: 0.04 });
  // Seat of the date ring around the rim, open where the date wheel reaches under the ring.
  p.solid(cut(disc(0, 0, 18.25, 220), circle(0, 0, 12.35, 180), L.keyless.recess, disc(...W, x.pitch('dateWheel') + 0.3), ...holes), DATE_SEAT, Z.plateDial + 0.01, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.06 });
  return p;
}

const LEVER_TURN = 0.95 / 5.2;
export function settingLever(x: Ctx) {
  const { M } = x, S = x.at('settingLever'), p = new Part('settingLever', x, S, D, 0.1), g = p.shaft(S), rel = ([a, b]: Vec2): P => [a - S[0], b - S[1]];
  const body = union(circle(0, 0, 0.95, 40), smoothStrip([[0, 0], rel([2.7, 12.25]), rel(GROOVE)], (t) => 1.15 - 0.55 * t), circle(...rel(GROOVE), 0.42, 28), smoothStrip([[0, 0], rel([6.4, 12.1]), rel(DETENT)], (t) => 1.2 - 0.5 * t), circle(...rel(DETENT), 0.4, 28), smoothStrip([[0, 0], rel([5.75, 10.6]), rel([6.05, 9.78])], (t) => 1.1 - 0.5 * t));
  p.solid(cut(body, circle(0, 0, 0.45, 24)), 0.06, 0.27, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.03, bottom: 0.05 }, g);
  p.turn([[0.21, 0.2], [0.21, 0.88]], M.steelPolished, p.shaft(rel(GROOVE), g), 0.03);
  p.turn([[0.24, -0.3], [0.24, 0.1]], M.steelPolished, p.shaft(rel(DETENT), g), 0.03);
  p.solid(cut(circle(0, 0, 0.72, 36), circle(0, 0, 0.4, 24)), -0.06, 0.05, slots(M.steelPolished), { top: 0, bottom: 0.03 }, p.shaft(S));
  p.update = (_a, _m, pull) => { g.rotation.z = -LEVER_TURN * pull; };
  return p;
}
export function yoke(x: Ctx) {
  const { M } = x, Y = x.at('yoke'), p = new Part('yoke', x, [4, 8.8], D, 0.1), g = p.shaft(Y), y0 = 13.46 + x.L.keyless.dy - Y[1];
  const arm = smoothStrip([[0, 0], [-2.3, 0.95], [-4.6, y0 + 0.12], [-6.4, y0], [-7.6, y0]], (t) => 1.05 - 0.7 * Math.min(1, t * 1.6));
  p.solid(cut(union(arm, circle(0, 0, 0.95, 40), smoothStrip([[0, 0], [-0.35, 0.75], [-0.6, 1.2]], 0.75)), circle(0, 0, 0.49, 24)), 0.06, 0.27, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.03, bottom: 0.05 }, g);
  p.solid(region(rect(-7.1, y0 - 0.19, -6.1, y0 + 0.19)), 0.2, 0.5, slots(M.steelPolished), { top: 0.02 }, g);
  p.update = (_a, _m, pull) => { g.rotation.z = (x.L.keyless.travel * pull) / 6.6; };
  return p;
}
export function jumper(x: Ctx) {
  const { M, L } = x, p = new Part('jumper', x, [6.8, 8.2], D, -0.2);
  const spring = smoothStrip([[7.6, 6.1], [6.0, 6.55], [4.2, 7.0], [2.9, 7.75], [2.35, 8.45]], (t) => 0.42 - 0.18 * t);
  // Spring arm with three notches for the lever's pin.
  const notch = (k: number): P => { const S = x.at('settingLever'), a = -LEVER_TURN * k, u = DETENT[0] - S[0], v = DETENT[1] - S[1]; return [S[0] + u * Math.cos(a) - v * Math.sin(a), S[1] + u * Math.sin(a) + v * Math.cos(a)]; };
  const arm = smoothStrip([[9.5, 8.6], [10.0, 10.2], [9.9, 12.0], [9.0, 13.4], [8.0, 13.85]], 0.44, 10), head = round([[8.5, 13.75], [8.15, 12.9], [7.95, 12.1], [7.45, 12.0], [6.85, 13.6], [7.4, 14.2]], 0.18);
  const body = cut(union(L.keyless.jumperPlate, spring, arm, head), ...[0, 0.5, 1].map((k) => circle(...notch(k), 0.27, 28)), circle(...x.at('yoke'), 0.5, 28), ...L.keyless.jumperScrews.map((s) => circle(...s, 0.4, 20)));
  p.solid(body, -0.28, -0.1, slots(M.steel, M.steelBrushed, M.polished, M.steel), { top: 0.02, bottom: 0.05 });
  for (const s of L.keyless.jumperScrews) p.screw(s, -0.28, { r: 0.85, h: 0.17, up: false, shank: 0.5, slot: 0.13 });
  p.cover = true;
  return p;
}

/** The lever swings the setting wheel from the minute wheel (0) over to the corrector's wheel (1). */
const swing = (x: Ctx) => {
  const S = x.at('setting'), I = x.at('intermediate'), [px, py] = LEVER_PIVOT, u = S[0] - px, v = S[1] - py, want = pitchOfCorrector(x) + x.pitch('setting');
  const pos = (w: number): Vec2 => [px + u * Math.cos(w) - v * Math.sin(w), py + u * Math.sin(w) + v * Math.cos(w)];
  let lo = 0, hi = 0.4;
  for (let i = 0; i < 40; i++) { const w = (lo + hi) / 2, q = pos(w); if (Math.hypot(q[0] - I[0], q[1] - I[1]) > want) lo = w; else hi = w; }
  return { turn: lo, pos };
};
const pitchOfCorrector = (x: Ctx) => { const C = x.at('corrector'), I = x.at('intermediate'), n = x.teeth('corrector'), k = x.teeth('intermediate'); return (Math.hypot(C[0] - I[0], C[1] - I[1]) * k) / (n + k); };
/** The small wheel the corrector meets when it swings away from the date ring. */
const pitchOfSmall = (x: Ctx) => { const C = correctorAt(x.c, -1), G = x.at('gmtCorrector'), k = x.teeth('gmtCorrectorPinion'); return (Math.hypot(C[0] - G[0], C[1] - G[1]) * k) / (k + x.teeth('corrector')); };
const nearest = (d: number, step: number) => mod(d + step / 2, step) - step / 2;
/** Rotation of the wheel at the far end of a mesh: `th` points from the first wheel to the second. */
const meshed = (th: number, first: number, n: number, k: number) => th + Math.PI - ((0.5 - ((th - first) * n) / TAU) * TAU) / k;

/** The corrector on its way between the date ring and the 24-hour hand: where it is, and how it and the wheel it rolls around stand. */
function correctorPose(x: Ctx, a: Angles, m: Movement) {
  const n = x.teeth('corrector'), at = correctorAt(x.c, a.lean), I = x.at('intermediate'), way = Math.atan2(at[1] - I[1], at[0] - I[0]);
  const rest = Math.atan2(at[1], at[0]) - Math.PI / 4;
  let turn = a.corrector + rest;
  if (a.lean > 0) turn += a.lean * nearest(rest - 0.08 + (m.dateSet / 4) * TAU - turn, TAU / 4);
  if (a.lean < 0) {
    // In step with the small wheel that leads to the 24-hour hand.
    const G = x.at('gmtCorrector'), th = Math.atan2(at[1] - G[1], at[0] - G[0]);
    turn -= a.lean * nearest(meshed(th, a.gmtCorrector, x.teeth('gmtCorrectorPinion'), n) - turn, TAU / n);
  }
  return { at, turn, wheel: meshed(way + Math.PI, turn, n, x.teeth('intermediate')) };
}

export function correctorLever(x: Ctx) {
  const { M } = x, S = x.at('setting'), p = new Part('correctorLever', x, S, D, 0.1), g = p.shaft(LEVER_PIVOT), end: P = [S[0] - LEVER_PIVOT[0], S[1] - LEVER_PIVOT[1]], { turn } = swing(x);
  const tail = smoothStrip([end, [end[0] + 1.1, end[1] + 0.1], [4.75, 2.5]], (t) => 0.8 - 0.25 * t);
  p.solid(cut(union(smoothStrip([[0, 0], [end[0] * 0.5 - 0.2, end[1] * 0.5 + 0.2], end], (t) => 1.05 - 0.25 * t), tail, circle(0, 0, 0.75, 36), circle(...end, 0.6, 32)), circle(0, 0, 0.38, 24), circle(4.55, 2.45, 0.13, 20)), 0.12, 0.27, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.02, bottom: 0.03 }, g);
  p.turn([[0.32, -0.8], [0.32, 0.2]], M.steelPolished, p.shaft(end, g), 0.03);
  p.update = (_a, _m, pull) => { g.rotation.z = turn * dateReach(pull); };
  return p;
}
export function settingWheel(x: Ctx) {
  const { M } = x, S = x.at('setting'), n = x.teeth('setting'), p = new Part('settingWheel', x, S, D, 0), g = p.shaft(S), { turn, pos } = swing(x), I = x.at('intermediate');
  p.solid(cut(wheelTeeth(n, x.pitch('setting'), 0, { width: 0.44 }), circle(0, 0, 0.34, 28)), -0.62, 0.09, slots(M.steelPolished, M.steelGrained(1.2), M.polished, M.steel), { top: 0.03, bottom: 0.05 }, g);
  p.update = (a, m, pull) => {
    const t = dateReach(pull), q = pos(turn * t); let r = x.phase('setting') + a.setting;
    if (t > 0) r += t * nearest(meshed(Math.atan2(q[1] - I[1], q[0] - I[0]), correctorPose(x, a, m).wheel, x.teeth('intermediate'), n) - r, TAU / n);
    g.position.set(q[0], q[1], 0); g.rotation.z = r;
  };
  return p;
}
export function intermediateWheel(x: Ctx) {
  const { M } = x, I = x.at('intermediate'), p = new Part('intermediateWheel', x, I, D, -0.5), g = p.shaft(I), R = pitchOfCorrector(x);
  p.solid(cut(wheelTeeth(x.teeth('intermediate'), R, 0, { width: 0.44 }), circle(0, 0, 0.32, 28)), ...LOWER, slots(M.steelGrained(R), M.steelGrained(R), M.polished, M.steel), { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.6, 36), circle(0, 0, 0.32, 28)), -0.86, LOWER[0] + 0.02, slots(M.steelPolished), { top: 0, bottom: 0.03 }, g);
  p.update = (a, m) => { g.rotation.z = correctorPose(x, a, m).wheel; };
  return p;
}
export function dateCorrector(x: Ctx) {
  const { M } = x, C = x.at('corrector'), p = new Part('dateCorrector', x, C, D, -1), g = p.shaft(C), R = pitchOfCorrector(x), S = slots(M.steelPolished);
  p.solid(cut(wheelTeeth(x.teeth('corrector'), R, 0, { width: 0.44 }), ...spokeWindows(4, 0.75, R - 0.42, 0.5, 0.12, Math.PI / 4)), ...LOWER, slots(M.steelGrained(R), M.steelGrained(R), M.polished, M.steel), { top: 0.03, bottom: 0.03 }, g);
  // Four pointed fingers in the plane of the date ring.
  const finger = (i: number): Ring => rotate(round([[0.3, -0.42], [1.55, -0.2], [1.8, 0], [1.55, 0.2], [0.3, 0.42]], [0, 0.1, 0.05, 0.1, 0]), (i * TAU) / 4);
  p.solid(union(circle(0, 0, 0.62, 36), finger(0), finger(1), finger(2), finger(3)), -1.18, -1.06, S, { top: 0.02, bottom: 0.03 }, g);
  p.turn([[0.24, -1.1], [0.24, -0.88], [0.5, -0.87], [0.5, -0.5]], M.steelPolished, g, 0.02);
  p.turn([[0.2, -0.44], [0.2, 0.12]], M.steelPolished, g, 0.03);
  p.update = (a, m) => { const q = correctorPose(x, a, m); g.position.set(q.at[0], q.at[1], 0); g.rotation.z = q.turn; };
  return p;
}
export function minuteBridge(x: Ctx) {
  const { M } = x, p = new Part('minuteBridge', x, [-0.5, 8.4], D, -1), I = x.at('intermediate'), r = Math.hypot(x.at('corrector')[0] - I[0], x.at('corrector')[1] - I[1]);
  const outline = round([[0.4, 4.6], [1.9, 2.2], [4.6, 1.9], [7.4, 3.6], [7.4, 5.5], [5.6, 6.6], [2.4, 7.3], [0.4, 8.8], [-1.0, 10.9], [-3.0, 11.2], [-5.2, 10.4], [-7.2, 9.3], [-7.4, 7.7], [-6.0, 6.9], [-4.6, 5.6], [-3.6, 4.3], [-1.4, 3.9]], [1, 1, 1.4, 1, 1, 1.6, 2, 2, 1, 1, 1.6, 0.8, 0.7, 0.8, 1, 0.9, 1]);
  const { date, gmt } = CORRECTOR_WAY, groove: Ring = [...arc(...I, r + 0.29, date - 0.11, gmt + 0.11, 20), ...arc(...I, r - 0.29, gmt + 0.11, date - 0.11, 20)];
  // Openings show the setting wheel meeting its neighbours.
  const views = [round([[-1.95, 7.7], [-1.7, 5.6], [0.4, 5.3], [1.5, 6.0], [0.9, 7.4], [-0.8, 8.2]], 0.45), [...arc(...I, 2.75, 60 * DEG, 104 * DEG, 14), ...arc(...I, 1.15, 104 * DEG, 60 * DEG, 10)]];
  p.solid(cut(outline, circle(0, 0, 3.76, 120), circle(...x.at('hourStar'), x.pitch('hourDriver') + 0.42, 80), circle(...x.at('gmtCorrector'), pitchOfSmall(x) + 0.36, 48), circle(...x.at('minute'), 0.23, 24), circle(...I, 0.33, 24), groove, ...views, ...MINUTE_SCREWS.map((s) => circle(...s, 0.4, 24))),
    ...LOW_BRIDGE, slots(M.steel, M.steelBrushed, M.polished, M.steel), { top: 0, bottom: 0.035 });
  p.screw(MINUTE_SCREWS[0]!, LOW_BRIDGE[0], { r: 0.72, h: 0.14, up: false, shank: 0.6, slot: 0.11 });
  p.screw(MINUTE_SCREWS[1]!, LOW_BRIDGE[0], { r: 0.62, h: 0.13, up: false, shank: 0.6, slot: 0.1 });
  p.cover = true;
  return p;
}

export function cannon(x: Ctx) {
  const { M, Z } = x, p = new Part('cannon', x, [0, 0], D, -0.6), g = p.shaft([0, 0]), w = p.shaft([0, 0]), R = x.pitch('drivingWheel');
  p.solid(cut(pinionTeeth(x.teeth('cannon'), x.pitch('cannon'), x.phase('cannon')), circle(0, 0, 0.44, 32)), -0.54, -0.18, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.7, 40), circle(0, 0, 0.44, 32)), Z.minute - 0.03, -0.52, slots(M.steelPolished), { top: 0, bottom: 0.04 }, g);
  // Driving wheel: held by friction, so the hands can be set without moving the train.
  p.solid(cut(wheelTeeth(x.teeth('drivingWheel'), R, x.phase('drivingWheel')), circle(0, 0, 0.5, 32), ...[0, 1, 2].map((i) => circle(R * 0.56 * Math.cos((i * TAU) / 3), R * 0.56 * Math.sin((i * TAU) / 3), 0.85, 36))), -0.15, 0, giltWheel(M, R), { top: 0.025, bottom: 0.025 }, w);
  p.solid(cut(circle(0, 0, 0.95, 44), circle(0, 0, 0.44, 32)), -0.2, -0.14, slots(M.steelPolished), { top: 0, bottom: 0.02 }, g);
  p.update = (a) => { g.rotation.z = a.cannon; w.rotation.z = a.centre; };
  return p;
}

export function dateWheel(x: Ctx) {
  const { M } = x, W = x.at('dateWheel'), p = new Part('dateWheel', x, W, D, -1), g = p.shaft(W), R = x.pitch('dateWheel');
  p.solid(cut(wheelTeeth(x.teeth('dateWheel'), R, x.phase('dateWheel')), circle(0, 0, 0.52, 28), ...[0, 1, 2].map((i) => circle(R * 0.55 * Math.cos((i * TAU) / 3 + 1), R * 0.55 * Math.sin((i * TAU) / 3 + 1), 0.95, 36))), -0.86, -0.73, giltWheel(M, R), { top: 0.02, bottom: 0.03 }, g);
  // Finger that points outwards at midnight.
  const f = rotate(round([[0.3, -0.62], [2.2, -0.3], [3.4, -0.24], [3.5, 0], [3.4, 0.24], [2.2, 0.3], [0.3, 0.62]], [0, 0.6, 0.08, 0.08, 0.08, 0.6, 0]), Math.atan2(W[1], W[0]));
  p.solid(cut(union(circle(0, 0, 0.95, 44), f), circle(0, 0, 0.52, 28)), -1.2, -1.085, slots(M.steelPolished), { top: 0.015, bottom: 0.025 }, g);
  p.solid(cut(circle(0, 0, 0.8, 40), circle(0, 0, 0.52, 28)), -1.095, -0.85, slots(M.steelPolished), { top: 0 }, g);
  p.update = (q) => { g.rotation.z = q.dateWheel; };
  return p;
}
export function dateGear(x: Ctx) {
  const { M } = x, G = x.at('dateGear'), p = new Part('dateGear', x, G, D, -1), g = p.shaft(G), R = x.pitch('dateGear');
  p.solid(cut(wheelTeeth(x.teeth('dateGear'), R, x.phase('dateGear')), circle(0, 0, 0.24, 24), ...spokeWindows(3, 0.6, R - 0.5, 0.42, 0.14, 0.6)), ...UPPER, giltWheel(M, R), { top: 0.02, bottom: 0.03 }, g);
  pinion(p, g, 'datePinion', -0.93, -0.68, 0.24);
  p.solid(cut(circle(0, 0, 0.48, 32), circle(0, 0, 0.24, 24)), -1.2, UPPER[0] + 0.01, slots(M.steelPolished), { top: 0, bottom: 0.02 }, g);
  p.update = (a) => { g.rotation.z = a.dateGear; };
  return p;
}
const cover = (p: Part, outline: Region | Ring, screws: Vec2[], ...holes: (Region | Ring)[]) => {
  const { M } = p;
  p.solid(cut(outline, ...holes, ...screws.map((s) => circle(...s, 0.4, 24))), ...COVER, slots(M.steel, M.steelBrushed, M.polished, M.steel), { top: 0, bottom: 0.035 });
  for (const s of screws) p.solid(cut(circle(...s, 0.78, 36), circle(...s, 0.4, 24)), COVER[0] - 0.004, COVER[0] + 0.02, slots(M.steelPolished), { top: 0 });
  for (const s of screws) p.screw(s, COVER[0] + 0.05, { r: 0.7, h: 0.115, up: false, shank: 0.7, slot: 0.11 });
  p.cover = true;
};
export function dateHolder(x: Ctx) {
  const p = new Part('dateHolder', x, HOLDER_SCREW, D, -1.3);
  cover(p, round([[-8.5, -3.2], [-9.6, -2.3], [-12.7, -2.5], [-13.0, -4.5], [-11.6, -6.0], [-9.7, -5.6], [-8.5, -4.8]], [0.8, 0.9, 0.7, 0.7, 0.9, 0.9, 0.7]), [HOLDER_SCREW]);
  return p;
}
export function datePlate(x: Ctx) {
  const p = new Part('datePlate', x, [1, -8], D, -1.3);
  cover(p, round([[-6.0, -8.6], [-4.4, -6.7], [-1.6, -6.3], [0.2, -4.4], [2.6, -4.2], [4.4, -5.6], [6.4, -5.1], [7.8, -6.5], [6.4, -7.9], [3.4, -8.4], [2.0, -10.6], [1.2, -12.9], [-1.1, -12.9], [-1.4, -10.6], [-4.4, -10.2]], [0.8, 1.2, 1.6, 0.9, 1, 1, 1.2, 1.2, 1.2, 2, 1.2, 0.6, 0.6, 1, 1.2]), [SPRING_FOOT, DATE_SCREW],
    circle(0, 0, 4.72, 120), circle(...x.at('dateWheel'), 0.52, 28), circle(...x.at('dateGear'), 0.24, 24));
  return p;
}

/** Hour star. The wheel below follows the hour hand and drags the star along by a spring; the star's nine points let it jump by whole hours. */
export function hourStar(x: Ctx) {
  const { M } = x, H = x.at('hourStar'), p = new Part('hourStar', x, H, D, -1.2), low = p.shaft(H), up = p.shaft(H), R = x.pitch('hourDriver'), r = x.pitch('hourStar'), N = 9, step = TAU / N;
  p.solid(cut(wheelTeeth(x.teeth('hourDriver'), R, x.phase('hourDriver')), circle(0, 0, 0.36, 28)), ...UPPER, giltWheel(M, R), { top: 0.02, bottom: 0.03 }, low);
  const tip = 1.98, root = 1.52, star: Ring = Array.from({ length: N * 8 }, (_, i) => { const t = mod(i / 8 + 0.5, 1) * 2 - 1, q = root + (tip - root) * (1 - Math.abs(t)) ** 1.15, a = (i / 8) * step; return [q * Math.cos(a), q * Math.sin(a)] as P; });
  p.solid(cut(star, circle(0, 0, 0.36, 28)), -1.18, -1.09, slots(M.steelPolished), { top: 0.01, bottom: 0.025 }, up);
  p.solid(cut(circle(0, 0, 0.95, 44), circle(0, 0, 0.36, 28)), COVER[1] - 0.01, -1.17, slots(M.steelPolished), { top: 0 }, up);
  p.solid(cut(wheelTeeth(x.teeth('hourStar'), r, x.phase('hourStar')), circle(0, 0, 0.36, 28), ...[0, 1, 2].map((i) => circle(1.02 * Math.cos((i * TAU) / 3), 1.02 * Math.sin((i * TAU) / 3), 0.26, 24))), ...COVER, slots(M.giltGrained(r), M.giltGrained(r), M.giltPolished, M.gilt), { top: 0.02, bottom: 0.03 }, up);
  // Spring riveted to the wheel; its nose rests between two points.
  const nose = step / 2 + 2 * step, foot: P = [2.12 * Math.cos(nose + 2.5), 2.12 * Math.sin(nose + 2.5)], spring = p.shaft(foot, low);
  const pts = Array.from({ length: 12 }, (_, i): P => { const a = nose + 2.5 - (2.42 * i) / 11, q = 2.12 + 0.06 * Math.sin((i / 11) * Math.PI); return [q * Math.cos(a) - foot[0], q * Math.sin(a) - foot[1]]; });
  const beak = rotate([[1.62, 0], [1.98, -0.16], [2.2, -0.2], [2.2, 0.2], [1.98, 0.16]], nose).map(([a, b]) => [a - foot[0], b - foot[1]] as P);
  p.solid(union(smoothStrip(pts, 0.17, 3), beak, circle(0, 0, 0.3, 28)), -1.17, -1.085, slots(M.blued), { top: 0.01, bottom: 0.02 }, spring);
  p.turn([[0.14, -1.2], [0.14, -1.05]], M.steelPolished, spring, 0.02);
  p.screw(H, COVER[0], { r: 0.62, h: 0.06, up: false, shank: 0.4, slot: 0.09 });
  p.update = (a) => {
    low.rotation.z = a.hourDriver; up.rotation.z = a.hourStar;
    const f = mod((a.hourStar - a.hourDriver) / step + 1e-6, 1), lift = 1 - Math.abs(2 * f - 1);
    spring.rotation.z = -0.105 * lift ** 0.9;
  };
  return p;
}
export function gmtCorrector(x: Ctx) {
  const { M } = x, G = x.at('gmtCorrector'), p = new Part('gmtCorrector', x, G, D, -1.3), g = p.shaft(G), R = x.pitch('gmtCorrector');
  p.solid(cut(wheelTeeth(x.teeth('gmtCorrector'), R, x.phase('gmtCorrector')), ...spokeWindows(4, 0.9, R - 0.62, 0.5, 0.2, 0.3)), ...COVER, giltWheel(M, R), { top: 0.02, bottom: 0.03 }, g);
  p.solid(cut(wheelTeeth(x.teeth('gmtCorrectorPinion'), pitchOfSmall(x), 0, { width: 0.42 }), circle(0, 0, 0.32, 24)), LOWER[0] - 0.02, LOWER[1] + 0.02, slots(M.steelPolished), { top: 0.02, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.62, 36), circle(0, 0, 0.32, 24)), COVER[1] - 0.01, LOWER[0], slots(M.steelPolished), { top: 0 }, g);
  p.screw(G, COVER[0], { r: 0.62, h: 0.06, up: false, shank: 0.4, slot: 0.09 });
  p.update = (a) => { g.rotation.z = a.gmtCorrector; };
  return p;
}
export function hourWheel(x: Ctx) {
  const { M, Z } = x, p = new Part('hourWheel', x, [0, 0], D, -1), g = p.shaft([0, 0]), R = x.pitch('hourWheel'), Q = x.pitch('hourUpper');
  const win = (r: number) => spokeWindows(4, 1.75, r - 0.72, 0.8, 0.25, 0.4);
  p.solid(cut(wheelTeeth(x.teeth('hourWheel'), R, x.phase('hourWheel'), { width: 0.44 }), circle(0, 0, 0.76, 40), ...win(R)), -0.8, -0.65, giltWheel(M, R), { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(wheelTeeth(x.teeth('hourUpper'), Q, x.phase('hourUpper'), { width: 0.44 }), circle(0, 0, 0.76, 40), ...win(Q)), ...UPPER, giltWheel(M, Q), { top: 0.03, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 1.3, 48), circle(0, 0, 0.76, 40)), UPPER[1] - 0.01, -0.79, slots(M.giltPolished), { top: 0 }, g);
  p.solid(cut(circle(0, 0, 1.1, 48), circle(0, 0, 0.76, 40)), Z.hour - 0.05, UPPER[0] + 0.02, slots(M.giltPolished, M.giltPolished, M.giltPolished, M.gilt), { top: 0, bottom: 0.05 }, g);
  p.update = (a) => { g.rotation.z = a.hour; };
  return p;
}
export function gmtWheel(x: Ctx) {
  const { M } = x, p = new Part('gmtWheel', x, [0, 0], D, -1.4), g = p.shaft([0, 0]), R = x.pitch('gmtWheel');
  p.solid(cut(wheelTeeth(x.teeth('gmtWheel'), R, x.phase('gmtWheel')), circle(0, 0, 1.16, 48), ...spokeWindows(4, 2.0, R - 0.62, 0.95, 0.35, 0.4)), ...COVER, giltWheel(M, R), { top: 0.02, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 1.5, 56), circle(0, 0, 1.16, 48)), Z_GMT - 0.05, COVER[0] + 0.02, slots(M.steelPolished), { top: 0, bottom: 0.04 }, g);
  p.update = (a) => { g.rotation.z = a.gmt; };
  return p;
}

/** Sunray dial, green unless another colour is chosen. The outer ring counts 24 hours: cream by day, dark by night. */
export function dial(x: Ctx) {
  const { M, Z } = x, look = x.dial, z = Z.dial, ink = look.ink, face = M.dials[look.face], p = new Part('dial', x, [0, 0], D, z), window: Ring = round([[-1.28, 13.5], [1.28, 13.5], [1.28, 16.45], [-1.28, 16.45]], 0.12);
  p.solid(cut(circle(0, 0, 18.1, 240), circle(0, 0, 1.75, 48), window), z, Z.dialBack, slots(M.rhodium, face.main, face.main, M.rhodium), { top: 0, bottom: 0.02 });
  p.solid(cut(round([[-1.62, 13.16], [1.62, 13.16], [1.62, 16.79], [-1.62, 16.79]], 0.2), window), z - 0.12, z + 0.01, slots(M.casePolished), { top: 0, bottom: 0.08 });
  for (let h = 0; h < 12; h++) {
    if (h === 3) continue;
    const g = p.shaft([0, 0]); g.rotation.z = h * 30 * DEG;
    const wide = h % 3 === 0, shape: Ring = h === 0 ? [[10.2, 0], [13.9, -1.35], [13.9, 1.35]] : wide ? rect(10.2, -0.62, 13.9, 0.62) : circle(13.0, 0, 0.92, 48);
    const inner: Ring = h === 0 ? [[10.72, 0], [13.72, -1.09], [13.72, 1.09]] : wide ? rect(10.38, -0.44, 13.72, 0.44) : circle(13.0, 0, 0.74, 48);
    p.solid(cut(shape, inner), z - 0.2, z + 0.01, slots(M.casePolished), { top: 0, bottom: 0.05 }, g);
    p.solid(region(inner), z - 0.14, z + 0.01, slots(M.lume), { top: 0 }, g);
  }
  const art = print(36, 36, 64, true, (g) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineCap = 'butt';
    const ring = (r0: number, r1: number, a0: number, a1: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath(); g.fill(); };
    // 6 o'clock in the morning is at the right, 18 at the left.
    const dusk = Math.PI - 7.5 * DEG;
    ring(15.35, 17.42, 0, dusk, '#e9dfc4'); ring(15.35, 17.42, dusk, TAU, look.night);
    g.clearRect(13.3, -1.5, 3.3, 3);
    g.strokeStyle = ink; g.lineWidth = 0.06; g.beginPath(); g.arc(0, 0, 15.35, 0, TAU); g.stroke();
    for (let i = 0; i < 48; i++) {
      const h = i / 2, a = (h / 24) * TAU, day = h > 6 && h < 18, half = i % 2 === 1;
      if (Math.abs(h - 6) < 0.9) continue;
      g.save(); g.rotate(a); g.fillStyle = g.strokeStyle = day ? look.night : '#f1ead6';
      if (!half && h % 2 === 0) {
        if (h === 0) { g.fillStyle = '#e2570f'; }
        g.font = `600 1.36px ${FONT}`; if (day && h > 7 && h < 17) { g.translate(0, -16.38); g.rotate(Math.PI); g.fillText(String(h), 0, 0.06); } else g.fillText(String(h || 24), 0, -16.32);
      } else { g.lineWidth = half ? 0.07 : 0.13; g.beginPath(); g.moveTo(0, -17.0); g.lineTo(0, half ? -16.3 : -15.75); g.stroke(); }
      g.restore();
    }
    // Minute track inside it.
    g.strokeStyle = ink;
    for (let i = 0; i < 240; i++) {
      const five = i % 20 === 0, min = i % 4 === 0; g.save(); g.rotate((i / 240) * TAU);
      g.lineWidth = five ? 0.17 : min ? 0.09 : 0.04; g.beginPath(); g.moveTo(0, -15.15); g.lineTo(0, five ? -14.25 : min ? -14.5 : -14.8); g.stroke(); g.restore();
    }
    g.fillStyle = ink; g.letterSpacing = '0.26px'; g.font = `400 0.82px ${FONT}`; g.fillText(look.lines[0]!, 0.1, 5.6); g.fillText(look.lines[2]!, 0.1, 8.5);
    g.fillStyle = '#ee6a1c'; g.font = `700 1.15px ${FONT}`; g.letterSpacing = '0.4px'; g.fillText(look.lines[1]!, 0.18, 7.05);
  });
  art.position.z = z - 0.004; p.object.add(art);
  for (const q of [at(228, 17.75), at(48, 17.75)]) p.turn([[0.25, Z.dialBack], [0.25, -0.95]], M.gilt, p.shaft(q));
  return p;
}
export function gmtHand(x: Ctx) {
  const p = new Part('gmtHand', x, [0, 0], D, Z_GMT), g = p.shaft([0, 0]);
  const arrow: Ring = [[12.0, -1.15], [15.1, 0], [12.0, 1.15]], glow: Ring = [[12.24, -0.78], [14.35, 0], [12.24, 0.78]];
  flatHand(p, Z_GMT, union(rect(-3.4, -0.17, 12.2, 0.17), arrow, circle(0, 0, 2.05, 72), rect(-4.0, -0.42, -2.6, 0.42)), glow, 1.3, g, p.M.orange);
  p.update = (a) => { g.rotation.z = a.gmt; };
  return p;
}

/** This movement is begun from the bridge side, so its first parts come from above. */
const above = (build: (x: Ctx) => Part) => (x: Ctx) => { const p = build(x); p.from = UP; return p; };

export const GMT: Partial<Record<PartId, (x: Ctx) => Part>> = {
  ...thin, plate: above(plate), slidingPinion: above(keyless.slidingPinion), windingPinion: above(keyless.windingPinion), settingLever, yoke, jumper, correctorLever, settingWheel, intermediateWheel, dateCorrector, minuteBridge, cannon,
  dateWheel, dateGear, dateHolder, datePlate, hourStar, gmtCorrector, hourWheel, gmtWheel, dial, gmtHand,
};
