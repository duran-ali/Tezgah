import { TAU, type Vec2 } from '../../sim/constants';
import { mod } from '../../sim/calibre';
import { SPRING_POINTS } from '../../sim/mainspring';
import { circle, clip, cut, disc, rect, region, round, stroke, union, type P } from '../../geo/poly';
import { spokeWindows, wheelTeeth } from '../../geo/gear';
import { lathe } from '../../geo/solid';
import { slots } from '../materials';
import { SpiralRibbon } from '../spiral';
import { Part, UP, type Ctx } from './common';
import { bridge, giltWheel, trainHollows } from './train';
import { smoothStrip, stemBore, stemSlot } from './body';

export function barrel(x: Ctx) {
  const { M, Z } = x, B = x.at('barrel'), r = x.c.spec.spring.drumR + 0.2, d = Z.drum;
  const p = new Part('barrel', x, B, UP, 2);
  const g = p.shaft(B);
  const [t0, t1] = Z.barrelTeeth;
  p.solid(cut(wheelTeeth(x.teeth('barrel'), x.pitch('barrel'), x.phase('barrel')), circle(0, 0, r, 160)), t0, t1, giltWheel(M, 8.5), { top: 0.035, bottom: 0.035 }, g);
  p.mesh(lathe([[0.7, d], [r + 0.05, d], [r + 0.2, d + 0.14], [r + 0.2, t0], [r, t0], [r, d + 0.12], [0.7, d + 0.12], [0.7, d]], 160), slots(M.giltGrained(r + 0.2), M.giltGrained(r + 0.2), M.giltPolished, M.gilt), g);
  p.mesh(lathe([[r, t0], [r, d + 0.12]], 160), M.gilt, g);
  p.update = (a) => { g.rotation.z = a.barrel; };
  return p;
}

export function mainspring(x: Ctx) {
  const B = x.at('barrel'), p = new Part('mainspring', x, B, UP, 2);
  const g = p.shaft(B);
  const ribbon = new SpiralRibbon(SPRING_POINTS, 0.13, ...x.Z.spring);
  const shape = new Float32Array(SPRING_POINTS * 2);
  let shown = NaN;
  const set = (w: number) => { if (Math.abs(w - shown) < 2e-3) return; shown = w; x.c.spring.shape(w, shape); ribbon.set(shape); };
  set(0);
  p.mesh(ribbon.geometry, x.M.spring, g).frustumCulled = false;
  p.update = (a, m) => { set(m.wind); g.rotation.z = a.barrel + a.slip; };
  return p;
}

export function arbor(x: Ctx) {
  const { M, Z } = x, B = x.at('barrel'), r = x.c.spec.spring.drumR + 0.22;
  const p = new Part('arbor', x, B, UP, 2.4);
  const lid = p.shaft(B), core = p.shaft(B);
  p.solid(cut(circle(0, 0, r, 160), circle(0, 0, 1.12, 40), ...(x.open ? spokeWindows(5, 2.3, r - 0.55, 0.7, 0.4) : [])), ...Z.lid, slots(M.giltGrained(r), M.gilt, M.giltPolished, M.gilt), { top: 0.05 }, lid);
  p.turn([[0.62, 0.5], [0.62, Z.drum + 0.04], [1.42, Z.drum + 0.12], [1.42, Z.spring[1]], [1.05, Z.spring[1] + 0.04], [1.05, Z.square[0]]], M.steelPolished, core, 0.04);
  p.solid(region(round(rect(-0.68, -0.68, 0.68, 0.68), 0.08)), ...Z.square, slots(M.steelPolished), { top: 0.04 }, core);
  // Hook that holds the inner end of the spring.
  p.solid(region(round([[1.3, -0.25], [1.62, -0.12], [1.6, 0.2], [1.3, 0.25]], 0.05)), Z.spring[0] + 0.28, Z.spring[1] - 0.28, slots(M.steelPolished), {}, core);
  p.object.userData.lid = lid;
  p.update = (a) => { lid.rotation.z = a.barrel; core.rotation.z = a.arbor; };
  return p;
}

/** Path of the stop lever: from the groove of the sliding pinion over its pivot to the rim of the seconds wheel. */
const STOP = { pivot: [5.4, 6.6] as Vec2, toe: [[1.35, 11.7], [2.9, 10.2], [5.4, 6.6], [4.2, 5.6], [2.15, 4.95]] as P[] };

