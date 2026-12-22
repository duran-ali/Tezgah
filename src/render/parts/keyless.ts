import { Group, Vector3 } from 'three';
import { TAU, type Vec2 } from '../../sim/constants';
import { mod, toothPhase } from '../../sim/calibre';
import { circle, clip, cut, disc, rect, region, rotate, round, smooth, union, type P, type Ring } from '../../geo/poly';
import { pinionTeeth, wheelTeeth } from '../../geo/gear';
import { slots } from '../materials';
import { CORRECTOR_PIVOT } from '../layout';
import { DOWN, Part, type Ctx } from './common';
import { smoothStrip } from './body';

const mirror = (r: Ring): Ring => r.map(([x, y]) => [-x, y] as P).reverse();
const D = DOWN;

/** Group whose local z axis runs along the stem (+y), at stem height. */
export function stemFrame(p: Part) {
  const outer = new Group(), dy = p.x.L.keyless.dy; outer.rotation.x = -Math.PI / 2; outer.position.y = dy; outer.position.z = p.x.Z.stem;
  const spin = new Group(); outer.add(spin); p.object.add(outer);
  return { outer, spin };
}
/** Ring of ratchet (Breguet) or square clutch teeth on an end face. */
export function faceTeeth(n: number, r0: number, r1: number, fill: number): Ring[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * TAU, b = a + (TAU / n) * fill, k = 5;
    const at = (r: number, t: number): P => [r * Math.cos(a + (b - a) * t), r * Math.sin(a + (b - a) * t)];
    return [...Array.from({ length: k + 1 }, (_, j) => at(r1, j / k)), ...Array.from({ length: k + 1 }, (_, j) => at(r0, 1 - j / k))];
  });
}

export function settingLever(x: Ctx) {
  const { M } = x;
  const p = new Part('settingLever', x, x.keylessAt([-3, 15.8]), D, 0.1);
  const S = x.at('settingLever'), g = p.shaft(S), side = x.L.keyless.side;
  const shape = x.keyless(mirror(smooth([[0, 16.25], [0.35, 16.85], [2, 17.45], [3.4, 17], [5.1, 15.6], [5.45, 14.7], [4.7, 14.3], [3.6, 13.5], [2.7, 12.6], [2.05, 12.9], [2.75, 14.2], [2.8, 15.4], [1.7, 15.95], [0.5, 15.85]], 7)));
  const local = shape.map(([a, b]) => [a - S[0], b - S[1]] as P), [qx, qy] = x.keylessAt([-4.95, 14.85]);
  p.solid(cut(local, circle(0, 0, 0.45, 24)), 0.06, 0.28, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.04, bottom: 0.06 }, g);
  const pin = p.shaft([qx - S[0], qy - S[1]], g);
  p.turn([[0.26, -0.34], [0.26, 0.1]], M.steelPolished, pin);
  const s = p.screw([0, 0], 0.06, { r: 0.85, h: 0.3, up: false, shank: 0.6 });
  g.add(s);
  p.update = (_a, _m, pull) => { g.rotation.z = side * 0.3 * pull; };
  return p;
}

export function windingPinion(x: Ctx) {
  const { M } = x;
  const p = new Part('windingPinion', x, x.keylessAt([0, 15.3]), D, 0);
  const { spin } = stemFrame(p);
  const R = 1.52;
  const phase = (() => {
    const fine = !!x.c.spec.gears.crownFine, cx = x.at('crownWheel')[0], r = x.pitch(fine ? 'crownFine' : 'crownWheel');
    const p1 = toothPhase(Math.atan2(Math.sqrt(r * r - cx * cx), -cx), x.phase(fine ? 'crownFine' : 'crownWheel'), x.teeth('crownWheel'));
    return -Math.PI / 2 - ((0.5 - p1) * TAU) / x.c.spec.windingPinion;
  })();
  p.solid(cut(wheelTeeth(x.c.spec.windingPinion, R, phase, { add: 0.95, ded: 1.2 }), circle(0, 0, 0.56)), 14.98, 15.72, slots(M.steelPolished, M.steel, M.polished, M.steel), { top: 0.06, bottom: 0.04 }, spin);
  p.solid(cut(circle(0, 0, 1.15), circle(0, 0, 0.56)), 14.82, 14.98, slots(M.steel), { top: 0 }, spin);
  p.solid(faceTeeth(12, 0.75, 1.15, 0.5).map((r) => [r]), 14.62, 14.82, slots(M.steelPolished), { top: 0, bottom: 0.03 }, spin);
  p.update = (a) => { spin.rotation.z = (-a.crownWheel * x.teeth('crownWheel')) / x.c.spec.windingPinion; };
  return p;
}

