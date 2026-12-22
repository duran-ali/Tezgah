import { Group } from 'three';
import type { PartId } from '../../sim/calibre';
import { DEG, TAU, type Vec2 } from '../../sim/constants';
import type { Angles } from '../../sim/movement';
import { circle, cut, rect, region, round, union, type P, type Ring } from '../../geo/poly';
import { spokeWindows, wheelTeeth } from '../../geo/gear';
import { lathe } from '../../geo/solid';
import { slots } from '../materials';
import { smoothStrip } from './body';
import { heart } from './chrono';
import { DOWN as D, Part, type Ctx } from './common';
import { print } from './finish';
import { giltWheel, toothed } from './train';

/** Hour counter under the calendar, the dial with its three counters, their hands and the pushers. */
const from = ([a, b]: Vec2, pts: P[]): P[] => pts.map(([x, y]) => [x - a, y - b]);
const face = (x: Ctx) => slots(x.M.steel, x.M.steelBrushed, x.M.polished, x.M.steelPolished);
const RIM_R = 3.19, HEART = 0.72, UPPER: [number, number] = [-0.7, -0.55], TOP: [number, number] = [-0.96, -0.78];

function hourCounter(x: Ctx) {
  const { M } = x, H = x.at('hourCounter'), p = new Part('hourCounter', x, H, D, -0.6), low = p.shaft(H), up = p.shaft(H);
  toothed(p, low, 'hourDrive', [-0.45, -0.31], { hub: 0.95, rim: 0.4, arm: 0.42, arms: 4 });
  // The upper wheel rides on the lower one by friction. Its rim is finely cut for the lock.
  p.solid(cut(wheelTeeth(126, RIM_R, 0, { width: 0.5, add: 0.9, ded: 1.1 }), ...spokeWindows(3, 1.35, RIM_R - 0.55, 0.62, 0.3, 0.4)), ...UPPER, giltWheel(M, RIM_R), { top: 0.02, bottom: 0.02 }, up);
  p.turn([[0.62, UPPER[1] - 0.01], [0.62, -0.44]], M.steelPolished, up, 0.02);
  p.solid(cut(heart(HEART), circle(0, 0, 0.13, 20)), ...TOP, slots(M.steelPolished, M.steelGrained(1.8), M.polished, M.steelPolished), { top: 0.02, bottom: 0.03 }, up);
  p.turn([[0.55, TOP[1] - 0.01], [0.55, UPPER[0] + 0.01]], M.steelPolished, up, 0.02);
  p.turn([[0.09, -3.0], [0.13, -2.6], [0.13, 0.3]], M.steelPolished, up, 0.02);
  p.update = (a) => { low.rotation.z = a.hourDrive; up.rotation.z = a.hourCounter; };
  return p;
}

