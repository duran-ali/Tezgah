import { DEG, TAU, type Vec2 } from '../../sim/constants';
import { arc, circle, cut, disc, region, round, union, type P, type Region, type Ring } from '../../geo/poly';
import { wheelTeeth } from '../../geo/gear';
import { slots } from '../materials';
import { DOWN, Part, type Ctx } from './common';
import { correctorRest } from './keyless';
import { DATE_SEAT, smoothStrip } from './body';
import { pinion } from './train';
import { print } from './finish';

/** Calendar works of the 2824-2, on the dial side. */
const D = DOWN;
const RING: [number, number] = [-1.2, -0.96];
const COVER: [number, number] = [-1.38, -1.24];
const N = 31, TIP = 12.2, ROOT = 13.15;
/** Teeth stand just ahead of the finger, so it meets one 1 h 30 min before midnight. */
const toothAt = (x: Ctx) => { const [a, b] = x.at('dateWheel'); return Math.atan2(b, a) - 3.4 * DEG; };

function ringTeeth(x: Ctx): Ring {
  const t0 = toothAt(x), pts: Ring = [];
  for (let i = 0; i < N; i++) {
    const a = t0 + (i * TAU) / N, put = (r: number, d: number) => pts.push([r * Math.cos(a + d), r * Math.sin(a + d)] as P);
    put(ROOT, -0.052); put(TIP, -0.014); put(TIP, 0.014); put(ROOT, 0.052);
  }
  return pts;
}

export function dateRing(x: Ctx) {
  const { M } = x, p = new Part('dateRing', x, [0, 15], D, -1.1), g = p.shaft([0, 0]);
  p.solid(cut(circle(0, 0, 17.2, 240), ringTeeth(x)), ...RING, slots(M.dateRing, M.dateRing, M.polished, M.steel), { top: 0, bottom: 0.03 }, g);
  const art = print(35, 35, 60, true, (c) => {
    c.fillStyle = '#17181b'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '600 1.95px "Archivo Variable", Arial, sans-serif';
    // The ring turns clockwise seen from the dial, so later dates wait anticlockwise of the window at 3 o'clock.
    for (let n = 0; n < N; n++) { c.save(); c.rotate((-n * TAU) / N); c.fillText(String(n + 1), 15.0, 0.1); c.restore(); }
  });
  art.position.z = RING[0] - 0.004; g.add(art);
  p.update = (a) => { g.rotation.z = (a.date * TAU) / N; };
  return p;
}

export function dateCorrector(x: Ctx) {
  const { M } = x, C = x.at('corrector'), p = new Part('dateCorrector', x, C, D, -1), g = p.shaft(C), n = x.teeth('corrector');
  const R = (x.pitch('setting') * n) / x.teeth('setting');
  p.solid(cut(wheelTeeth(n, R, 0, { width: 0.44 }), circle(0, 0, 0.26, 24)), -0.58, -0.42, slots(M.steelGrained(2), M.steelGrained(2), M.polished, M.steel), { top: 0.03, bottom: 0.03 }, g);
  const finger = (i: number): Ring => { const a = (i * TAU) / 3, c = Math.cos(a), s = Math.sin(a); return round([[0.4, -0.5], [1.7, -0.2], [2.0, 0], [1.75, 0.2], [0.4, 0.5]], [0, 0.1, 0.06, 0.1, 0]).map(([u, v]) => [u * c - v * s, u * s + v * c] as P); };
  p.solid(cut(union(circle(0, 0, 0.72, 36), finger(0), finger(1), finger(2)), circle(0, 0, 0.26, 24)), -1.18, -1.0, slots(M.steelPolished), { top: 0.02, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.5, 32), circle(0, 0, 0.26, 24)), -1.01, -0.57, slots(M.steelPolished), { top: 0 }, g);
  const rest = correctorRest(x);
  p.update = (a) => { g.rotation.z = a.corrector + rest; };
  g.rotation.z = rest;
  return p;
}

export function dateWheel(x: Ctx) {
  const { M } = x, W = x.at('dateWheel'), p = new Part('dateWheel', x, W, D, -1), g = p.shaft(W), R = x.pitch('dateWheel');
  const win = [0, 1, 2].map((i) => circle(R * 0.55 * Math.cos((i * TAU) / 3 + 1), R * 0.55 * Math.sin((i * TAU) / 3 + 1), 0.95, 36));
  p.solid(cut(wheelTeeth(x.teeth('dateWheel'), R, x.phase('dateWheel')), circle(0, 0, 0.52, 28), ...win), -0.95, -0.82, slots(M.giltGrained(R), M.giltGrained(R), M.giltPolished, M.gilt), { top: 0.02, bottom: 0.03 }, g);
  // Finger that points outwards at midnight.
  const a = Math.atan2(W[1], W[0]), c = Math.cos(a), s = Math.sin(a);
  const f: Ring = round([[0.3, -0.62], [2.4, -0.3], [3.5, -0.24], [3.6, 0], [3.5, 0.24], [2.4, 0.3], [0.3, 0.62]], [0, 0.6, 0.08, 0.08, 0.08, 0.6, 0]).map(([u, v]) => [u * c - v * s, u * s + v * c] as P);
  p.solid(cut(union(circle(0, 0, 0.95, 44), f), circle(0, 0, 0.52, 28)), -1.18, -0.99, slots(M.steelPolished), { top: 0.02, bottom: 0.03 }, g);
  p.solid(cut(circle(0, 0, 0.8, 40), circle(0, 0, 0.52, 28)), -1.0, -0.94, slots(M.steelPolished), { top: 0 }, g);
  p.update = (q) => { g.rotation.z = q.dateWheel; };
  return p;
}