export function slidingPinion(x: Ctx) {
  const { M } = x;
  const p = new Part('slidingPinion', x, x.keylessAt([0, 13.4]), D, 0);
  const { outer, spin } = stemFrame(p);
  const bore = rect(-0.36, -0.36, 0.36, 0.36);
  const S = slots(M.steelPolished, M.steelPolished, M.polished, M.steel);
  p.solid(cut(circle(0, 0, 1.15), bore), 13.72, 14.4, S, { top: 0.03, bottom: 0.04 }, spin);
  p.solid(faceTeeth(12, 0.75, 1.15, 0.5).map((r) => [r]), 14.4, 14.6, S, { top: 0.03 }, spin);
  p.solid(cut(circle(0, 0, 0.74), bore), 13.2, 13.74, S, { top: 0 }, spin);
  // The 2824-2's pinion is shorter: its setting wheel sits closer to the crown.
  const short = !!x.c.spec.automatic;
  if (!short) p.solid(cut(circle(0, 0, 1.15), bore), 12.75, 13.22, S, { top: 0.04 }, spin);
  p.solid(cut(wheelTeeth(x.c.spec.slidingPinion, short ? 1.14 : 1.02, 0, { add: 0.9, ded: 1.3, width: 0.42 }), bore), short ? 12.64 : 12.05, short ? 13.22 : 12.77, S, { top: 0, bottom: 0.08 }, spin);
  const { dy, travel } = x.L.keyless;
  p.update = (a, _m, pull) => { spin.rotation.z = -a.crown; outer.position.y = dy - travel * pull; };
  return p;
}

export function stem(x: Ctx) {
  const { M } = x;
  const p = new Part('stem', x, [0, 22], new Vector3(0, 1, 0), x.Z.stem);
  const { outer, spin } = stemFrame(p), dy = x.L.keyless.dy, tip = 0.85 - x.L.keyless.travel;
  outer.position.y = 0;
  p.turn([[0.22, 10.35 + dy + tip], [0.22, 11.1 + dy], [0.3, 11.2 + dy]], M.steelPolished, spin, 0.04);
  p.solid(region(round(rect(-0.34, -0.34, 0.34, 0.34), 0.05)), 11.1 + dy, 14.7 + dy, slots(M.steelPolished), { top: 0.02, bottom: 0.05 }, spin);
  p.turn([[0.54, 14.7 + dy], [0.54, 16.05 + dy], [0.3, 16.05 + dy], [0.3, 16.55 + dy], [0.54, 16.55 + dy], [0.54, 18.2], [0.46, 18.2], [0.46, 22.2], [0.46, 22.3]], M.steelPolished, spin);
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

export function yoke(x: Ctx) {
  const { M } = x;
  const p = new Part('yoke', x, x.keylessAt([4, 13.3]), D, 0.1);
  const [px, py] = x.at('yoke');
  const g = p.shaft(x.at('yoke'));
  const local = (r: Ring) => x.keyless(r).map(([a, b]) => [a - px, b - py] as P), { side, travel } = x.L.keyless;
  const arm = smoothStrip([[8.2, 13.2], [5.6, 13.1], [3, 13.55], [0.6, 13.46], [-1.3, 13.46]], (t) => 0.95 - 0.5 * Math.min(1, Math.max(0, t * 1.9 - 0.45)));
  p.solid(cut(union(local(arm), circle(0, 0, 1.0)), circle(0, 0, 0.52)), 0.06, 0.27, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.03, bottom: 0.05 }, g);
  // Tongue that reaches into the pinion groove.
  p.solid(region(local(rect(-0.62, 13.27, 0.62, 13.65))), 0.2, 0.62, slots(M.steelPolished), { top: 0.02 }, g);
  p.update = (_a, _m, pull) => { g.rotation.z = (side * travel * pull) / 8.2; };
  return p;
}