const HAMMER_AT: Vec2 = [-13.2, 5.4], LOCK_AT: Vec2 = [-14.0, -4.4], COIL: Vec2 = [-15.6, 1.4];
const post = (p: Part, at: Vec2, r: number, z: number) => p.turn([[r, z], [r, -0.49]], p.M.steelPolished, p.shaft(at), 0.03);
function hourHammer(x: Ctx) {
  const H = x.at('hourCounter'), p = new Part('hourHammer', x, [-11, 5], D, -0.8), g = p.shaft(HAMMER_AT), push = p.shaft(HAMMER_AT), y = HEART * 0.9, bore = circle(0, 0, 0.42, 26);
  // The face settles on both lobes of the heart.
  const head = round(from(HAMMER_AT, [[H[0] - 1.35, y], [H[0] + 1.35, y], [H[0] + 1.3, 1.7], [-10.0, 3.4], [-11.6, 5.6], [-12.6, 4.2], [-11.4, 2.2]]), [0.1, 0.1, 0.6, 1.4, 1, 0.8, 0.6]);
  p.solid(cut(union(head, circle(0, 0, 1.05, 40), smoothStrip(from(HAMMER_AT, [[...HAMMER_AT], [-11.8, 4.7], [-10.8, 3.4]]), 1.7)), bore), ...TOP, face(x), { top: 0.02, bottom: 0.04 }, g);
  // Operating lever: the lower pusher works on its end.
  const lever = smoothStrip(from(HAMMER_AT, [[...HAMMER_AT], [-12.6, 8.2], [-10.8, 11.6], [-8.9, 14.2]]), (t) => 1.7 - 0.6 * t);
  p.solid(cut(union(lever, circle(0, 0, 1.0, 40), round(from(HAMMER_AT, [[-9.9, 14.7], [-7.7, 13.7], [-7.45, 14.3], [-9.6, 15.3]]), 0.12)), bore), -0.75, -0.6, face(x), { top: 0.02, bottom: 0.03 }, push);
  post(p, HAMMER_AT, 0.4, -1.0);
  p.update = (a) => { g.rotation.z = 0.36 * (1 - a.hammer); push.rotation.z = 0.05 * a.pushB; };
  return p;
}
function hourLock(x: Ctx) {
  const H = x.at('hourCounter'), p = new Part('hourLock', x, LOCK_AT, D, -0.6), g = p.shaft(LOCK_AT), a = Math.atan2(-2.0, -2.5), at = (r: number, d: number): P => [H[0] + r * Math.cos(a + d), H[1] + r * Math.sin(a + d)];
  const arm = smoothStrip(from(LOCK_AT, [[...LOCK_AT], [-13.6, -3.4], at(RIM_R + 0.5, 0)]), (t) => 1.4 - 0.5 * t), tail = smoothStrip(from(LOCK_AT, [[...LOCK_AT], [-14.9, -2.6], [-15.1, -1.4]]), (t) => 1.2 - 0.7 * t);
  // Shoe with fine teeth that grips the rim.
  const shoe = [...Array.from({ length: 9 }, (_, i) => at(RIM_R + (i % 2 ? 0.02 : 0.09), -0.16 + 0.04 * i)), at(RIM_R + 0.7, 0.14), at(RIM_R + 0.7, -0.14)];
  p.solid(cut(union(arm, tail, circle(0, 0, 0.9, 36), from(LOCK_AT, shoe)), circle(0, 0, 0.36, 24)), ...UPPER, face(x), { top: 0.02, bottom: 0.03 }, g);
  post(p, LOCK_AT, 0.34, -0.78);
  p.update = (q) => { g.rotation.z = 0.16 * q.clutch; };
  return p;
}
/** Hairpin: one leg presses the hammer, the other the lock. */
function hourSpring(x: Ctx) {
  const p = new Part('hourSpring', x, COIL, D, -0.7), S = slots(x.M.steelPolished);
  p.solid(cut(circle(...COIL, 0.62, 36), circle(...COIL, 0.44, 30)), -0.9, -0.68, S, { top: 0.04, bottom: 0.04 });
  p.solid(region(smoothStrip([[-15.05, 1.2], [-14.3, 2.4], [-13.4, 3.4], [-12.55, 3.95]], 0.18)), -0.9, -0.79, S, { top: 0.04, bottom: 0.04 });
  p.solid(region(smoothStrip([[-16.1, 1.1], [-16.1, 0], [-15.75, -1.2], [-15.35, -1.7]], 0.18)), -0.72, -0.6, S, { top: 0.04, bottom: 0.04 });
  post(p, COIL, 0.42, -0.95);
  return p;
}

