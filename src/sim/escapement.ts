import { DEG } from './constants';

/** Swiss lever escapement kinematics. Frame: escape→pallet→balance line is "up". */
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const RECOIL = 0.25 / 12;

/** Escape wheel progress within one beat (0..1 = half a tooth pitch): recoil, impulse, drop. */
export function beatProgress(u: number) {
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  if (u < 0.22) return -RECOIL * Math.sin((u / 0.22) * Math.PI * 0.5);
  if (u < 0.82) return -RECOIL + (10.6 / 12 + RECOIL) * ((u - 0.22) / 0.6);
  return 10.6 / 12 + (1.4 / 12) * smooth((u - 0.82) / 0.12);
}

export interface EscapementPose { balance: number; lever: number; beats: number }

/** `reach`: distance between the pallet and balance axes. */
export function escapement({ liftAngle, rollerRadius: r }: { liftAngle: number; rollerRadius: number }, reach: number) {
  const HALF = liftAngle / 2;
  const leverFor = (b: number) => -Math.atan2(r * Math.sin(b), reach - r * Math.cos(b));
  /** Lever banking angle; + means the entry stone is down in the wheel. */
  const bank = leverFor(-HALF);
  /**
   * phase: balance oscillation phase (π per beat, zero crossing at multiples of π).
   * beats: beats completed, fractional during the lift.
   */
  const pose = (phase: number, amplitude: number): EscapementPose => {
    const n = Math.round(phase / Math.PI);
    const dir = n % 2 === 0 ? 1 : -1;
    const balance = amplitude * Math.sin(phase);
    const u = (dir * balance + HALF) / liftAngle;
    const lever = Math.abs(balance) < HALF ? leverFor(balance) : balance > 0 ? -bank : bank;
    return { balance, lever, beats: n + beatProgress(u) };
  };
  return { bank, pose };
}

/** Balance amplitude for a given remaining wind (0..1). Strong when full, fading at the very end. */
export function amplitudeFor(wind: number) {
  if (wind <= 0) return 0;
  return (195 + 100 * Math.sqrt(wind)) * DEG * smooth(wind / 0.02);
}