const YOKE_SPRING = smoothStrip([[3.1, 12.75], [5.5, 12.3], [8, 12.05], [9.7, 11.7], [10.1, 10.9], [9.5, 10.15], [8.2, 10.1], [6.2, 10.5], [4.2, 10.75]], 0.24);

export function yokeSpring(x: Ctx) {
  const { M } = x;
  const p = new Part('yokeSpring', x, x.keylessAt([6.5, 11.3]), D, 0.1);
  p.solid(region(x.keyless(YOKE_SPRING)), 0.04, 0.26, slots(M.steelPolished), { top: 0.04, bottom: 0.05 });
  return p;
}

/** How far the 2824-2's setting wheel has swung from the minute wheel (0) to the date corrector (1). */
export const dateReach = (pull: number) => 1 - Math.min(1, Math.abs(2 * pull - 1) / 0.8);
export const DATE_SWING = 0.0945;
/** Rest rotation of the corrector: its three fingers stand clear of the date ring's teeth. */
export const correctorRest = (x: Ctx) => { const [a, b] = x.at('corrector'); return Math.atan2(b, a) - Math.PI / 3; };

export function correctorLever(x: Ctx) {
  const { M } = x, S = x.at('setting'), [cx, cy] = CORRECTOR_PIVOT;
  const p = new Part('correctorLever', x, S, D, 0.1);
  const g = p.shaft(CORRECTOR_PIVOT), end: P = [S[0] - cx, S[1] - cy];
  p.solid(cut(union(smoothStrip([[0, 0], [end[0] * 0.5 - 0.25, end[1] * 0.5 + 0.2], end], (t) => 1.0 - 0.25 * t), circle(0, 0, 0.75, 36), circle(...end, 0.62, 32)), circle(0, 0, 0.38, 24)), 0.12, 0.29, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.02, bottom: 0.03 }, g);
  p.turn([[0.36, -0.66], [0.36, 0.2]], M.steelPolished, p.shaft(end, g));
  p.update = (_a, _m, pull) => { g.rotation.z = DATE_SWING * dateReach(pull); };
  return p;
}

