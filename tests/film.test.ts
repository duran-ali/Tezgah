import { describe, expect, it } from 'vitest';
import { DETAILS, KEYS, LENGTH, ROUNDS, detailAt, moment, rotorAt } from '../src/render/film';
import { HALF, LINKS, PITCH, START, lying } from '../src/render/parts/bracelet';
import { triangulate } from '../src/geo/solid';
import { goal } from '../src/ui/glide';
import { arc, type Ring } from '../src/geo/poly';

describe('welcome film', () => {
  const step = 1 / 60, times = Array.from({ length: LENGTH * 60 + 1 }, (_, i) => i * step);
  it('turns the watch once, always the same way, and joins up at the end', () => {
    const y = times.map((t) => moment(t % LENGTH).yaw);
    for (let i = 1; i < y.length - 1; i++) expect(y[i]!).toBeGreaterThan(y[i - 1]!);
    const a = moment(0), b = moment(LENGTH - 1e-6);
    expect(b.yaw - a.yaw).toBeCloseTo(2 * Math.PI, 4); expect(b.camera.distanceTo(a.camera)).toBeLessThan(0.01);
    expect(rotorAt(LENGTH - 1e-6)).toBeCloseTo(rotorAt(0), 3);
  });
  it('glides without jumps', () => {
    let was = moment(0), speed = 0;
    for (const t of times.slice(1)) {
      const m = moment(t), v = m.camera.distanceTo(was.camera) / step, turn = (((m.yaw - was.yaw) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
      expect(turn).toBeLessThan(0.6 * step); // under 35 degrees a second
      if (t > step * 1.5) expect(Math.abs(v - speed)).toBeLessThan(4);
      was = m; speed = v;
    }
    for (const t of times) expect(Math.abs(rotorAt(t + step) - rotorAt(t)) / step).toBeLessThan(5);
  });
  it('shows both faces, and each detail while the camera is close to it', () => {
    const faces = times.map((t) => Math.cos(moment(t).yaw));
    expect(Math.max(...faces)).toBeGreaterThan(0.99); expect(Math.min(...faces)).toBeLessThan(-0.99);
    for (const d of DETAILS) {
      const close = KEYS.filter((k) => k.t >= d.from && k.t <= d.to); expect(close.length, d.name).toBeGreaterThan(0);
      for (const t of [d.from, d.to]) expect(moment(t).dist, d.name).toBeLessThan(80);
      expect(d.to - d.from).toBeGreaterThan(3); // long enough to read
    }
  });
});

it('explains each detail in the first two rounds only', () => {
  expect(ROUNDS).toBe(2);
  for (const d of DETAILS) { const t = (d.from + d.to) / 2; expect([0, 1, 2, 3, 40].map((n) => detailAt(t + n * LENGTH)?.name ?? null), d.name).toEqual([d.name, d.name, null, null, null]); }
});

it('carries the smallest scroll on in its own direction', () => {
  const top = 800;
  for (const y of [3, 40, 100, 700]) expect(goal(0, y, top)).toBe(top);
  for (const y of [760, 700, 100, 3]) expect(goal(top, y, top)).toBe(0);
  for (const y of [0, top, top + 100, 3000]) expect(goal(0, y, top)).toBeNull();
  expect(goal(1500, 700, top)).toBe(top); expect(goal(1500, 200, top)).toBe(0);
});

it('lays the bracelet on the surface without sinking in', () => {
  for (const [ground, tolerance] of [[() => -9, 0.6], [(x: number) => (x < 30 ? -6.9 : x < 86 ? -11.5 : -14.5), 0.9]] as [(x: number) => number, number][]) for (const dialUp of [true, false]) {
    const s = dialUp ? -1 : 1, bend = lying(ground, dialUp); let x = START.x, h = s * START.z;
    for (let i = 0; i < LINKS; i++) {
      const a = s * bend[i]!; if (i) expect(Math.abs(bend[i]! - bend[i - 1]!)).toBeLessThan(0.25);
      x += Math.cos(a) * PITCH; h += Math.sin(a) * PITCH;
      expect(h - HALF, `link ${i}`).toBeGreaterThan(ground(x) - tolerance);
    }
    expect(h - HALF - ground(x)).toBeLessThan(0.6); // the end rests on it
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
