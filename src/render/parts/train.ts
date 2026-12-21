import type { Group } from 'three';
import { AXES, DEG, ESCAPE_RADIUS, TAU, TEETH, type Vec2 } from '../../sim/constants';
import { PHASE, PITCH } from '../../sim/gears';
import { circle, cut, disc, rect, region, union, type P, type Region, type Ring } from '../../geo/poly';
import { pinionTeeth, spokeWindows, wheelTeeth } from '../../geo/gear';
import { slots, type Materials } from '../materials';
import { Part, UP, Z } from './common';
import { TRAIN_BRIDGE } from './body';

type G = keyof typeof TEETH;
export const giltWheel = (M: Materials, r: number) => slots(M.giltGrained(r), M.giltGrained(r), M.giltPolished, M.gilt);

function toothed(p: Part, g: Group, wheel: G, z: readonly [number, number], hub: number, rim: number, arm: number) {
  const n = TEETH[wheel], R = PITCH[wheel], m = (2 * R) / n;
  p.solid(cut(wheelTeeth(n, R, PHASE[wheel]), ...spokeWindows(5, hub, R - 1.5 * m - rim, arm, 0.22, 0.3)), z[0], z[1], giltWheel(p.M, R), { top: 0.025, bottom: 0.025 }, g);
  p.turn([[0.62, z[0] - 0.06], [0.62, z[1] + 0.07]], p.M.steelPolished, g, 0.03);
}
function pinion(p: Part, g: Group, key: G, z0: number, z1: number) {
  const M = p.M;
  p.solid(region(pinionTeeth(TEETH[key], PITCH[key], PHASE[key])), z0, z1, slots(M.steelPolished, M.steelPolished, M.polished, M.steelPolished), { top: 0.04, bottom: 0.04 }, g);
}

export function thirdWheel(M: Materials) {
  const p = new Part('thirdWheel', M, AXES.third, UP, 1.5);
  const g = p.shaft(AXES.third);
  toothed(p, g, 'thirdWheel', Z.third, 0.95, 0.5, 0.42);
  pinion(p, g, 'thirdPinion', 1.98, 2.62);
  p.turn([[0.12, 0.4], [0.12, 0.72], [0.3, 0.76], [0.3, 2.66], [0.12, 2.72], [0.12, 3.36]], M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.third; };
  return p;
}
export function fourthWheel(M: Materials) {
  const p = new Part('fourthWheel', M, AXES.fourth, UP, 1.6);
  const g = p.shaft(AXES.fourth);
  toothed(p, g, 'fourthWheel', Z.fourth, 0.9, 0.48, 0.4);
  pinion(p, g, 'fourthPinion', 0.92, 1.42);
  p.turn([[0.12, -1.16], [0.12, 0.74], [0.27, 0.78], [0.27, 2.62], [0.12, 2.66], [0.12, 3.36]], M.steelPolished, g, 0.02);
  p.update = (a) => { g.rotation.z = a.fourth; };
  return p;
}
export function centreWheel(M: Materials) {
  const p = new Part('centreWheel', M, [0, 0], UP, 2.4);
  const g = p.shaft([0, 0]);
  toothed(p, g, 'centreWheel', Z.centre, 1.35, 0.68, 0.62);
  pinion(p, g, 'centrePinion', 1.5, 2.34);
  p.turn([[0.4, -1.7], [0.4, 0.82], [0.62, 0.86], [0.62, 1.52], [0.62, 2.62], [0.2, 2.66], [0.2, 3.36]], M.steelPolished, g, 0.03);
  p.update = (a) => { g.rotation.z = a.centre; };
  return p;
}

