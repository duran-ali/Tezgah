import { TAU } from '../sim/constants';
import type { P, Ring } from './poly';

/** Cycloidal watch wheel: radial flanks, ogive tips. Tooth 0 is centred on `phase`. */
export function wheelTeeth(n: number, pitchR: number, phase = 0, { width = 0.46, add = 1.25, ded = 1.45, sharp = 1.7 } = {}): Ring {
  const m = (2 * pitchR) / n, tau = TAU / n, h = (width * tau) / 2;
  const ra = pitchR + add * m, rr = pitchR - ded * m;
  const out: Ring = [];
  const put = (r: number, a: number) => out.push([r * Math.cos(a), r * Math.sin(a)] as P);
  const K = 5;
  for (let i = 0; i < n; i++) {
    const c = phase + i * tau;
    put(rr, c - h * 1.15); put(rr + 0.35 * m, c - h);
    for (let k = 0; k < K; k++) { const t = k / K; put(pitchR + (ra - pitchR) * t, c - h * Math.pow(1 - Math.pow(t, sharp), 0.75)); }
    put(ra, c);
    for (let k = K - 1; k >= 0; k--) { const t = k / K; put(pitchR + (ra - pitchR) * t, c + h * Math.pow(1 - Math.pow(t, sharp), 0.75)); }
    put(rr + 0.35 * m, c + h); put(rr, c + h * 1.15);
  }
  return out;
}

export const pinionTeeth = (n: number, pitchR: number, phase = 0) =>
  wheelTeeth(n, pitchR, phase, { width: 0.36, add: 0.75, ded: 1.55, sharp: 2.2 });

/** Windows between straight wheel arms, with filleted corners. */
export function spokeWindows(count: number, hubR: number, rimR: number, armW: number, fillet: number, phase = 0): Ring[] {
  const sector = TAU / count;
  return Array.from({ length: count }, (_, i) => {
    const a0 = phase + i * sector, a1 = a0 + sector;
    const h = armW / 2;
    const oi = Math.asin(h / hubR), oo = Math.asin(h / rimR);
    const pol = (r: number, a: number): P => [r * Math.cos(a), r * Math.sin(a)];
    const arcPts = (r: number, s: number, e: number, n: number) => Array.from({ length: n + 1 }, (_, k) => pol(r, s + ((e - s) * k) / n));
    const fo = fillet / rimR, fi = Math.min(fillet / hubR, (sector - 2 * oi) * 0.45);
    const bez = (a: P, c: P, b: P) => [1, 2, 3, 4].map((k) => { const t = k / 5; return [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * c[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * c[1] + t * t * b[1]] as P; });
    const along = (a: number, off: number, d: number): P => [d * Math.cos(a) - off * Math.sin(a), d * Math.sin(a) + off * Math.cos(a)];
    const di = Math.sqrt(hubR ** 2 - h * h), dO = Math.sqrt(rimR ** 2 - h * h);
    const outer = arcPts(rimR, a0 + oo + fo, a1 - oo - fo, Math.max(8, Math.ceil(rimR * sector * 3)));
    const inner = arcPts(hubR, a1 - oi - fi, a0 + oi + fi, 8);
    const A = along(a0, h, di + fillet), B = along(a0, h, dO - fillet), C = along(a1, -h, dO - fillet), D = along(a1, -h, di + fillet);
    return [A, B, ...bez(B, pol(rimR, a0 + oo), outer[0]!), ...outer, ...bez(outer.at(-1)!, pol(rimR, a1 - oo), C), C, D,
      ...bez(D, pol(hubR, a1 - oi), inner[0]!), ...inner, ...bez(inner.at(-1)!, pol(hubR, a0 + oi), A)];
  });
}
