import type { Group } from 'three';
import type { GearName } from '../../sim/calibre';
import { DEG, TAU, type Vec2 } from '../../sim/constants';
import { circle, cut, disc, region, slot, union, type P, type Region, type Ring } from '../../geo/poly';
import { pinionTeeth, spokeWindows, wheelTeeth } from '../../geo/gear';
import { slots, type Materials } from '../materials';
import { Part, UP, type Ctx } from './common';

export const giltWheel = (M: Materials, r: number) => slots(M.giltGrained(r), M.giltGrained(r), M.giltPolished, M.gilt);

export interface WheelShape { hub: number; rim: number; arm: number; arms?: number; collet?: number }
export function toothed(p: Part, g: Group, wheel: GearName, z: readonly [number, number], { hub, rim, arm, arms = 5, collet = 0.62 }: WheelShape) {
  const { x } = p, n = x.teeth(wheel), R = x.pitch(wheel), m = (2 * R) / n;
  p.solid(cut(wheelTeeth(n, R, x.phase(wheel)), ...spokeWindows(arms, hub, R - 1.5 * m - rim, arm, 0.22, 0.3)), z[0], z[1], giltWheel(p.M, R), { top: 0.025, bottom: 0.025 }, g);
  p.turn([[collet, z[0] - 0.06], [collet, z[1] + 0.07]], p.M.steelPolished, g, 0.03);
}
export function pinion(p: Part, g: Group, key: GearName, z0: number, z1: number, bore = 0) {
  const { M, x } = p, teeth = pinionTeeth(x.teeth(key), x.pitch(key), x.phase(key));
  p.solid(bore ? cut(teeth, circle(0, 0, bore, 32)) : region(teeth), z0, z1, slots(M.steelPolished, M.steelPolished, M.polished, M.steelPolished), { top: 0.04, bottom: 0.04 }, g);
}

/** Upper end of the arbors in an automatic. */
const tip = (x: Ctx) => x.Z.bridge - 0.14;

/** First wheel of the 2824-2's train: takes the barrel's torque around the centre. */
export function greatWheel(x: Ctx) {
  const p = new Part('greatWheel', x, x.at('great'), UP, 1.5);
  const g = p.shaft(x.at('great'));
  toothed(p, g, 'greatWheel', [0.85, 1.0], { hub: 1.7, rim: 0.55, arm: 0.6 });
  pinion(p, g, 'greatPinion', 1.08, 2.3);
  p.turn([[0.12, 0.4], [0.12, 0.72], [0.55, 0.76], [0.55, 2.42], [0.12, 2.46], [0.12, tip(x)]], p.M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.great; };
  return p;
}
export function thirdWheel(x: Ctx) {
  const p = new Part('thirdWheel', x, x.at('third'), UP, 1.5);
  const g = p.shaft(x.at('third')), auto = !!x.c.spec.automatic;
  toothed(p, g, 'thirdWheel', x.Z.third, { hub: 0.95, rim: 0.5, arm: 0.42 });
  if (auto) {
    // The pinion is as long as the plate is thick: it also turns the hands' wheel on the dial side.
    pinion(p, g, 'thirdPinion', -0.28, 1.08);
    p.turn([[0.12, -0.52], [0.12, -0.32], [0.4, -0.3], [0.4, 2.66], [0.12, 2.7], [0.12, tip(x)]], p.M.steelPolished, g, 0.02);
  } else {
    pinion(p, g, 'thirdPinion', 1.98, 2.62);
    p.turn([[0.12, 0.4], [0.12, 0.72], [0.3, 0.76], [0.3, 2.66], [0.12, 2.72], [0.12, 3.36]], p.M.steelPolished, g, 0.02);
  }
  p.update = (a) => { g.rotation.z = a.third; };
  return p;
}
export function fourthWheel(x: Ctx) {
  const p = new Part('fourthWheel', x, x.at('fourth'), UP, 1.6);
  const g = p.shaft(x.at('fourth'));
  if (x.c.spec.automatic) {
    toothed(p, g, 'fourthWheel', x.Z.fourth, { hub: 0.9, rim: 0.42, arm: 0.36, collet: 0.5 });
    pinion(p, g, 'fourthPinion', 2.38, 2.68);
    p.turn([[0.13, x.Z.second - 0.06], [0.2, x.Z.second + 0.26], [0.2, 2.3], [0.3, 2.34], [0.3, 3.0], [0.12, 3.04], [0.12, tip(x)]], p.M.steelPolished, g, 0.02);
  } else {
    toothed(p, g, 'fourthWheel', x.Z.fourth, { hub: 0.9, rim: 0.48, arm: 0.4 });
    pinion(p, g, 'fourthPinion', 0.92, 1.42);
    p.turn([[0.12, -1.16], [0.12, 0.74], [0.27, 0.78], [0.27, 2.62], [0.12, 2.66], [0.12, 3.36]], p.M.steelPolished, g, 0.02);
  }
  p.update = (a) => { g.rotation.z = a.fourth; };
  return p;
}
export function centreWheel(x: Ctx) {
  const p = new Part('centreWheel', x, [0, 0], UP, 2.4);
  const g = p.shaft([0, 0]);
  toothed(p, g, 'centreWheel', x.Z.centre, { hub: 1.35, rim: 0.68, arm: 0.62 });
  pinion(p, g, 'centrePinion', 1.5, 2.34);
  p.turn([[0.4, -1.7], [0.4, 0.82], [0.62, 0.86], [0.62, 1.52], [0.62, 2.62], [0.2, 2.66], [0.2, 3.36]], p.M.steelPolished, g, 0.03);
  p.update = (a) => { g.rotation.z = a.centre; };
  return p;
}

