import { TAU, type Vec2 } from './constants';
import { escapement } from './escapement';
import { mainspring } from './mainspring';

/**
 * A movement described as data. Movement frame: +z bridge side, +y crown (3 o'clock), +x 12 o'clock.
 * Lengths are model units: every calibre is scaled so its main plate has the same radius (18.3) as the 6497-1,
 * where a unit is exactly 1 mm. `diameter` keeps the real size.
 */
export type CalibreId = '6497-1' | '6498-1' | '7001' | '2824-2' | '2893-2' | '7750';
export type Side = 'back' | 'dial';

export type PartId =
  | 'plate' | 'settingLever' | 'windingPinion' | 'slidingPinion' | 'stem' | 'yoke' | 'yokeSpring'
  | 'settingWheel' | 'intermediateWheel' | 'minuteWheel' | 'jumper'
  | 'escapeWheel' | 'thirdWheel' | 'fourthWheel' | 'centreWheel' | 'trainBridge'
  | 'barrel' | 'mainspring' | 'arbor' | 'barrelBridge'
  | 'crownWheel' | 'crownCore' | 'clickSpring' | 'click' | 'ratchet'
  | 'cannon' | 'pallet' | 'palletBridge' | 'balance' | 'balanceBridge'
  | 'hourWheel' | 'dial' | 'hourHand' | 'minuteHand' | 'secondHand' | 'crystal' | 'caseBack'
  // 2824-2
  | 'correctorLever' | 'greatWheel' | 'stopLever'
  | 'autoBridge' | 'autoDriver' | 'reduction' | 'auxReverser' | 'reverser' | 'autoFrame' | 'rotor'
  | 'dateCorrector' | 'dateRing' | 'dateWheel' | 'minuteBridge' | 'dateJumper' | 'datePlate' | 'dialRing'
  // 2893-2
  | 'crownIdler' | 'ratchetIdler' | 'clickPlate' | 'autoIdler' | 'twin' | 'rotorBearing'
  | 'dateHolder' | 'dateGear' | 'hourStar' | 'gmtCorrector' | 'gmtWheel' | 'gmtHand'
  // 7750
  | 'rockingBar' | 'counterDriver' | 'camJumper' | 'chronoCam' | 'detent' | 'frictionSpring' | 'chronoLock' | 'chronoBridge' | 'leverSpring' | 'operatingLever'
  | 'chronoWheel' | 'minuteCounter' | 'oscillator' | 'clutch' | 'hammer' | 'hammerSpring' | 'minuteJumper' | 'clutchSpring'
  | 'drivingPinion' | 'dateGear' | 'dayWheel' | 'hourCounter' | 'hourHammer' | 'hourLock' | 'hourSpring' | 'calendarPlate' | 'dayJumper' | 'ringPlate' | 'dayDisc'
  | 'minuteCounterHand' | 'hourCounterHand' | 'chronoHand' | 'pushers';

export interface Part {
  id: PartId;
  /** Position number in the ETA technical communication, where the part has one. */
  ref?: string;
  name: string;
  en: string;
  side: Side;
  group: string;
  requires: PartId[];
  how: string;
  why: string;
  /** One or two sentences for the exploded view, independent of the assembly steps. `why` stands in where there is none. */
  brief?: string;
}

/** Everything that turns on one axis together. */
export const SHAFTS = [
  'barrel', 'arbor', 'centre', 'third', 'fourth', 'escape', 'great',
  'crownWheel', 'cannon', 'minute', 'hour', 'intermediate', 'setting',
  'dateGear', 'dateWheel', 'corrector',
  'autoDriver', 'reduction', 'reverserLow', 'auxLow', 'rotor', 'reverserUp', 'auxUp',
  // 2893-2
  'gmt', 'crownIdler', 'ratchetIdler', 'autoIdler', 'twin', 'reverserB', 'hourDriver', 'hourStar', 'gmtCorrector',
  // 7750
  'driver', 'dayWheel', 'chrono', 'oscillator', 'counterDrive', 'minuteCounter', 'hourDrive', 'hourCounter',
] as const;
export type Shaft = (typeof SHAFTS)[number];