export function barrelBridge(x: Ctx) {
  const { M, L, Z } = x, B = x.at('barrel'), dy = L.keyless.dy;
  const p = new Part('barrelBridge', x, [B[0] * 0.4, 7], UP, 3.4);
  const pinionWindow = rect(-1.95, 14.5 + dy, 1.95, 15.95 + dy), arborHole = circle(B[0], B[1], 1.1, 40);
  const { outline, screws } = L.barrelBridge, slotCut = clip(stemSlot(x), rect(-3, 13 + dy, 3, 17 + dy));
  const room = disc(...B, x.pitch('barrel') + 0.75);
  const post = (at: Vec2, r: number, z0: number, z1: number) => p.turn([[r, z0], [r, z1]], M.steelPolished, p.shaft(at));
  if (x.c.spec.automatic) {
    // Flat bridge: the winding wheels lie on top of it, under the self-winding device.
    const wheels = [disc(...x.at('third'), x.pitch('thirdWheel') + 0.45), disc(0, 0, x.pitch('fourthWheel') + 0.45), disc(...x.at('great'), 1.7)];
    bridge(p, outline, [room, trainHollows(x), region(stemBore(x)), stemSlot(x), region(stroke(STOP.toe, 2.3)), disc(...STOP.pivot, 1.3)], [{ z0: 2.5, z1: Z.square[0] + 0.19, cuts: [pinionWindow, arborHole, ...wheels] }], screws);
    post(x.at('crownWheel'), 0.75, 3.0, 3.46); post(x.at('click'), 0.6, 3.0, 3.16);
    return p;
  }
  const RATCHET = disc(...B, x.pitch('ratchet') + 0.44), CROWN = disc(...x.at('crownWheel'), x.pitch('crownWheel') + 0.51), CLICK = disc(...x.at('click'), 2.6);
  // A cut-out shows the centre wheel meeting the barrel.
  const moon = clip(disc(B[0], B[1], x.pitch('ratchet')), disc(0, 0, 5.0));
  const dish = circle(0, 0, 1.38, 48), set = circle(0, 0, 1.05, 44);
  bridge(p, outline, [room, trainHollows(x), region(stemBore(x)), stemSlot(x)], [
    { z0: Z.bridge0, z1: 2.86, cuts: [pinionWindow, arborHole, set, moon, slotCut] },
    { z0: 2.86, z1: 3.05, cuts: [CROWN, arborHole, set, moon] },
    { z0: 3.05, z1: Z.bridge, cuts: [RATCHET, CROWN, CLICK, dish] },
  ], screws);
  p.jewel([0, 0], 2.8, 3.36, 1.05, true, 0.2);
  post(x.at('crownWheel'), hasCore(x) ? 1.9 : 0.75, 2.86, hasCore(x) ? 3.32 : 3.3); post(x.at('click'), 0.6, 3.05, 3.2);
  return p;
}

const hasCore = (x: Ctx) => !!x.c.part.crownCore;
const bigScrew = (p: Part, at: Vec2, seat: number, r = 1.62) => p.screw(at, seat, { r, h: 0.24, slot: 0.17, shank: 0.5 });

export function crownWheel(x: Ctx) {
  const { M, Z } = x, W = x.at('crownWheel'), [z0, z1] = Z.crownWheel, core = hasCore(x), auto = !!x.c.spec.automatic;
  const p = new Part('crownWheel', x, W, UP, 3.2);
  const g = p.shaft(W);
  const teeth = auto
    ? wheelTeeth(x.teeth('crownWheel'), x.pitch('crownFine'), x.phase('crownFine'), { width: 0.24, add: 0.6, ded: 0.72 })
    : wheelTeeth(x.teeth('crownWheel'), x.pitch('crownWheel'), x.phase('crownWheel'), { width: 0.44 });
  const bore = core ? 1.95 : 1.0;
  p.solid(cut(teeth, circle(0, 0, bore, 48), ...(x.open && !core ? spokeWindows(5, 2.05, x.pitch('crownFine') - 1.05, 0.5, 0.25) : [])), z0, z1, slots(M.steelGrained(4.2), M.steelGrained(4.2), M.polished, M.steelPolished), { top: 0.05, bottom: 0.04 }, g);
  if (!core) {
    p.solid(cut(circle(0, 0, 1.0, 40), circle(0, 0, 0.76, 36)), z0 - 0.03, z1 - 0.02, slots(M.steelPolished), { top: 0.03 }, p.shaft(W));
    bigScrew(p, W, z1, auto ? 1.95 : 1.68);
  }
  p.update = (a) => { g.rotation.z = a.crownWheel; };
  return p;
}
/** Fixed disc the ring-shaped crown wheel of the 7001 turns around, held by two low screws. */
export function crownCore(x: Ctx) {
  const { M, Z } = x, W = x.at('crownWheel'), z = Z.crownWheel[1];
  const p = new Part('crownCore', x, W, UP, 3.5);
  const g = p.shaft(W), sc: Vec2[] = [[-1.15, 0.5], [1.15, -0.5]];
  p.solid(cut(circle(0, 0, 2.75, 72), ...sc.map(([a, b]) => circle(a, b, 0.3, 20))), z + 0.01, z + 0.15, slots(M.steelGrained(2.6), M.steel, M.polished, M.steelPolished), { top: 0.05 }, g);
  for (const [a, b] of sc) p.screw([W[0] + a, W[1] + b], z + 0.15, { r: 0.68, h: 0.2, slot: 0.1, shank: 0.4 });
  return p;
}

