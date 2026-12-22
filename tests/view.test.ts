import { expect, it } from 'vitest';
import { CLASP, HALF, LINKS, PITCH, START, lying } from '../src/render/parts/bracelet';
import { triangulate } from '../src/geo/solid';
import { goal } from '../src/ui/glide';
import { arc, type Ring } from '../src/geo/poly';

it('carries the smallest scroll on in its own direction', () => {
  const top = 800;
  for (const y of [3, 40, 100, 700]) expect(goal(0, y, top)).toBe(top);
  for (const y of [760, 700, 100, 3]) expect(goal(top, y, top)).toBe(0);
  for (const y of [0, top, top + 100, 3000]) expect(goal(0, y, top)).toBeNull();
  expect(goal(1500, 700, top)).toBe(top); expect(goal(1500, 200, top)).toBe(0);
});

it('lays the bracelet on the surface without sinking in', () => {
  for (const [ground, tolerance] of [[() => -9, 0.6], [(x: number) => (x < 30 ? -6.9 : x < 86 ? -11.5 : -14.5), 0.9]] as [(x: number) => number, number][]) for (const dialUp of [true, false]) {
    const s = dialUp ? -1 : 1, bends = lying(ground, dialUp);
    for (const [k, n] of LINKS.entries()) {
      const bend = bends[k]!; let x = START.x, h = s * START.z;
      for (let i = 0; i < n; i++) {
        const a = s * bend[i]!; if (i) expect(Math.abs(bend[i]! - bend[i - 1]!)).toBeLessThan(0.25);
        x += Math.cos(a) * PITCH; h += Math.sin(a) * PITCH;
        expect(h - HALF, `link ${i}`).toBeGreaterThan(ground(x) - tolerance);
      }
      if (k) { expect(h - HALF - ground(x)).toBeLessThan(tolerance); continue; } // the end rests on it
      // The clasp is stiff: nowhere in the surface, and touching it somewhere.
      const a = s * bend[n]!, air = Array.from({ length: CLASP.long - 1 }, (_, i) => {
        const t = i + 2, b = CLASP.bulge * (1 - (2 * t / CLASP.long - 1) ** 2), deep = dialUp ? CLASP.inner - b : CLASP.outer + b;
        return h + Math.sin(a) * t - deep - ground(x + Math.cos(a) * t);
      });
      expect(Math.min(...air)).toBeGreaterThan(-0.3); expect(Math.min(...air)).toBeLessThan(0.3);
    }
  }
});

it('keeps every hole open when a shape is cut into triangles', () => {
  // Four mirrored windows made ear clipping close one of them.
  const D = Math.PI / 180, rings: Ring[] = [[...arc(0, 0, 13.6, 84 * D, 276 * D, 90), ...arc(0, 0, 0.5, 276 * D, 84 * D, 70)]];
  for (let i = 0; i < 4; i++) { const a = (90 + 45 * i) * D, b = a + 45 * D; rings.push([...arc(0, 0, 12.9, a + 0.037, b - 0.037, 40), ...arc(0, 0, 4.1, b - 0.115, a + 0.115, 14)].reverse()); }
  const area = (r: Ring) => r.reduce((t, c, i) => { const e = r[(i + 1) % r.length]!; return t + (c[0] * e[1] - e[0] * c[1]) / 2; }, 0), flat = rings.flat();
  const want = rings.reduce((t, r) => t + area(r), 0), got = triangulate(rings).reduce((t, k) => t + Math.abs(area(k.map((i) => flat[i]!))), 0);
  expect(got).toBeCloseTo(want, 1);
});