export function settingWheel(x: Ctx) {
  const { M } = x, S = x.at('setting'), auto = !!x.c.spec.automatic, n = x.teeth('setting');
  const p = new Part('settingWheel', x, S, D, 0);
  const lever = p.shaft(auto ? CORRECTOR_PIVOT : S);
  const g = p.shaft(auto ? [S[0] - CORRECTOR_PIVOT[0], S[1] - CORRECTOR_PIVOT[1]] : [0, 0], lever);
  const [z0, z1] = auto ? [-0.56, 0.1] : [-0.03, 0.22];
  p.solid(cut(wheelTeeth(n, x.pitch('setting'), x.phase('setting'), { width: 0.44 }), circle(0, 0, auto ? 0.38 : 0.7)), z0, z1, slots(M.steelPolished, M.steelGrained(2), M.polished, M.steel), { top: 0.04, bottom: 0.05 }, g);
  p.update = (a, _m, pull) => {
    const t = auto ? dateReach(pull) : 0;
    let turn = a.setting;
    if (t > 0) {
      // Slides into the nearest tooth space of the corrector as it swings over.
      const C = x.at('corrector'), k = x.teeth('corrector'), w = DATE_SWING, [ex, ey] = [S[0] - CORRECTOR_PIVOT[0], S[1] - CORRECTOR_PIVOT[1]];
      const at: Vec2 = [CORRECTOR_PIVOT[0] + ex * Math.cos(w) - ey * Math.sin(w), CORRECTOR_PIVOT[1] + ex * Math.sin(w) + ey * Math.cos(w)];
      const th = Math.atan2(at[1] - C[1], at[0] - C[0]);
      const want = 0.5 - toothPhase(th, a.corrector + correctorRest(x), k), have = toothPhase(th + Math.PI, turn + x.phase('setting'), n);
      turn += (t * (mod(have - want + 0.5, 1) - 0.5) * TAU) / n;
    }
    lever.rotation.z = DATE_SWING * t; g.rotation.z = turn - lever.rotation.z;
  };
  return p;
}
export function intermediateWheel(x: Ctx) {
  const { M } = x, at = x.at('intermediate'), p = new Part('intermediateWheel', x, at, D, 0);
  const g = p.shaft(at);
  p.solid(cut(wheelTeeth(x.teeth('intermediate'), x.pitch('intermediate'), x.phase('intermediate'), { width: 0.44 }), circle(0, 0, 0.7)), -0.03, 0.22, slots(M.steelPolished, M.steelGrained(2), M.polished, M.steel), { top: 0.04, bottom: 0.05 }, g);
  p.update = (a) => { g.rotation.z = a.intermediate; };
  return p;
}

/** Heights of the motion works. The 2824-2 has the hands' driving wheel and the date train in the same space. */
const motion = (x: Ctx) => (x.c.spec.automatic
  ? { minute: [-0.45, -0.3], minutePinion: [-0.83, -0.45], cannon: [-0.54, -0.18], hour: [-0.8, -0.64] }
  : { minute: [0.0, 0.2], minutePinion: [-0.4, 0.0], cannon: [-0.04, 0.24], hour: [-0.36, -0.18] }) as Record<'minute' | 'minutePinion' | 'cannon' | 'hour', [number, number]>;

export function minuteWheel(x: Ctx) {
  const { M } = x, Zm = motion(x), R = x.pitch('minuteWheel');
  const p = new Part('minuteWheel', x, x.at('minute'), D, 0);
  const g = p.shaft(x.at('minute'));
  const win = [0, 1, 2].map((i) => circle(R * 0.56 * Math.cos((i * TAU) / 3 + 0.5), R * 0.56 * Math.sin((i * TAU) / 3 + 0.5), 0.68, 32));
  p.solid(cut(wheelTeeth(x.teeth('minuteWheel'), R, x.phase('minuteWheel'), { width: 0.44 }), circle(0, 0, 0.26), ...win), ...Zm.minute, slots(M.giltGrained(4), M.giltGrained(4), M.giltPolished, M.gilt), { top: 0.03, bottom: 0.04 }, g);
  p.solid(cut(pinionTeeth(x.teeth('minutePinion'), x.pitch('minutePinion'), x.phase('minutePinion')), circle(0, 0, 0.26)), ...Zm.minutePinion, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0, bottom: 0.04 }, g);
  p.update = (a) => { g.rotation.z = a.minute; };
  return p;
}