/** Angle between the escapement line and the point where a tooth rests on a pallet stone. */
export const lockAngle = (x: Ctx) => (x.c.spec.escape.span * Math.PI) / x.c.spec.escape.teeth;

/** Club-toothed escape wheel. At rotation 0 one locking corner sits on the entry stone. */
export function clubTeeth(x: Ctx): Ring {
  const { teeth: n, radius: R } = x.c.spec.escape, k = (15 / n) * DEG, out: Ring = [];
  const at = (r: number, d: number, a: number) => out.push([R * r * Math.cos(a + d * k), R * r * Math.sin(a + d * k)] as P);
  for (let i = 0; i < n; i++) {
    const a = x.escapeLine + lockAngle(x) + (i * TAU) / n;
    // The wheel turns clockwise, so the locking corner leads and the heel trails.
    at(0.745, 4.6, a); at(0.8, 3.6, a); at(0.9, 1.7, a); at(0.985, 0, a); at(1.012, 4.4, a); at(0.965, 5.6, a); at(0.9, 6.0, a); at(0.8, 7.6, a); at(0.755, 10.2, a); at(0.745, 14, a); at(0.745, 20, a);
  }
  return out;
}
export function escapeWheel(x: Ctx) {
  const { M, Z } = x, R = x.c.spec.escape.radius, auto = !!x.c.spec.automatic;
  const p = new Part('escapeWheel', x, x.at('escape'), UP, 1);
  const g = p.shaft(x.at('escape'));
  p.solid(cut(clubTeeth(x), ...spokeWindows(4, 0.62, R * 0.655, 0.3, 0.18)), Z.escape[0], Z.escape[1], slots(M.steelPolished, M.steelGrained(3.2), M.polished, M.steelPolished), { top: 0.02, bottom: 0.02 }, g);
  if (auto) {
    pinion(p, g, 'escapePinion', 2.7, 3.0);
    p.turn([[0.1, 0.4], [0.1, 0.72], [0.22, 0.78], [0.22, 3.04], [0.1, 3.06], [0.1, tip(x)]], M.steelPolished, g, 0.02);
  } else {
    pinion(p, g, 'escapePinion', 1.28, 2.0);
    p.turn([[0.1, 0.4], [0.1, 0.72], [0.22, 0.78], [0.22, 2.5], [0.1, 2.55], [0.1, 3.36]], M.steelPolished, g, 0.02);
  }
  p.turn([[0.42, 0.9], [0.42, 1.14]], M.steelPolished, g, 0.03);
  p.update = (a) => { g.rotation.z = a.escape; };
  return p;
}