export type AxisName =
  | 'centre' | 'barrel' | 'third' | 'fourth' | 'escape' | 'pallet' | 'balance' | 'crownWheel' | 'click'
  | 'minute' | 'intermediate' | 'setting' | 'settingLever' | 'yoke'
  | 'great' | 'dateGear' | 'dateWheel' | 'corrector' | 'autoDriver' | 'reduction' | 'reverser' | 'aux'
  | 'crownIdler' | 'ratchetIdler' | 'autoIdler' | 'twin' | 'hourStar' | 'gmtCorrector'
  | 'rocker' | 'dayWheel' | 'dayDisc' | 'oscillator' | 'counterDrive' | 'minuteCounter' | 'hourCounter' | 'clutch' | 'hammer' | 'lock' | 'lever' | 'detent';

export type GearName =
  | 'barrel' | 'centrePinion' | 'centreWheel' | 'thirdPinion' | 'thirdWheel' | 'fourthPinion' | 'fourthWheel'
  | 'escapePinion' | 'ratchet' | 'crownWheel' | 'crownFine' | 'cannon' | 'minuteWheel' | 'minutePinion' | 'hourWheel'
  | 'setting' | 'intermediate' | 'greatPinion' | 'greatWheel' | 'drivingWheel'
  | 'dateGear' | 'datePinion' | 'dateWheel' | 'corrector'
  | 'driverPinion' | 'driverWheel' | 'reductionPinion' | 'reductionWheel' | 'reverserPinion'
  | 'reverserLow' | 'auxLow' | 'rotor' | 'reverserUp' | 'auxUp'
  | 'crownIdler' | 'ratchetIdler' | 'ratchetIdlerPinion' | 'autoIdler' | 'autoIdlerPinion' | 'auxPinion' | 'twinSmall' | 'twinLarge' | 'reverserB'
  | 'hourUpper' | 'hourDriver' | 'hourStar' | 'gmtWheel' | 'gmtCorrector' | 'gmtCorrectorPinion'
  | 'driver' | 'hourDriver' | 'dayWheel' | 'oscillatorLow' | 'counterDrive' | 'minuteCounter' | 'hourDrive';

export interface Gear { z: number; axis: AxisName; shaft: Shaft }
/** Functions beyond winding, setting and running. */
export type Extra = 'automatic' | 'date' | 'day' | 'gmt' | 'chronograph';
export type CrownPosition = 'wind' | 'date' | 'set';
export interface Note { title: string; how: string; why: string }

export interface CalibreSpec {
  id: CalibreId;
  /** Short line for the menu. */
  tagline: string;
  /** Real diameter and height, mm. */
  diameter: number;
  height: number;
  axes: Partial<Record<AxisName, Vec2>>;
  gears: Partial<Record<GearName, Gear>>;
  /** Flat gear meshes in order. The first gear fixes the phase of the second. */
  meshes: [GearName, GearName][];
  /** Shaft that turns once a minute. */
  windingPinion: number;
  slidingPinion: number;
  escape: { teeth: number; radius: number; /** Pitches between the pallet stones. */ span: number };
  rollerRadius: number;
  beatsPerHour: number;
  liftAngle: number;
  reserveHours: number;
  jewels: number;
  spring: { arborR: number; drumR: number };
  crown: CrownPosition[];
  automatic?: boolean;
  /** Rotor direction that winds; both do when left out. */
  windsOneWay?: 1 | -1;
  /** A second time zone on a 24-hour hand, a day disc, a chronograph. */
  gmt?: boolean;
  day?: boolean;
  chronograph?: boolean;
  /** What the stop lever holds while the crown is fully out. */
  hacking?: 'wheel' | 'balance';
  /** Days and hours the quick-set moves per turn of the corrector, where they are not the usual ones. */
  quick?: { days: number; hours: number; /** A wheel stands between the setting wheel and the corrector. */ idler?: boolean };
  /** Parts that must be in place before the spring can be wound and drive the train; the ratchet wheel alone when left out. */
  windParts?: PartId[];
  /** Parts that must be in place before the crown moves the hands. */
  setParts: PartId[];
  /** Parts each extra function needs before it works. */
  needs?: Partial<Record<Extra, PartId[]>>;
  parts: Part[];
  milestones: Partial<Record<PartId, Note>>;
}