// ---------- dial ----------
const FONT = '"Archivo Variable", Arial, sans-serif', SUB = 4.3;
const DATE_WINDOW = round([[-1.3, 11.55], [1.3, 11.55], [1.3, 14.75], [-1.3, 14.75]], 0.12), DAY_WINDOW = round([[-1.3, 6.75], [1.3, 6.75], [1.3, 10.35], [-1.3, 10.35]], 0.12);
function dial(x: Ctx) {
  const { M, Z } = x, z = Z.dial, look = x.dial, tone = M.dials[look.face], sub = look.dark ? tone.sub : M.dials.opaline.sub, p = new Part('dial', x, [0, 0], D, z), windows = [DATE_WINDOW, DAY_WINDOW], centre = circle(0, 0, 1.3, 40);
  const subs = (['fourth', 'minuteCounter', 'hourCounter'] as const).map((k) => x.at(k));
  p.solid(cut(circle(0, 0, 18.1, 240), centre, ...windows, ...subs.map((s) => circle(...s, SUB, 120))), z, z + 0.2, slots(M.rhodium, tone.main, tone.main, M.rhodium), { top: 0, bottom: 0.02 });
  p.solid(cut(circle(0, 0, 18.0, 160), centre, ...windows, ...subs.map((s) => circle(...s, 0.36, 24))), z + 0.19, Z.dialBack, slots(M.rhodium, tone.main), { top: 0 });
  for (const s of subs) {
    const g = p.shaft(s);
    p.solid(cut(circle(0, 0, SUB + 0.02, 120), circle(0, 0, 0.36, 24)), z + 0.14, z + 0.2, slots(sub), { top: 0 }, g);
    p.mesh(lathe([[SUB - 0.02, z - 0.02], [SUB + 0.1, z - 0.02], [SUB + 0.14, z], [SUB - 0.02, z + 0.13], [SUB - 0.02, z - 0.02]], 120), M.steelPolished, g);
  }
  // One polished frame with a bar between day and date.
  p.solid(cut(round([[-1.62, 6.43], [1.62, 6.43], [1.62, 15.07], [-1.62, 15.07]], 0.22), ...windows), z - 0.12, z + 0.01, slots(M.casePolished), { top: 0, bottom: 0.08 });
  for (let h = 0; h < 12; h++) {
    if (h === 3) continue;
    const r0 = h % 3 ? 12.7 : 14.45, r1 = 15.95, w = h ? 0.52 : 0.42, g = p.shaft([0, 0]); g.rotation.z = h * 30 * DEG;
    for (const off of h ? [0] : [-0.6, 0.6]) {
      const s = p.shaft([0, off], g);
      p.solid(cut(rect(r0, -w, r1, w), rect(r0 + 0.15, -w + 0.15, r1 - 0.15, w - 0.15)), z - 0.26, z + 0.01, slots(M.casePolished), { top: 0, bottom: 0.05 }, s);
      p.solid(region(rect(r0 + 0.14, -w + 0.14, r1 - 0.14, w - 0.14)), z - 0.2, z + 0.01, slots(M.lume), { top: 0 }, s);
    }
  }
  const art = print(36, 36, 56, true, (c) => {
    c.strokeStyle = c.fillStyle = look.ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    // Four strokes to the second.
    for (let i = 0; i < 240; i++) {
      const five = i % 20 === 0, sec = i % 4 === 0;
      c.save(); c.rotate((i / 240) * TAU); c.lineWidth = five ? 0.17 : sec ? 0.1 : 0.05; c.beginPath(); c.moveTo(0, -17.4); c.lineTo(0, five ? -16.4 : sec ? -16.6 : -16.95); c.stroke(); c.restore();
    }
    c.font = `400 0.68px ${FONT}`; c.letterSpacing = '0.16px';
    look.lines.forEach((t, i) => c.fillText(t, 6.3, 3.9 + i * 1.05));
  });
  art.position.z = z - 0.004; p.object.add(art);
  const scale = (s: Vec2, n: number, long: number, text: (i: number) => string | null) => {
    const m = print(9, 9, 110, true, (c) => {
      c.strokeStyle = c.fillStyle = '#f1f1ec'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `500 0.92px ${FONT}`;
      for (let i = 0; i < n; i++) {
        const big = i % long === 0, a = (i / n) * TAU, t = text(i);
        c.save(); c.rotate(a); c.lineWidth = big ? 0.11 : 0.055; c.beginPath(); c.moveTo(0, -4.02); c.lineTo(0, big ? -3.4 : -3.65); c.stroke(); c.restore();
        if (t) c.fillText(t, 2.72 * Math.sin(a), -2.72 * Math.cos(a) + 0.05);
      }
    });
    m.position.set(...s, z + 0.134); p.object.add(m);
  };
  scale(subs[0]!, 60, 5, (i) => (i % 15 ? null : String(i || 60)));
  scale(subs[1]!, 30, 5, (i) => (i % 10 ? null : String(i || 30)));
  scale(subs[2]!, 24, 2, (i) => (i % 6 ? null : String(i / 2 || 12)));
  for (const d of [228, 48]) p.turn([[0.28, Z.dialBack], [0.28, -1.0]], M.gilt, p.shaft([16.3 * Math.cos(d * DEG), 16.3 * Math.sin(d * DEG)]));
  return p;
}