/** The click holds the ratchet wheel, or on the 2824-2 the crown wheel, which turns the other way. */
function hold(x: Ctx) {
  const on = x.c.spec.automatic ? ('crownWheel' as const) : ('ratchet' as const), dir = on === 'ratchet' ? 1 : -1;
  const T = x.at(on === 'ratchet' ? 'barrel' : 'crownWheel'), C = x.at('click');
  return { on, dir, C, line: Math.atan2(T[1] - C[1], T[0] - C[0]), reach: Math.hypot(T[0] - C[0], T[1] - C[1]) - x.pitch(on === 'ratchet' ? 'ratchet' : 'crownFine') };
}

export function clickSpring(x: Ctx) {
  const { C, line, dir } = hold(x), k = x.c.id === '6497-1' || x.c.id === '6498-1' ? 1 : 0.92;
  const p = new Part('clickSpring', x, C, UP, 3.1);
  const g = p.shaft(C);
  const pts: P[] = Array.from({ length: 22 }, (_, i) => { const a = line + dir * (1.1 + (i / 21) * 4.3); const r = k * (1.95 + 0.25 * (i / 21)); return [r * Math.cos(a), r * Math.sin(a)]; });
  const end = line + dir * 5.45;
  p.solid(region(smoothStrip([...pts, [1.55 * k * Math.cos(end), 1.55 * k * Math.sin(end)]], 0.17, 3)), 3.08, 3.26, slots(x.M.steelPolished), { top: 0.04 }, g);
  return p;
}

export function click(x: Ctx) {
  const { M } = x, { on, dir, C, line, reach } = hold(x), n = x.teeth(on);
  const p = new Part('click', x, C, UP, 3.2);
  const g = p.shaft(C);
  const spin = p.shaft([0, 0], g); g.rotation.z = line;
  // Local +x points at the wheel's axis; the beak reaches between two teeth.
  const body = round([[reach + 0.1, 0.42], [reach - 0.42, 0.95], [0.5, 1.45], [-1.1, 1.2], [-1.55, 0.1], [-0.9, -1.15], [0.3, -1.4], [1.0, -0.6], [reach - 0.5, 0.12]], [0.07, 0.3, 0.6, 0.8, 0.8, 0.8, 0.5, 0.5, 0.2]);
  p.solid(cut(dir > 0 ? body : body.map(([a, b]) => [a, -b] as P).reverse(), circle(0, 0, 0.62, 32)), 3.14, 3.42, slots(M.steelGrained(1.6), M.steel, M.polished, M.steelPolished), { top: 0.05 }, spin);
  p.screw(C, 3.42, { r: 1.02, h: 0.24, shank: 0.4, slot: 0.13 });
  p.update = (a) => {
    // Rides up each tooth while winding, then drops behind it.
    const t = mod((-dir * (on === 'ratchet' ? a.arbor : a.crownWheel) * n) / TAU, 1);
    const lift = t < 0.8 ? Math.sin((t / 0.8) * Math.PI * 0.5) : 1 - (t - 0.8) / 0.2;
    spin.rotation.z = t < 1e-6 ? 0 : dir * 0.2 * lift;
  };
  return p;
}

export function ratchet(x: Ctx) {
  const { M, Z } = x, B = x.at('barrel');
  const p = new Part('ratchet', x, B, UP, 3.3);
  const g = p.shaft(B);
  p.solid(cut(wheelTeeth(x.teeth('ratchet'), x.pitch('ratchet'), x.phase('ratchet'), { width: 0.44 }), rect(-0.7, -0.7, 0.7, 0.7), ...(x.open ? spokeWindows(5, 1.95, x.pitch('ratchet') - 0.95, 0.6, 0.35, 0.3) : [])), ...Z.ratchet, slots(M.steelGrained(6.7), M.steelGrained(6.7), M.polished, M.steelPolished), { top: 0.05, bottom: 0.03 }, g);
  const s = bigScrew(p, B, Z.ratchet[1], 1.62);
  p.update = (a) => { g.rotation.z = a.arbor; s.rotation.z = a.arbor; };
  return p;
}

/** Hacking lever of the 2824-2. */
export function stopLever(x: Ctx) {
  const { M } = x, [px, py] = STOP.pivot;
  const p = new Part('stopLever', x, STOP.pivot, UP, 2.3);
  const g = p.shaft(STOP.pivot);
  const local = STOP.toe.map(([a, b]) => [a - px, b - py] as P);
  p.solid(cut(union(smoothStrip(local, (t) => 0.75 - 0.4 * Math.abs(2 * t - 1)), circle(0, 0, 0.8, 36)), circle(0, 0, 0.36, 24)), 2.2, 2.36, slots(M.steelPolished), { top: 0.03, bottom: 0.03 }, g);
  // Bent-up finger that brakes the rim of the seconds wheel.
  const [tx, ty] = local.at(-1)!;
  p.solid(region(round(rect(tx - 0.3, ty - 0.1, tx + 0.35, ty + 0.12), 0.05)), 2.3, 3.0, slots(M.steelPolished), { top: 0.03 }, g);
  p.turn([[0.34, 1.5], [0.34, 2.46]], M.steelPolished, p.shaft(STOP.pivot));
  p.update = (_a, _m, pull) => { g.rotation.z = 0.115 * Math.max(0, 2 * pull - 1); };
  return p;
}
