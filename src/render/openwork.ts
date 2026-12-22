import type { Calibre } from '../sim/calibre';
import { DEG, type Vec2 } from '../sim/constants';
import { arc, circle, clip, cut, disc, stroke, union, type P, type Region, type Ring } from '../geo/poly';
import type { Layout } from './layout';
import type { Ctx } from './parts/common';

/** Openworked 2824-2 for the welcome film: bridges reduced to a rim, bearing bosses and curved arms. */

/** Smooth arm through points, waisted in the middle. */
function arm(pts: Vec2[], w: number): Ring {
  const out: P[] = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)]!, b = pts[i]!, c = pts[i + 1]!, d = pts[Math.min(pts.length - 1, i + 2)]!;
    for (let k = 0; k < 10; k++) {
      const t = k / 10, t2 = t * t, t3 = t2 * t;
      const f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3);
      out.push([f(0), f(1)]);
    }
  }
  out.push([...pts.at(-1)!]);
  return stroke(out, w);
}
const web = (bosses: [Vec2, number][], arms: [Vec2[], number][], ...more: Region[]) => union(disc(...bosses[0]![0], bosses[0]![1], 60), ...bosses.slice(1).map(([a, r]) => disc(...a, r, 60)), ...arms.map(([p, w]) => arm(p, w)), ...more);
const rim = (inner: number) => cut(circle(0, 0, 18, 220), circle(0, 0, inner, 220));

export function openwork(c: Calibre, L: Layout): Layout {
  if (c.id !== '2824-2') return L;
  const at = (k: Parameters<Calibre['axis']>[0]) => c.axis(k) as Vec2;
  const [b1, b2, b3] = L.barrelBridge.screws as [Vec2, Vec2, Vec2], [t1, t2] = L.trainBridge.screws as [Vec2, Vec2];
  const B = at('barrel'), W = at('crownWheel');
  return {
    ...L,
    barrelBridge: { screws: L.barrelBridge.screws, outline: clip(L.barrelBridge.outline, web(
      [[B, 2.3], [W, 2.1], [at('click'), 1.7], [b1, 1.9], [b2, 1.9], [b3, 1.9]],
      [[[b3, [-12.4, 0.6], B], 1.2], [[B, [-8.2, 9.2], b1], 1.2], [[B, [-4.2, 5.4], W], 1.2], [[W, [3.6, 9.4], b2], 1.3]], rim(16.1))) },
    trainBridge: { screws: L.trainBridge.screws, outline: clip(L.trainBridge.outline, web(
      [[at('great'), 1.7], [at('third'), 1.55], [at('fourth'), 1.55], [at('escape'), 1.5], [t1, 1.9], [t2, 1.9]],
      [[[t1, [-8.0, -9.4], at('great')], 1.1], [[t1, [-2.8, -7.8], at('third')], 1.1], [[at('great'), [-6.2, -4.0], at('third')], 1.0], [[at('third'), [-1.2, -2.6], at('fourth')], 1.0], [[t2, [6.4, -6.2], at('escape')], 1.1], [[at('escape'), [2.3, -1.7], at('fourth')], 1.0]], rim(16.1))) },
  };
}

export function autoBridge(x: Ctx): Region {
  const A = x.at('reduction'), B = x.at('reverser'), C = x.at('aux'), s1: Vec2 = [-4.4, -9.0], s2: Vec2 = [2.0, -7.6];
  return web([[A, 1.15], [B, 1.15], [C, 1.15], [s1, 1.0], [s2, 1.0]], [[[A, s1], 0.9], [[s1, [-2.8, -7.2], B], 0.8], [[B, [0.6, -6.4], s2], 0.8], [[s2, [3.6, -6.4], C], 0.8]]);
}
export function autoFrame(x: Ctx): Region {
  const D = x.at('autoDriver'), A = x.at('reduction'), B = x.at('reverser'), C = x.at('aux'), s1: Vec2 = [4.5, 6.6], s2: Vec2 = [1.1, -10.4];
  return web([[[0, 0], 4.75], [D, 1.25], [A, 1.25], [B, 1.25], [C, 1.25], [s1, 1.55], [s2, 1.55]],
    [[[[-3.4, 2.6], [-6.6, 1.6], D], 0.95], [[D, [-7.0, -4.2], A], 0.95], [[A, [-3.4, -8.8], s2], 0.95], [[B, [-0.6, -8.4], s2], 0.95], [[s2, [4.2, -8.4], C], 0.95], [[C, [4.0, -3.2], [2.8, -2.8]], 1.0], [[B, [-0.8, -5.4], [-0.6, -4.2]], 1.0], [[s1, [3.6, 4.8], [2.6, 3.4]], 1.5]]);
}

/** Leaves the weight on six tapering spokes. */
export function rotorWindows(): Ring[] {
  const n = 5, from = 90 * DEG, each = (180 * DEG) / n;
  return Array.from({ length: n }, (_, i) => {
    const a0 = from + i * each, a1 = a0 + each, inner = (2.1 * DEG * 12.9) / 4.1, outer = 2.1 * DEG;
    return [...arc(0, 0, 12.9, a0 + outer, a1 - outer, 40), ...arc(0, 0, 4.1, a1 - inner, a0 + inner, 14)];
  });
}
