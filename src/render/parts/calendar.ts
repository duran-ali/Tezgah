import { DEG, TAU, type Vec2 } from '../../sim/constants';
import { circle, cut, disc, rect, region, round, union, type P, type Ring } from '../../geo/poly';
import { wheelTeeth } from '../../geo/gear';
import { slots } from '../materials';
import { smoothStrip } from './body';
import { DOWN as D, Part, type Ctx } from './common';
import { parts as handset } from './handset';
import { print } from './finish';
import { giltWheel } from './train';

/** Calendar of the ETA 7750: a platform over the motion works, the date ring around the centre, the day disc 1.3 mm towards the crown. */
const FLOOR = -1.4;
const RING: [number, number] = [-1.74, -1.53], STAR: [number, number] = [-1.98, -1.83], DISC: [number, number] = [-2.25, -2.14];
const BAND = -2.12;
const N = 31, TIP = 10.15, ROOT = 10.95, EDGE = 15.08;
const DAYS = 7, DAY_TIP = 4.45, DAY_ROOT = 3.55;
/** Reach of the fingers on the date wheel, the day wheel and the corrector. */
const DATE_REACH = 4.0, DAY_REACH = 3.6, STAR_REACH = 2.27;
/** Teeth at rest: the fingers meet them 1 h 30 min before midnight. */
const DATE_TOOTH = -41 * DEG, DAY_TOOTH = 42 * DEG;
/** Neutral place of the setting wheel. The corrector swings about the same point. */
const HUB: Vec2 = [0, 8.29];

const polar = ([a, b]: Vec2, r: number, t: number): P => [a + r * Math.cos(t), b + r * Math.sin(t)];
const angle = ([a, b]: Vec2, [c, d]: Vec2) => Math.atan2(d - b, c - a);
const from = ([a, b]: Vec2, pts: P[]): P[] => pts.map(([x, y]) => [x - a, y - b]);
const face = (x: Ctx) => slots(x.M.steel, x.M.steelBrushed, x.M.polished, x.M.steelPolished);
const hole = (at: Vec2, r: number, n = 32) => circle(...at, r, n);
const O: Vec2 = [0, 0];

/** Ring of trapezoidal teeth, `w0` and `w1` half their width at the root and at the tip. */
function trapezoids(n: number, root: number, tip: number, a0: number, w0: number, w1: number): Ring {
  return Array.from({ length: n }, (_, i) => { const a = a0 + (i * TAU) / n; return [polar(O, root, a - w0), polar(O, tip, a - w1), polar(O, tip, a + w1), polar(O, root, a + w0)]; }).flat();
}

const fingerWheel = (id: 'dateWheel' | 'dayWheel', x: Ctx, z: [number, number], reach: number, rest: number) => {
  const { M } = x, W = x.at(id), p = new Part(id, x, W, D, -1), g = p.shaft(W), R = x.pitch(id), bore = circle(0, 0, 0.31, 24);
  const win = [0, 1, 2, 3].map((i) => circle(...polar(O, R * 0.62, (i * TAU) / 4 + 0.6), 0.72, 32));
  p.solid(cut(wheelTeeth(x.teeth(id), R, x.phase(id)), bore, ...win), -0.95, -0.82, giltWheel(M, R), { top: 0.02, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.85, 40), bore), z[1] - 0.01, -0.94, slots(M.steelPolished), { top: 0 }, g);
  const c = Math.cos(rest), s = Math.sin(rest);
  const f = round([[0.3, -0.7], [2.2, -0.34], [reach - 0.1, -0.24], [reach, 0], [reach - 0.1, 0.24], [2.2, 0.34], [0.3, 0.7]], [0, 0.6, 0.08, 0.08, 0.08, 0.6, 0]).map(([u, v]) => [u * c - v * s, u * s + v * c] as P);
  p.solid(cut(union(circle(0, 0, 1.05, 44), f), bore), ...z, slots(M.steelPolished), { top: 0.02, bottom: 0.03 }, g);
  p.update = (a) => { g.rotation.z = a[id]; };
  return p;
};
// At midnight one finger points outwards to the ring, the other inwards to the day star.
const dateWheel = (x: Ctx) => fingerWheel('dateWheel', x, [-1.72, -1.56], DATE_REACH, angle(O, x.at('dateWheel')));
const dayWheel = (x: Ctx) => fingerWheel('dayWheel', x, [STAR[0], STAR[1] - 0.01], DAY_REACH, angle(x.at('dayWheel'), x.at('dayDisc')));