/** Bridge built as a slab on a wall, hollow above the wheels, with bearings and screws. */
export function bridge(p: Part, outline: Region, hollows: (Region | Ring)[], layers: { z0: number; z1: number; cuts: (Region | Ring)[] }[], screws: Vec2[]) {
  const { M, x } = p;
  const swing = disc(...x.at('balance'), x.L.balanceR + 0.25);
  const bores = screws.map(([a, b]) => circle(a, b, 0.55, 20));
  const sinks = screws.map(([a, b]) => circle(a, b, 1.18, 44));
  p.solid(cut(outline, swing, ...hollows, ...bores), x.Z.plateTop, layers[0]!.z0, slots(M.rhodium), { top: 0 });
  layers.forEach((l, i) => {
    const top = i === layers.length - 1;
    p.solid(cut(outline, swing, ...l.cuts, ...bores), l.z0 - 0.01, top ? l.z1 - 0.27 : l.z1, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0 });
    if (top) p.solid(cut(outline, swing, ...l.cuts, ...sinks), l.z1 - 0.28, l.z1, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.1 });
  });
  for (const s of screws) p.screw(s, layers.at(-1)!.z1 - 0.28, { h: 0.42 });
  p.cover = true;
}
/** Room for the wheels of the train below a bridge. */
export function trainHollows(x: Ctx) {
  const room = (g: GearName, d = 0.55) => disc(...x.at(x.c.gear(g).axis), x.pitch(g) + d);
  return union(room('thirdWheel'), room('fourthWheel'), disc(...x.at('escape'), x.c.spec.escape.radius + 0.4), region(slot(x.at('escape') as P, x.at('pallet') as P, 2.7)),
    x.c.spec.automatic ? room('greatWheel') : room('centreWheel', 0.6));
}

export function trainBridge(x: Ctx) {
  const { L, Z } = x, auto = !!x.c.spec.automatic;
  const s = L.trainBridge.screws, p = new Part('trainBridge', x, [(s[0]![0] + s[1]![0]) / 2, (s[0]![1] + s[1]![1]) / 2], UP, 3.4);
  const js: [Vec2, number][] = auto
    ? [[x.at('great'), 0.86], [x.at('third'), 0.8], [x.at('fourth'), 0.8], [x.at('escape'), 0.66]]
    : [[x.at('third'), 0.98], [x.at('fourth'), 0.98], [x.at('escape'), 0.88]];
  const dish = js.map(([a, r]) => circle(a[0], a[1], r + (auto ? 0.24 : 0.34), 48));
  const set = js.map(([a, r]) => circle(a[0], a[1], r, 44));
  // On the 2824-2 the ratchet wheel and the pinion that drives it lie in the same layer as this bridge.
  const clear = auto ? [disc(...x.at('barrel'), x.pitch('ratchet') + 0.42), disc(...x.at('autoDriver'), 1.15)] : [];
  const mid = Z.bridge - 0.26;
  bridge(p, L.trainBridge.outline, [trainHollows(x), ...(auto ? [disc(...x.at('barrel'), x.pitch('barrel') + 0.5)] : [])], [{ z0: Z.bridge0, z1: mid, cuts: [...set, ...clear] }, { z0: mid, z1: Z.bridge, cuts: [...dish, ...clear] }], s);
  for (const [a, r] of js) p.jewel(a, Z.bridge0 + (auto ? 0.04 : 0.2), Z.bridge - 0.14, r, true, 0.13);
  return p;
}
