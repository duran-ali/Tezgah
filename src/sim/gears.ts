import { AXES, TAU, TEETH, type Vec2 } from './constants';

export const dist = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const mod = (v: number, m: number) => ((v % m) + m) % m;

type Gear = keyof typeof TEETH;
type Axis = keyof typeof AXES;
export interface Mesh { a: Gear; b: Gear; axisA: Axis; axisB: Axis }

/** Every flat gear mesh. `a` fixes the phase of `b`; no gear is `b` twice. */
export const MESHES: Mesh[] = [
  { a: 'barrel', b: 'centrePinion', axisA: 'barrel', axisB: 'centre' },
  { a: 'centreWheel', b: 'thirdPinion', axisA: 'centre', axisB: 'third' },
  { a: 'thirdWheel', b: 'fourthPinion', axisA: 'third', axisB: 'fourth' },
  { a: 'fourthWheel', b: 'escapePinion', axisA: 'fourth', axisB: 'escape' },
  { a: 'crownWheel', b: 'ratchet', axisA: 'crownWheel', axisB: 'barrel' },
  { a: 'cannon', b: 'minuteWheel', axisA: 'centre', axisB: 'minute' },
  { a: 'minutePinion', b: 'hourWheel', axisA: 'minute', axisB: 'centre' },
  { a: 'minuteWheel', b: 'intermediate', axisA: 'minute', axisB: 'intermediate' },
  { a: 'intermediate', b: 'setting', axisA: 'intermediate', axisB: 'setting' },
];

/** Pitch radius of each gear, split from the real centre distance by tooth count. */
export const PITCH = {} as Record<Gear, number>;
/** Rotation built into each gear model so that teeth meet gaps when all shafts are at 0. */
export const PHASE = {} as Record<Gear, number>;

/** Position of direction `theta` within the tooth cycle (0 = tooth centre). */
export const toothPhase = (theta: number, rotation: number, n: number) => mod(((theta - rotation) * n) / TAU, 1);

for (const { a, b, axisA, axisB } of MESHES) {
  const d = dist(AXES[axisA], AXES[axisB]);
  const [na, nb] = [TEETH[a], TEETH[b]];
  PITCH[a] = (d * na) / (na + nb);
  PITCH[b] = (d * nb) / (na + nb);
  PHASE[a] ??= 0;
  const th = Math.atan2(AXES[axisB][1] - AXES[axisA][1], AXES[axisB][0] - AXES[axisA][0]);
  const pb = 0.5 - toothPhase(th, PHASE[a], na);
  PHASE[b] = th + Math.PI - (pb * TAU) / nb;
}