const smallHand = (id: PartId, axis: 'fourth' | 'minuteCounter' | 'hourCounter', angle: (a: Angles) => number) => (x: Ctx) => {
  const { M } = x, S = x.at(axis), z = x.Z.second, p = new Part(id, x, S, D, z), g = p.shaft(S);
  p.solid(cut(union([[-1.25, -0.17], [0, -0.15], [3.3, -0.06], [3.55, 0], [3.3, 0.06], [0, 0.15], [-1.25, 0.17]], circle(0, 0, 0.44, 32)), circle(0, 0, 0.09, 20)), z, z + 0.1, slots(M.white), { top: 0.01, bottom: 0.03 }, g);
  p.turn([[0.14, z - 0.06], [0.24, z + 0.01]], M.steelPolished, g, 0.03);
  p.update = (a) => { g.rotation.z = angle(a); };
  return p;
};

function chronoHand(x: Ctx) {
  const { M } = x, z = -3.84, p = new Part('chronoHand', x, [0, 0], D, z), g = p.shaft([0, 0]);
  const weight: Ring = round([[-5.6, -0.5], [-3.4, -0.26], [-3.4, 0.26], [-5.6, 0.5]], [0.16, 0.1, 0.1, 0.16]);
  p.solid(cut(union([[-5, -0.15], [0, -0.14], [16.3, -0.04], [16.3, 0.04], [0, 0.14], [-5, 0.15]], weight, circle(0, 0, 0.78, 48)), circle(0, 0, 0.13, 20)), z, z + 0.12, slots(x.dial.dark ? M.white : M.red), { top: 0.01, bottom: 0.03 }, g);
  p.turn([[0.3, z - 0.1], [0.42, z + 0.01]], M.steelPolished, g, 0.04);
  p.solid(cut(circle(0, 0, 0.42, 36), circle(0, 0, 0.13, 20)), z + 0.1, z + 0.24, slots(M.steelPolished), { top: 0.02 }, g);
  p.update = (a) => { g.rotation.z = a.chrono; };
  return p;
}

function pushers(x: Ctx) {
  const { M } = x, p = new Part('pushers', x, [0, 22], D.clone().set(0, 1, 0), 2);
  const make = (at: number) => {
    const out = new Group(); out.rotation.x = -Math.PI / 2; out.position.set(at, 0, 1.7); p.object.add(out);
    const move = new Group(); out.add(move);
    // Collar fixed in the case, plunger and cap.
    p.mesh(lathe([[0.8, 18.6], [1.5, 18.6], [1.5, 20.2], [1.42, 20.3], [0.8, 20.3], [0.8, 18.6]], 48), M.casePolished, out);
    p.turn([[0.55, 15.95], [0.78, 18.4], [0.78, 21.4]], M.steelPolished, move, 0.05);
    p.turn([[1.75, 21.2], [1.75, 23.2]], slots(M.casePolished, M.casePolished, M.casePolished, M.casePolished), move, 0.22);
    return move;
  };
  const a = make(9.2), b = make(-9.2);
  p.update = (q) => { a.position.z = -0.7 * q.pushA; b.position.z = -0.7 * q.pushB; };
  return p;
}

export const parts = {
  hourCounter, hourHammer, hourLock, hourSpring, dial, chronoHand, pushers,
  secondHand: smallHand('secondHand', 'fourth', (a) => a.fourth), minuteCounterHand: smallHand('minuteCounterHand', 'minuteCounter', (a) => a.minuteCounter), hourCounterHand: smallHand('hourCounterHand', 'hourCounter', (a) => a.hourCounter),
};
