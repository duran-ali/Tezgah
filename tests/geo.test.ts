import { describe, expect, it } from 'vitest';
import { circle, cut, disc, rect, region, round, union } from '../src/geo/poly';
import { extrude, faceted, lathe, pack, signedVolume, turned } from '../src/geo/solid';
import { pinionTeeth, spokeWindows, wheelTeeth } from '../src/geo/gear';

const finite = (g: { getAttribute(n: string): { array: ArrayLike<number> } }) =>
  ['position', 'normal', 'uv'].every((n) => Array.from(g.getAttribute(n).array).every(Number.isFinite));

describe('solids', () => {
  it('extrudes with outward faces, holes and chamfers', () => {
    const g = extrude(cut(rect(0, 0, 10, 10), circle(5, 5, 2)), 0, 2, { top: 0 });
    expect(finite(g)).toBe(true); expect(signedVolume(g)).toBeCloseTo((100 - Math.PI * 4) * 2, 0);
    const c = signedVolume(extrude(region(rect(0, 0, 10, 10)), 0, 2, { top: 0.5, bottom: 0.5 }));
    expect(c).toBeLessThan(200); expect(c).toBeGreaterThan(185);
  });
  it('turns closed solids', () => {
    expect(signedVolume(turned([[1, 0], [2, 1], [2, 3]], 0))).toBeCloseTo(Math.PI * (1 + 8), 0);
    expect(signedVolume(lathe([[1, 0], [2, 0], [2, 1], [1, 1], [1, 0]]))).toBeCloseTo(Math.PI * 3, 0);
  });
  it('makes faceted bars facing outwards', () => {
    expect(signedVolume(faceted([[0, 1], [4, 1]], 0, 1, 2))).toBeCloseTo(4 * 2 * 1.5, 5);
  });
  it('makes gears with clean booleans', () => {
    const w = cut(wheelTeeth(80, 5.88), ...spokeWindows(5, 1.2, 4.9, 0.6, 0.3));
    expect(w).toHaveLength(1); expect(w[0]).toHaveLength(6);
    const g = extrude(w, 0, 0.15, { top: 0.02, bottom: 0.02 });
    expect(finite(g)).toBe(true); expect(signedVolume(g)).toBeGreaterThan(1);
    expect(signedVolume(extrude(region(pinionTeeth(7, 0.4)), 0, 1))).toBeGreaterThan(0.2);
  });
  it('rounds corners and unions', () => {
    const r = round(rect(0, 0, 4, 4), 1); expect(signedVolume(extrude(region(r), 0, 1, { top: 0 }))).toBeCloseTo(16 - (4 - Math.PI), 1);
    expect(union(disc(0, 0, 1), disc(1, 0, 1))).toHaveLength(1);
  });
  it('shares corners and joins slots of one material without losing a triangle', () => {
    const g = extrude(cut(rect(0, 0, 10, 10), circle(5, 5, 2)), 0, 2, { top: 0.1, bottom: 0.1 }), was = signedVolume(g), n = g.index!.count;
    expect(g.getAttribute('position').count).toBeLessThan(n * 0.7);
    expect(pack(g, ['a', 'b', 'b', 'a'])).toEqual(['a', 'b']); expect(g.groups).toHaveLength(2);
    expect(g.groups[0]!.count + g.groups[1]!.count).toBe(n); expect(signedVolume(g)).toBeCloseTo(was, 9);
    const l = lathe([[1, 0], [2, 0], [2, 1], [1, 1], [1, 0]]), v = signedVolume(l);
    expect(pack(l, ['a', 'a', 'a', 'a'])).toBe('a'); expect(l.groups).toHaveLength(0); expect(signedVolume(l)).toBeCloseTo(v, 9);
  });
});