const pillar = (p: Part, at: Vec2) => p.solid(cut(disc(...at, 0.75, 32), circle(...at, 0.35, 18)), COVER[1] - 0.01, -0.45, slots(p.M.steel), { top: 0 });

export function minuteBridge(x: Ctx) {
  const { M } = x, p = new Part('minuteBridge', x, [0, 9], D, -1.3), mi = x.at('minute'), co = x.at('corrector');
  const screws: Vec2[] = [[5.6, 9.4]];
  const outline = round([[0.0, 5.9], [0.0, 4.6], [2.4, 4.3], [6.4, 7.0], [7.6, 9.8], [6.3, 11.6], [2.4, 12.6], [-1.4, 12.7], [-4.4, 11.4], [-4.2, 9.2], [-1.6, 8.9]], [0.8, 0.8, 1, 1.4, 1.4, 1.2, 3, 2, 1, 1, 1.6]);
  p.solid(cut(outline, ...[mi, co].map((a) => circle(...a, 0.27, 24)), ...screws.map((s) => circle(...s, 0.78, 36)), circle(0, 0, 4.55, 90)), ...COVER, slots(M.steel, M.steelBrushed, M.polished, M.steel), { top: 0, bottom: 0.035 });
  for (const s of screws) { pillar(p, s); p.screw(s, COVER[0] + 0.07, { r: 0.75, h: 0.1, up: false, shank: 0.7, slot: 0.11 }); }
  p.cover = true;
  return p;
}

/** Angle of the jumper's nose: midway between two teeth, lower left of the dial. */
const noseAt = (x: Ctx) => { const t = toothAt(x), s = TAU / N; return t + (Math.round((-148 * DEG - t) / s) + 0.5) * s; };
export const SPRING_FOOT: Vec2 = [-3.9, -8.3];
export function dateJumper(x: Ctx) {
  const { M } = x, p = new Part('dateJumper', x, SPRING_FOOT, D, -1.1), g = p.shaft(SPRING_FOOT), a = noseAt(x);
  const pol = (r: number, d: number): P => [r * Math.cos(a + d) - SPRING_FOOT[0], r * Math.sin(a + d) - SPRING_FOOT[1]];
  const arm = smoothStrip([[0, 0], pol(9.6, 0.62), pol(11.0, 0.3), pol(11.75, 0.02)], (t) => 0.75 - 0.42 * t);
  const nose = [pol(11.5, -0.055), pol(12.62, -0.012), pol(12.62, 0.012), pol(11.5, 0.055)];
  p.solid(cut(union(arm, circle(0, 0, 0.95, 36), nose), circle(0, 0, 0.36, 20)), -1.17, -0.99, slots(M.steelPolished), { top: 0.02, bottom: 0.03 }, g);
  p.update = (q) => { const f = Math.abs(q.date - Math.round(q.date)); g.rotation.z = -0.075 * Math.min(1, f / 0.5); };
  return p;
}

export function datePlate(x: Ctx) {
  const { M } = x, p = new Part('datePlate', x, [-1, -7.4], D, -1.3), G = x.at('dateGear'), W = x.at('dateWheel'), screws: Vec2[] = [SPRING_FOOT, [1.6, -10.9]];
  const g = p.shaft(G);
  pinion(p, g, 'dateGear', -0.8, -0.62, 0.2); pinion(p, g, 'datePinion', -1.0, -0.79, 0.2);
  p.turn([[0.2, COVER[0] - 0.02], [0.2, -0.56]], M.steelPolished, p.shaft(G), 0.02);
  const outline = round([[-7.6, -7.0], [-5.4, -5.9], [-1.4, -5.5], [0.4, -4.75], [2.0, -5.4], [5.4, -6.3], [6.5, -7.6], [5.4, -8.9], [3.4, -10.6], [1.6, -12.4], [-0.6, -11.2], [-4.2, -9.9], [-7.0, -9.2]], [0.9, 1.6, 1.6, 1, 1.4, 0.9, 1, 1.2, 1.6, 1.2, 1.6, 1.4, 0.9]);
  p.solid(cut(outline, circle(...W, 0.52, 28), circle(...G, 0.2, 20), ...screws.map((s) => circle(...s, 0.78, 36))), ...COVER, slots(M.steel, M.steelBrushed, M.polished, M.steel), { top: 0, bottom: 0.035 });
  pillar(p, screws[1]!);
  for (const s of screws) p.screw(s, COVER[0] + 0.07, { r: 0.75, h: 0.1, up: false, shank: 0.7, slot: 0.11 });
  p.update = (a) => { g.rotation.z = a.dateGear; };
  p.cover = true;
  return p;
}

export function dialRing(x: Ctx) {
  const { M } = x, p = new Part('dialRing', x, [0, 17.8], D, -1.2);
  const ears = [40, 130, 220, 310].map((d) => region([...arc(0, 0, 17.6, (d - 4) * DEG, (d + 4) * DEG, 8), ...arc(0, 0, 16.9, (d + 3) * DEG, (d - 3) * DEG, 8)]));
  const flat: Region = cut(circle(0, 0, 18.2, 240), circle(0, 0, 17.4, 240));
  p.solid(flat, x.Z.dialBack + 0.02, DATE_SEAT, slots(M.giltPolished), { top: 0, bottom: 0.04 });
  p.solid(union(...(ears as [Region, ...Region[]])), x.Z.dialBack + 0.02, -1.24, slots(M.giltPolished), { top: 0, bottom: 0.03 });
  return p;
}