const RIM_SCREWS = [15, 135, 255].map((d) => polar(O, 16.35, d * DEG));
function calendarPlate(x: Ctx) {
  const { M } = x, p = new Part('calendarPlate', x, [0, 0], D, -1.3), C = x.at('dayDisc'), H = x.at('hourCounter');
  const bores = RIM_SCREWS.map((s) => hole(s, 0.45, 20)), sinks = RIM_SCREWS.map((s) => hole(s, 0.95, 36));
  const open = [hole(O, 1.55, 48), hole(x.at('dateWheel'), DATE_REACH + 0.12, 90), hole(x.at('dayWheel'), DAY_REACH + 0.12, 90), hole(x.at('fourth'), 0.42, 24), hole(x.at('minuteCounter'), 0.42, 24), hole(H, 0.62, 30),
    hole([-8.6, 3.4], 0.4, 20), hole([-6.9, -1.2], 0.55, 24), hole([-1.6, 5.5], 0.36, 20), hole([2.2, 9.4], 0.36, 20)];
  const base = disc(0, 0, 18.2, 220);
  p.solid(cut(base, ...open, ...bores), FLOOR, -1.05, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.04 });
  // Skirt that stands on the plate, open where the lever of the hour counter comes out.
  p.solid(cut(base, circle(0, 0, 17.0, 200), region(rect(-11.5, 10, -5.5, 19)), ...bores), -1.06, -0.5, slots(M.rhodium), { top: 0 });
  // Seat of the date ring, raised rim and distance ring under the dial.
  const bays = [40, 100, 200, 290].map((d) => hole(polar(O, 15.35, d * DEG), 1.15, 40));
  p.solid(cut(base, circle(0, 0, 12.2, 180), ...bores), -1.515, FLOOR + 0.01, slots(M.rhodium, M.perlage, M.polished, M.rhodium), { top: 0, bottom: 0.03 });
  p.solid(cut(base, circle(0, 0, EDGE + 0.15, 200), ...bays, ...sinks), -1.82, -1.505, slots(M.rhodium, M.steelGrained(18), M.polished, M.rhodium), { top: 0, bottom: 0.06 });
  p.solid(cut(base, circle(0, 0, 17.35, 200)), x.Z.dialBack + 0.01, -1.81, slots(M.rhodium, M.steelGrained(18), M.polished, M.rhodium), { top: 0, bottom: 0.05 });
  for (const s of RIM_SCREWS) p.screw(s, -1.52, { r: 0.85, h: 0.26, up: false, shank: 0.9, slot: 0.12 });
  // Collar the day disc turns on, off centre, and the bearing of the hour counter.
  p.solid(cut(hole(C, 2.88, 80), hole(C, 2.55, 70)), -2.1, FLOOR + 0.01, slots(M.steelPolished), { top: 0, bottom: 0.05 });
  p.jewel(H, FLOOR - 0.03, -1.08, 0.62, false, 0.15);
  p.turn([[0.36, -1.78], [0.36, FLOOR + 0.01]], M.steelPolished, p.shaft(HUB), 0.04);
  p.cover = true;
  return p;
}

function dateRing(x: Ctx) {
  const { M } = x, p = new Part('dateRing', x, [0, 13], D, -1.6), g = p.shaft(O);
  p.solid(cut(circle(0, 0, EDGE, 240), trapezoids(N, ROOT, TIP, DATE_TOOTH, 0.05, 0.016)), ...RING, slots(M.dateRing, M.dateRing, M.polished, M.steel), { top: 0, bottom: 0.03 }, g);
  // The band with the numerals stands higher, close under the window.
  p.solid(cut(circle(0, 0, EDGE - 0.05, 240), circle(0, 0, 11.85, 200)), BAND, RING[0] + 0.01, slots(M.dateRing, M.dateRing, M.dateRing, M.dateRing), { top: 0, bottom: 0.06 }, g);
  const art = print(30, 30, 64, true, (c) => {
    c.fillStyle = '#17181b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 1.9px "Archivo Variable", Arial, sans-serif';
    // The ring turns clockwise seen from the dial, so later dates wait anticlockwise of the window.
    for (let n = 0; n < N; n++) { c.save(); c.rotate((-n * TAU) / N); c.fillText(String(n + 1), 13.1, 0.1); c.restore(); }
  }, false, true);
  art.position.z = BAND - 0.004; g.add(art);
  p.update = (a) => { g.rotation.z = (a.date * TAU) / N; };
  return p;
}