/** Club-toothed escape wheel. At rotation 0 one locking corner sits on the entry stone. */
export const ESCAPE_LINE = Math.atan2(AXES.pallet[1] - AXES.escape[1], AXES.pallet[0] - AXES.escape[0]);
function clubTeeth(): Ring {
  const R = ESCAPE_RADIUS, out: Ring = [];
  const at = (r: number, d: number, a: number) => out.push([R * r * Math.cos(a + d * DEG), R * r * Math.sin(a + d * DEG)] as P);
  for (let i = 0; i < 15; i++) {
    const a = ESCAPE_LINE + 30 * DEG + (i * TAU) / 15;
    // The wheel turns clockwise, so the locking corner leads and the heel trails.
    at(0.745, 4.6, a); at(0.8, 3.6, a); at(0.9, 1.7, a); at(0.985, 0, a); at(1.012, 4.4, a); at(0.965, 5.6, a); at(0.9, 6.0, a); at(0.8, 7.6, a); at(0.755, 10.2, a); at(0.745, 14, a); at(0.745, 20, a);
  }
  return out;
}
export function escapeWheel(M: Materials) {
  const p = new Part('escapeWheel', M, AXES.escape, UP, 1);
  const g = p.shaft(AXES.escape);
  p.solid(cut(clubTeeth(), ...spokeWindows(4, 0.62, ESCAPE_RADIUS * 0.655, 0.3, 0.18)), Z.escape[0], Z.escape[1], slots(M.steelPolished, M.steelGrained(3.2), M.polished, M.steelPolished), { top: 0.02, bottom: 0.02 }, g);
  pinion(p, g, 'escapePinion', 1.28, 2.0);
  p.turn([[0.1, 0.4], [0.1, 0.72], [0.22, 0.78], [0.22, 2.5], [0.1, 2.55], [0.1, 3.36]], M.steelPolished, g, 0.02);
  p.turn([[0.42, 0.9], [0.42, 1.14]], M.steelPolished, g, 0.03);
  p.update = (a) => { g.rotation.z = a.escape; };
  return p;
}

/** Bridge built as a slab on a wall, hollow above the wheels, with bearings and screws. */
export function bridge(p: Part, outline: Region, hollows: Region[], layers: { z0: number; z1: number; cuts: (Region | Ring)[] }[], screws: Vec2[]) {
  const M = p.M;
  const bores = screws.map(([x, y]) => circle(x, y, 0.55, 20));
  const sinks = screws.map(([x, y]) => circle(x, y, 1.18, 44));
  p.solid(cut(outline, ...hollows, ...bores), Z.plateTop, layers[0]!.z0, slots(M.rhodium), { top: 0 });
  layers.forEach((l, i) => {
    const top = i === layers.length - 1;
    p.solid(cut(outline, ...l.cuts, ...bores), l.z0 - 0.01, top ? l.z1 - 0.27 : l.z1, slots(M.perlage, M.rhodium, M.polished, M.rhodium), { top: 0 });
    if (top) p.solid(cut(outline, ...l.cuts, ...sinks), l.z1 - 0.28, l.z1, slots(M.stripes, M.rhodium, M.polished, M.rhodium), { top: 0.1 });
  });
  for (const s of screws) p.screw(s, layers.at(-1)!.z1 - 0.28, { h: 0.42 });
  p.cover = true;
}

export function trainBridge(M: Materials) {
  const p = new Part('trainBridge', M, [0, -9.5], UP, 3.4);
  const js: [Vec2, number][] = [[AXES.third, 0.98], [AXES.fourth, 0.98], [AXES.escape, 0.88]];
  const dish = js.map(([a, r]) => circle(a[0], a[1], r + 0.34, 48));
  const set = js.map(([a, r]) => circle(a[0], a[1], r, 44));
  bridge(p, TRAIN_BRIDGE, [union(disc(...AXES.third, 4.65), disc(...AXES.fourth, 4.55), disc(...AXES.escape, 3.55), disc(0, 0, 6.5), disc(...AXES.balance, 6.9), region(rect(2, -9.5, 9, -4)))],
    [{ z0: Z.bridge0, z1: 3.24, cuts: set }, { z0: 3.24, z1: Z.bridge, cuts: dish }], [[-8.06, -12.6], [7.1, -14.3]]);
  for (const [a, r] of js) p.jewel(a, 2.9, 3.36, r, true, 0.13);
  return p;
}