export const dist = (a: Vec2, b: Vec2) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const mod = (v: number, m: number) => ((v % m) + m) % m;
/** Position of direction `theta` within the tooth cycle (0 = tooth centre). */
export const toothPhase = (theta: number, rotation: number, n: number) => mod(((theta - rotation) * n) / TAU, 1);

/** A calibre with everything that follows from its data. */
export class Calibre {
  /** Pitch radius of each gear, split from the real centre distance by tooth count. */
  readonly pitch: Partial<Record<GearName, number>> = {};
  /** Rotation built into each gear model so that teeth meet gaps when all shafts are at 0. */
  readonly phase: Partial<Record<GearName, number>> = {};
  readonly part: Partial<Record<PartId, Part>>;
  readonly beat: number;
  /** Hours per barrel revolution, and ratchet turns for a full wind. */
  readonly barrelHours: number;
  readonly windTurns: number;
  /** Ratchet turns stored per rotor turn. */
  readonly rotorRatio: number;
  readonly escapement: ReturnType<typeof escapement>;
  readonly spring: ReturnType<typeof mainspring>;

  constructor(readonly spec: CalibreSpec) {
    for (const [a, b] of spec.meshes) {
      const A = this.gear(a), B = this.gear(b), p = this.axis(A.axis), q = this.axis(B.axis);
      const d = dist(p, q);
      this.pitch[a] = (d * A.z) / (A.z + B.z);
      this.pitch[b] = (d * B.z) / (A.z + B.z);
      const pa = (this.phase[a] ??= 0);
      const th = Math.atan2(q[1] - p[1], q[0] - p[0]);
      this.phase[b] = th + Math.PI - ((0.5 - toothPhase(th, pa, A.z)) * TAU) / B.z;
    }
    this.part = Object.fromEntries(spec.parts.map((p) => [p.id, p]));
    this.beat = 3600 / spec.beatsPerHour;
    const hour = this.solve({ fourth: 60 * TAU });
    this.barrelHours = TAU / Math.abs(hour.barrel!);
    this.windTurns = spec.reserveHours / this.barrelHours;
    this.rotorRatio = spec.automatic ? Math.abs(this.solve({ rotor: 1 }).reverserUp! / this.solve({ arbor: 1 }).reverserLow!) : 0;
    this.escapement = escapement(spec, dist(this.axis('pallet'), this.axis('balance')));
    this.spring = mainspring(spec.spring, this.windTurns);
  }

  get id() { return this.spec.id; }
  get parts() { return this.spec.parts; }
  gear(g: GearName): Gear { const v = this.spec.gears[g]; if (!v) throw new Error(`${this.id}: no gear ${g}`); return v; }
  teeth(g: GearName) { return this.gear(g).z; }
  axis(a: AxisName): Vec2 { const v = this.spec.axes[a]; if (!v) throw new Error(`${this.id}: no axis ${a}`); return v; }
  info(id: PartId): Part { return this.part[id]!; }

  /** Turns some shafts and follows the meshes to every shaft connected to them. */
  solve(roots: Partial<Record<Shaft, number>>): Partial<Record<Shaft, number>> {
    const out = { ...roots };
    for (let more = true; more;) {
      more = false;
      for (const [a, b] of this.spec.meshes) {
        const A = this.gear(a), B = this.gear(b);
        const va = out[A.shaft], vb = out[B.shaft];
        if (va !== undefined && vb === undefined) { out[B.shaft] = (-va * A.z) / B.z; more = true; }
        else if (vb !== undefined && va === undefined) { out[A.shaft] = (-vb * B.z) / A.z; more = true; }
      }
    }
    return out;
  }
}