const lifted = (v: number) => Math.min(1, Math.abs(v - Math.round(v)) / 0.5);
/** Lever with a nose that rests between two teeth. Distances from the wheel's centre: arm, then tip. */
function springLever(id: 'dateJumper' | 'dayJumper', x: Ctx, foot: Vec2, centre: Vec2, at: number, arm: number, tip: number, z: [number, number], swing: number, bend: P[]) {
  const p = new Part(id, x, foot, D, -1.7), g = p.shaft(foot), w = 0.24, q = (r: number, d: number) => polar(centre, r, at + d);
  const out = Math.sign(tip - arm) * 0.35;
  const lever = smoothStrip(from(foot, [[...foot], ...bend, q(arm, 0)]), (t) => 1.25 - 0.55 * t), nose = from(foot, [q(arm - out, -w / arm * 1.6), q(tip, -0.07 / tip), q(tip, 0.07 / tip), q(arm - out, (w / arm) * 1.6)]);
  p.solid(cut(union(lever, circle(0, 0, 0.82, 36), nose), circle(0, 0, 0.34, 22)), ...z, face(x), { top: 0.02, bottom: 0.03 }, g);
  p.turn([[0.33, -1.96], [0.33, FLOOR + 0.02]], x.M.steelPolished, p.shaft(foot), 0.03);
  if (z[1] < -1.75) p.turn([[0.7, z[1] - 0.01], [0.7, FLOOR + 0.02]], x.M.steelPolished, p.shaft(foot), 0.02);
  p.update = (a) => { g.rotation.z = swing * lifted(id === 'dateJumper' ? a.date : a.day); };
  return p;
}
const DATE_NOSE = DATE_TOOTH - (7.5 * TAU) / N, DAY_NOSE = DAY_TOOTH + (3.5 * TAU) / DAYS;
const DATE_FOOT: Vec2 = [-1.6, -9.0], DAY_FOOT: Vec2 = [-4.9, -6.0];
const dateJumper = (x: Ctx) => springLever('dateJumper', x, DATE_FOOT, O, DATE_NOSE, 9.35, 10.82, [-1.72, -1.56], -0.13, [polar(O, 9.35, DATE_NOSE + 0.26)]);
const dayJumper = (x: Ctx) => springLever('dayJumper', x, DAY_FOOT, x.at('dayDisc'), DAY_NOSE, 5.0, 3.68, [-1.97, -1.84], 0.26, [[-4.6, -3.9]]);

/** Plate over both jumpers, with their common spring under it. */
function datePlate(x: Ctx) {
  const { M } = x, p = new Part('datePlate', x, [-5, -8], D, -2), screws: Vec2[] = [[-3.0, -7.3], [-7.9, -4.3]], z: [number, number] = [-2.08, -1.985];
  const o = round([[-1.0, -7.9], [-1.5, -11.5], [-5.4, -10.3], [-8.4, -7.9], [-10.4, -5.0], [-8.4, -3.2], [-6.6, -3.5], [-3.9, -5.1]], [0.5, 0.4, 3, 6, 0.5, 0.8, 1.2, 1.6]);
  p.solid(cut(o, ...screws.map((s) => hole(s, 0.76, 32)), hole(DATE_FOOT, 0.34, 20), hole(DAY_FOOT, 0.34, 20)), ...z, slots(M.steel, M.steelBrushed, M.polished, M.steel), { top: 0, bottom: 0.03 });
  for (const s of screws) { p.solid(cut(hole(s, 0.95, 36), hole(s, 0.3, 18)), z[1] - 0.03, FLOOR + 0.01, slots(M.steelPolished), { top: 0 }); p.screw(s, z[1] - 0.02, { r: 0.72, h: 0.09, up: false, shank: 0.7, slot: 0.1 }); }
  p.solid(region(smoothStrip([[-6.4, -7.1], [-7.4, -6.3], [-8.9, -4.1], [-9.3, -2.9], [-8.7, -2.4], [-8.1, -3.0], [-7.1, -2.95], [-4.6, -3.4]], 0.16)), -1.83, -1.75, slots(M.steelPolished), { top: 0.03, bottom: 0.03 });
  p.cover = true;
  return p;
}
function ringPlate(x: Ctx) {
  const { M } = x, p = new Part('ringPlate', x, [8, -5], D, -1.8), s: Vec2 = polar(O, 9.2, -10 * DEG), a = (r: number, d: number) => polar(O, r, d * DEG), z: [number, number] = [-1.89, -1.79];
  const o = round([a(8.0, -6), a(11.5, -5), a(11.7, -20), a(11.7, -36), a(11.5, -52), a(9.4, -50), a(8.7, -30)], [0.6, 0.5, 6, 6, 0.6, 0.8, 4]);
  p.solid(cut(o, hole(s, 0.76, 32), hole(x.at('minuteCounter'), 0.5, 24)), ...z, slots(M.steel, M.steelBrushed, M.polished, M.steel), { top: 0, bottom: 0.03 });
  p.solid(cut(hole(s, 0.9, 36), hole(s, 0.3, 18)), z[1] - 0.03, FLOOR + 0.01, slots(M.steelPolished), { top: 0 });
  p.screw(s, z[1] - 0.02, { r: 0.72, h: 0.1, up: false, shank: 0.7, slot: 0.1 });
  p.cover = true;
  return p;
}

