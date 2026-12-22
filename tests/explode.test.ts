import { BoxGeometry, Group, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LONGEST, SCREW_LIFT, progress, reachOf, spread, stack, type Face } from '../src/render/explode';
import type { PartModel } from '../src/render/parts/common';
import type { Calibre, PartId, Side } from '../src/sim/calibre';
import { like } from '../src/sim/calibres/texts';

/** A slab: middle x, y, half width, from z0 to z1. */
type Slab = [x: number, y: number, r: number, z0: number, z1: number];
/** In mounting order. The two small wheels stand side by side on the plate, the bridge covers both. */
const PARTS: [PartId, Side, Slab][] = [
  ['plate', 'dial', [0, 0, 18, -0.5, 1]], ['stem', 'dial', [0, 18, 6, 0, 1]], ['minuteWheel', 'dial', [4, 0, 2, -0.9, -0.6]],
  ['thirdWheel', 'back', [-6, 0, 3, 1.1, 1.4]], ['fourthWheel', 'back', [6, 0, 3, 1.1, 1.4]], ['trainBridge', 'back', [0, 0, 14, 1.6, 2.4]],
  ['dial', 'dial', [0, 0, 18, -2, -1.6]], ['hourHand', 'dial', [0, 0, 5, -2.6, -2.4]], ['minuteHand', 'dial', [0, 0, 9, -3, -2.8]],
  ['crystal', 'dial', [0, 0, 19, -4, -3.4]], ['caseBack', 'back', [0, 0, 19, 4, 5]],
];
function model(id: PartId, [x, y, r, z0, z1]: Slab): PartModel {
  const object = new Group(), g = new BoxGeometry(2 * r, 2 * r, z1 - z0).translate(x, y, (z0 + z1) / 2);
  object.add(new Mesh(g));
  const part: PartModel = { id, object, anchor: new Vector3(x, y, z0), from: new Vector3(0, 0, 1), screws: [] };
  if (id === 'trainBridge') { const s = new Group(); s.add(new Mesh(new BoxGeometry(1, 1, 0.4).translate(0, 0, 2.6))); object.add(s); part.screws.push({ object: s, axis: 1, seat: 2.4 }); }
  return part;
}
const cal = { parts: PARTS.map(([id, side]) => ({ id, side })) } as unknown as Calibre;
const parts = new Map(PARTS.map(([id, , b]) => [id, model(id, b)])), all = new Set(PARTS.map(([id]) => id)), slab = new Map(PARTS.map(([id, , b]) => [id, b]));

describe.each<Face>(['dial', 'back'])('exploded view, opened towards the %s', (face) => {
  const s = face === 'dial' ? -1 : 1, places = spread(cal, parts, all, face), far = reachOf(places), order = stack(cal, face), cover = face === 'dial' ? 'caseBack' : 'crystal';
  /** Lowest and highest point of a part along the way out when the watch is open by k. */
  const range = (id: PartId, k: number) => { const [, , , z0, z1] = slab.get(id)!, d = places.get(id)!.z * progress(k, Math.abs(places.get(id)!.z) / far), e = [s * (z0 + d), s * (z1 + d)]; return [Math.min(...e), Math.max(...e)] as const; };
  const over = (a: PartId, b: PartId) => { const [x, y, r] = slab.get(a)!, [u, v, q] = slab.get(b)!; return Math.abs(x - u) < r + q && Math.abs(y - v) < r + q; };

  it('leaves clear air between parts that lay on each other', () => {
    for (const [i, a] of order.entries()) for (const b of order.slice(i + 1)) if (over(a, b)) expect(range(b, 1)[0] - range(a, 1)[1], `${a} under ${b}`).toBeGreaterThan(2);
  });
  it('never lets one part pass through another on the way', () => {
    for (let k = 0; k <= 1.0001; k += 0.02) for (const [i, a] of order.entries()) for (const b of order.slice(i + 1)) if (over(a, b)) expect(range(b, k)[0], `${a} under ${b} at ${k.toFixed(2)}`).toBeGreaterThan(range(a, k)[1] - 1e-9);
  });
  it('keeps wheels that stand side by side on one level', () => { expect(places.get('thirdWheel')!.z).toBeCloseTo(places.get('fourthWheel')!.z, 9); });
  it('leaves the far cover with the case and lifts everything else out of it', () => {
    expect(places.get(cover)).toEqual({ z: 0, y: 0 });
    for (const id of order) if (id !== cover) expect(range(id, 1)[0], id).toBeGreaterThan(6.5);
  });
  it('pulls the stem out sideways', () => { expect(places.get('stem')!.z).toBe(0); expect(places.get('stem')!.y).toBeGreaterThan(10); });
  it('takes only the fitted parts', () => { expect([...spread(cal, parts, new Set<PartId>(['plate', 'thirdWheel']), face).keys()].sort()).toEqual(['plate', 'thirdWheel']); });
});

it('makes room for the lifted screws', () => {
  const z = spread(cal, parts, all, 'back'); // the case back lies above the bridge and its screw
  expect(z.get('caseBack')!.z + 4 - (z.get('trainBridge')!.z + 2.8 + SCREW_LIFT)).toBeGreaterThan(2);
});
it('goes all the way and only forwards', () => {
  for (const share of [0, 0.3, 1]) { expect(progress(0, share)).toBe(0); expect(progress(1, share)).toBe(1); for (let k = 0; k < 1; k += 0.05) expect(progress(k + 0.05, share)).toBeGreaterThanOrEqual(progress(k, share)); }
});
it('drops a borrowed short text when the long one is replaced', () => {
  expect(like('plate').brief).toBeTruthy(); expect(like('plate', { why: 'Başka.' }).brief).toBeUndefined(); expect(like('plate', { why: 'Başka.', brief: 'Kısa.' }).brief).toBe('Kısa.');
});
it('closes up a tall movement, but never lets its parts touch', () => {
  // Forty wide plates would need far more room than one screen has.
  const ids = Array.from({ length: 40 }, (_, i) => `p${i}` as PartId), high = { parts: ids.map((id) => ({ id, side: 'back' })) } as unknown as Calibre;
  const slabs = new Map(ids.map((id, i) => [id, model(id, [0, 0, 9, i, i + 0.5])])), z = spread(high, slabs, new Set(ids), 'back');
  expect(reachOf(z)).toBeLessThan(40 * (2.6 + 0.16 * 18)); expect(reachOf(z)).toBeGreaterThan(LONGEST / 2);
  for (let i = 1; i < 40; i++) expect(i + z.get(ids[i]!)!.z - (i - 0.5 + z.get(ids[i - 1]!)!.z)).toBeGreaterThan(1.4);
});
