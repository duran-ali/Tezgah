import { TAU } from './constants';

/**
 * Mainspring as a spiral of constant length that moves from the drum wall to the arbor.
 * The number of coils is integrated from the shape, so winding by N turns really adds N coils.
 */
const BLEND = 0.14;
const F_MIN = BLEND / 2;
const F_MAX = 1 - BLEND / 2;
const STEPS = 1500;
export const SPRING_POINTS = STEPS + 1;

export function mainspring({ arborR, drumR }: { arborR: number; drumR: number }, maxTurns: number) {
  const trace = (f: number, pitch: number, out?: Float32Array) => {
    const area = (Math.PI * (drumR ** 2 - arborR ** 2)) / 2;
    const L = area / pitch;
    let angle = 0;
    let prev = 0;
    for (let i = 0; i <= STEPS; i++) {
      const q = i / STEPS;
      const s = q * L;
      const onArbor = Math.sqrt(arborR ** 2 + (s * pitch) / Math.PI);
      const onWall = Math.sqrt(drumR ** 2 - ((L - s) * pitch) / Math.PI);
      const t = Math.min(1, Math.max(0, (q - f) / BLEND + 0.5));
      const r = onArbor + (onWall - onArbor) * t * t * (3 - 2 * t);
      if (i) angle += (L / STEPS) / ((r + prev) / 2);
      prev = r;
      if (out) { out[i * 2] = r; out[i * 2 + 1] = angle; }
    }
    return angle / TAU;
  };

  // Pick the coil pitch that gives exactly the calibre's number of winding turns.
  let lo = 0.1, hi = 0.8;
  for (let i = 0; i < 50; i++) {
    const m = (lo + hi) / 2;
    if (trace(F_MAX, m) - trace(F_MIN, m) > maxTurns) lo = m; else hi = m;
  }
  const pitch = (lo + hi) / 2;
  const relaxed = trace(F_MIN, pitch);

  /** Writes [radius, angle] pairs, angle measured from the outer end (0 there). Returns coil count. */
  const shape = (windTurns: number, out: Float32Array) => {
    const target = relaxed + Math.min(maxTurns, Math.max(0, windTurns));
    let a = F_MIN, b = F_MAX;
    for (let i = 0; i < 20; i++) {
      const m = (a + b) / 2;
      if (trace(m, pitch) < target) a = m; else b = m;
    }
    const turns = trace((a + b) / 2, pitch, out);
    for (let i = 0; i <= STEPS; i++) out[i * 2 + 1]! -= turns * TAU;
    return turns;
  };
  return { relaxed, pitch, shape };
}