const SWING = 0.16;
/** Star with five fingers. Turning the crown swings it out to the date ring or in to the day star. */
function dateCorrector(x: Ctx) {
  const { M } = x, C = x.at('corrector'), rel: P = [C[0] - HUB[0], C[1] - HUB[1]], p = new Part('dateCorrector', x, C, D, -1.8), arm = p.shaft(HUB), g = p.shaft(rel, arm);
  const body = smoothStrip([[0.4, 0.2], [-1.6, -1.5], rel], (t) => 1.9 - 0.3 * t);
  p.solid(cut(union(body, circle(0, 0, 0.95, 40), circle(...rel, 1.0, 40)), circle(0, 0, 0.38, 24)), -1.53, FLOOR - 0.01, face(x), { top: 0.01, bottom: 0.03 }, arm);
  p.solid(region(wheelTeeth(24, 1.62, 0, { width: 0.44 })), -1.66, -1.54, slots(M.steelPolished), { top: 0.01, bottom: 0.01 }, g);
  const rays = Array.from({ length: 5 }, (_, i) => { const a = (i * TAU) / 5, c = Math.cos(a), s = Math.sin(a); return round(rect(0.8, -0.3, STAR_REACH, 0.3), 0.07).map(([u, v]) => [u * c - v * s, u * s + v * c] as P); });
  p.solid(union(circle(0, 0, 1.52, 60), ...rays), STAR[0], -1.65, slots(M.steelPolished, M.steelGrained(2.2), M.polished, M.steelPolished), { top: 0.02, bottom: 0.03 }, g);
  p.turn([[0.36, STAR[0] - 0.05], [0.36, -1.45]], M.steelPolished, p.shaft(rel, arm), 0.03);
  // Two fingers stand on either side of the tooth they will meet.
  const toRing = angle(O, C) + 36 * DEG, toDay = angle(C, x.at('dayDisc')) + 36 * DEG, shift = ((((toDay - toRing) / (72 * DEG)) % 1) + 1) % 1 * 72 * DEG;
  let last = NaN, turn = 0, side = 0, lean = 0;
  p.update = (a, m) => {
    const d = Number.isNaN(last) ? a.corrector : a.corrector - last;
    last = a.corrector; turn += Math.abs(d);
    if (m.crown !== 'date') side = 0; else if (Math.abs(d) > 1e-5) side = Math.sign(d);
    lean += (side - lean) * 0.25;
    arm.rotation.z = -SWING * lean; g.rotation.z = toRing + turn + shift * Math.max(0, -lean) - arm.rotation.z;
  };
  return p;
}

const NAMES = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
function dayDisc(x: Ctx) {
  const { M } = x, C = x.at('dayDisc'), p = new Part('dayDisc', x, [0, 8], D, -2.2), g = p.shaft(C);
  p.solid(cut(trapezoids(DAYS, DAY_ROOT, DAY_TIP, DAY_TOOTH, 0.16, 0.1), circle(0, 0, 2.95, 80)), ...STAR, slots(M.steelPolished, M.steelBrushed, M.polished, M.steelPolished), { top: 0.02, bottom: 0.02 }, g);
  p.solid(cut(circle(0, 0, 3.5, 80), circle(0, 0, 2.95, 80)), DISC[1] - 0.01, STAR[0] + 0.01, slots(M.steelPolished), { top: 0 }, g);
  p.solid(cut(circle(0, 0, 9.3, 200), circle(0, 0, 3.0, 90)), ...DISC, slots(M.dateRing, M.dateRing, M.polished, M.steel), { top: 0.02, bottom: 0.03 }, g);
  const art = print(18.4, 18.4, 72, true, (c) => {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 1.28px "Archivo Variable", Arial, sans-serif';
    // Pushed from outside, this disc turns the other way round.
    NAMES.forEach((t, n) => { c.save(); c.rotate((n * TAU) / DAYS); c.fillStyle = n === 6 ? '#a3141b' : '#17181b'; c.fillText(t, 7.12, 0.08); c.restore(); });
  }, false, true);
  art.position.z = DISC[0] - 0.004; g.add(art);
  p.update = (a) => { g.rotation.z = (-a.day * TAU) / DAYS; };
  return p;
}

export const parts = { ...handset, dayWheel, dateWheel, calendarPlate, dateRing, dateJumper, dayJumper, datePlate, dateCorrector, ringPlate, dayDisc };