export function jumper(x: Ctx) {
  const { M, L } = x, auto = !!x.c.spec.automatic;
  const p = new Part('jumper', x, x.keylessAt([4, 9.5]), D, -0.2);
  const arm = x.keyless(mirror(smoothStrip([[-5.2, 12.6], [-3, 12.7], [0, 13.45], [3, 13.3], [5.2, 13.55], [5.95, 14.6], [5.75, 15.7]], 0.42, 10)));
  const tooth = x.keyless(mirror(round([[5.9, 15.9], [5.35, 15.35], [5.75, 14.95], [5.3, 14.5], [5.8, 14.0], [6.1, 15]], 0.12)));
  // The minute wheel's pinion stands through the plate.
  const holes = auto ? [] : [x.at('setting'), ...(x.c.spec.axes.intermediate ? [x.at('intermediate')] : [])].map(([a, b]) => circle(a, b, 0.72, 32));
  const pinion = disc(...x.at('minute'), x.pitch('minutePinion') + 0.45);
  const body = union(L.keyless.jumperPlate, arm, tooth, ...(auto ? [x.keyless(smoothStrip([[9.0, 10.6], [6.4, 11.4], [4.6, 12.3], [3.0, 12.75]], 0.26))] : []));
  p.solid(cut(clip(body, circle(0, 0, 18.1, 200)), ...holes, pinion, disc(0, 0, auto ? 5 : x.pitch('cannon') + 0.6), circle(...x.at('yoke'), 0.56, 28)), -0.31, -0.1, slots(M.steel, M.steel, M.polished, M.steel), { top: 0.02, bottom: 0.06 });
  for (const s of L.keyless.jumperScrews) p.screw(s, -0.28, { r: 0.85, h: 0.17, up: false, shank: 0.7, slot: 0.13 });
  p.cover = true;
  return p;
}

export function cannon(x: Ctx) {
  const { M, Z } = x, Zm = motion(x), auto = !!x.c.spec.automatic, bore = auto ? 0.44 : 0.4;
  const p = new Part('cannon', x, [0, 0], D, -0.6);
  const g = p.shaft([0, 0]);
  p.solid(cut(pinionTeeth(x.teeth('cannon'), x.pitch('cannon'), x.phase('cannon')), circle(0, 0, bore)), ...Zm.cannon, slots(M.steelPolished, M.steelPolished, M.polished, M.steel), { top: 0.03, bottom: 0.03 }, g);
  if (auto) {
    p.solid(cut(circle(0, 0, 0.7, 40), circle(0, 0, bore, 32)), Z.minute - 0.02, Zm.cannon[0] + 0.02, slots(M.steelPolished), { top: 0, bottom: 0.04 }, g);
    // Driving wheel: held on the pinion by friction, so the hands can be set without moving the train.
    const w = p.shaft([0, 0]), R = x.pitch('drivingWheel');
    p.solid(cut(wheelTeeth(x.teeth('drivingWheel'), R, x.phase('drivingWheel')), circle(0, 0, 0.5, 32), ...[0, 1, 2].map((i) => circle(2.5 * Math.cos(i * TAU / 3), 2.5 * Math.sin(i * TAU / 3), 0.95, 36))), -0.15, 0, giltFace(x, R), { top: 0.025, bottom: 0.025 }, w);
    p.turn([[0.95, -0.21], [0.95, -0.14]], M.steelPolished, g, 0.02);
    p.update = (a) => { g.rotation.z = a.cannon; w.rotation.z = a.centre; };
    return p;
  }
  p.turn([[0.6, -1.78], [0.72, -1.2], [0.72, -0.04]], M.steelPolished, g, 0.05);
  p.update = (a) => { g.rotation.z = a.cannon; };
  return p;
}
const giltFace = (x: Ctx, r: number) => slots(x.M.giltGrained(r), x.M.giltGrained(r), x.M.giltPolished, x.M.gilt);

export function hourWheel(x: Ctx) {
  const { M, Z } = x, Zm = motion(x);
  const p = new Part('hourWheel', x, [0, 0], D, -0.4);
  const g = p.shaft([0, 0]);
  p.solid(cut(wheelTeeth(x.teeth('hourWheel'), x.pitch('hourWheel'), x.phase('hourWheel'), { width: 0.44 }), circle(0, 0, 0.76)), ...Zm.hour, giltFace(x, 4.3), { top: 0.03, bottom: 0.04 }, g);
  p.solid(cut(circle(0, 0, 1.12, 48), circle(0, 0, 0.76, 40)), Z.hour - 0.06, Zm.hour[0] + 0.02, slots(M.giltPolished, M.giltPolished, M.giltPolished, M.gilt), { top: 0, bottom: 0.05 }, g);
  p.update = (a) => { g.rotation.z = a.hour; };
  return p;
}
