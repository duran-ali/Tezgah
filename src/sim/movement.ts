import { mod, type Calibre, type CrownPosition, type Shaft } from './calibre';
import { DEG, TAU } from './constants';
import { amplitudeFor } from './escapement';

export type RunMode = 'none' | 'freewheel' | 'locked' | 'ticking';

/** What the installed parts allow. Filled in by the assembly, not decided here. */
export interface Capabilities { canWind: boolean; canSet: boolean; mode: RunMode; motionWorks: boolean; automatic: boolean; date: boolean }
export const NO_CAPS: Capabilities = { canWind: false, canSet: false, mode: 'none', motionWorks: false, automatic: false, date: false };
export const ALL_CAPS = (c: Calibre): Capabilities => ({ canWind: true, canSet: true, mode: 'ticking', motionWorks: true, automatic: !!c.spec.automatic, date: c.spec.crown.includes('date') });

export interface Angles extends Record<Shaft, number> {
  lever: number; balance: number; crown: number;
  /** Date ring position in days (whole number = a date centred in the window). */
  date: number;
  /** How far the wound spring has slipped along the barrel wall (automatic only). */
  slip: number;
}

const WIND_RATE = 0.55; // ratchet turns per second while winding
const FREE_SECONDS = 11; // unloading time of a full spring with no escapement
const MIN_AMPLITUDE = 45 * DEG;
const START_PHASE = -Math.PI / 2;
const DAY = 86400;

/** Date ring travel caused by the hands: the finger drags the ring from 22:30, the jumper snaps it over at midnight. */
export function dateTravel(seconds: number) {
  const day = Math.floor(seconds / DAY), left = DAY - (seconds - day * DAY);
  const drag = Math.max(0, 1 - left / 5400) * 0.5;
  return day + (left < 1 ? 0.5 + 0.5 * (1 - left) : drag);
}

export class Movement {
  caps: Capabilities = NO_CAPS;
  wind = 0;            // ratchet turns stored in the spring
  running = false;
  winding = false;
  releasing = false;
  shaking = false;     // automatic only: the case is being shaken
  worn = false;        // automatic only: gentle wrist movement
  crown: CrownPosition = 'wind';
  speed = 1;
  amplitude = 0;
  trainTime = 0;       // seconds of time shown by the train
  rotor = 0;           // rotor angle, rad
  dateSet = 0;         // days added with the quick-set
  private rotorSpeed = 0;
  private clock = 0;
  private ratchetTurns = 0;
  private slipTurns = 0;
  private phase = START_PHASE;
  private beatBase = 0; // beats counted before the current oscillation run
  private freeSpeed = 0;
  private setOffset = 0; // cannon pinion slip against the train (rad)
  private crownExtra = 0;
  private correctorTurn = 0;
  /** Called once per audible event. */
  onTick: (() => void) | null = null;
  onClick: (() => void) | null = null;

  constructor(readonly cal: Calibre) {}

  get windFraction() { return this.wind / this.cal.windTurns; }
  get hoursLeft() { return this.windFraction * this.cal.spec.reserveHours; }
  get full() { return this.wind >= this.cal.windTurns - 1e-9; }
  get freewheeling() { return this.running && this.caps.mode === 'freewheel'; }
  get stemOut() { return this.crown === 'set'; }
  /** The stop lever blocks the seconds wheel while the crown is fully out. */
  get hacked() { return !!this.cal.spec.hacking && this.caps.canSet && this.stemOut; }
  private get reserve() { return this.cal.spec.reserveHours * 3600; }
  private get phaseRate() { return Math.PI / this.cal.beat; }

  /** Back to an empty movement on the bench. */
  reset() {
    this.stop();
    Object.assign(this, { wind: 0, amplitude: 0, trainTime: 0, crown: 'wind', speed: 1, releasing: false, shaking: false, winding: false, rotor: 0, rotorSpeed: 0, dateSet: 0, setOffset: 0, crownExtra: 0, correctorTurn: 0, ratchetTurns: 0, slipTurns: 0, phase: START_PHASE });
  }

  start() {
    if (this.wind <= 0 || this.caps.mode === 'none') return false;
    if (this.caps.mode === 'ticking') {
      if (amplitudeFor(this.windFraction) < MIN_AMPLITUDE) return false;
      this.engage();
    }
    this.freeSpeed = 0;
    this.running = true;
    return true;
  }
  /** Puts the balance back in step with the beat the train stands on. */
  private engage() {
    this.beatBase = Math.round(this.trainTime / this.cal.beat);
    if (this.beatBase % 2) this.beatBase--; // entry stone locks on even beats
    this.trainTime = this.beatBase * this.cal.beat;
    this.phase = START_PHASE;
    this.amplitude = 0.35 * amplitudeFor(this.windFraction);
  }

  stop() { this.running = false; this.freeSpeed = 0; }

  setCrown(to: CrownPosition) {
    const was = this.hacked;
    this.crown = to;
    if (was && !this.hacked && this.running && this.caps.mode === 'ticking') this.engage();
  }

  /** Turn the crown in the pulled-out position. Positive = hands forward. */
  turnHands(cannonRadians: number) {
    if (!this.caps.canSet || !this.stemOut) return;
    this.setOffset += cannonRadians;
    const { cal } = this;
    this.crownExtra -= (cal.solve({ cannon: cannonRadians }).setting! * cal.teeth('setting')) / cal.spec.slidingPinion;
  }

  /** Quick-set in the middle crown position. The corrector's three fingers each push one tooth of the date ring. */
  turnDate(days: number) {
    if (!this.caps.date || this.crown !== 'date' || days <= 0) return;
    this.dateSet += days;
    const { cal } = this, turn = (days / 3) * TAU;
    this.correctorTurn += turn;
    this.crownExtra += (turn * cal.teeth('corrector')) / cal.spec.slidingPinion;
  }
  /** Lets go of the crown: the jumper centres the ring on the nearest date. */
  settleDate() { this.dateSet = Math.round(this.dateSet); }

  /** Displayed time in seconds since midnight of the first day. */
  get displayTime() { return this.trainTime + (this.setOffset / TAU) * 3600; }
  get datePosition() {
    // A finger reaches the ring, pushes it half a tooth, and the jumper finishes the step.
    const f = Math.floor(this.dateSet), t = this.dateSet - f;
    return dateTravel(this.displayTime) + f + (t < 1 / 6 ? 0 : t < 0.5 ? (t - 1 / 6) * 1.5 : 1);
  }
  /** Date in the window, 1..31. */
  get date() { return mod(Math.round(this.datePosition - 0.01), 31) + 1; }

  step(dtReal: number) {
    const dt = Math.min(Math.max(dtReal, 0), 0.1); // hidden tab: never jump
    if (this.winding && this.caps.canWind && this.crown === 'wind') this.addWind(WIND_RATE * dt);
    if (this.releasing) {
      this.ratchetTurns -= Math.min(this.wind, 3 * dt);
      this.wind = Math.max(0, this.wind - 3 * dt);
      if (this.wind === 0) this.releasing = false;
    }
    if (this.caps.automatic) this.swing(dt * this.speed);
    if (this.running && !this.hacked) this.run(dt);
    else if (this.amplitude > 0) this.settle(dt, this.hacked ? 0.06 : 0.5); // the stop lever brakes at once
  }

  private addWind(turns: number) {
    const n = this.cal.teeth(this.cal.spec.automatic ? 'crownWheel' : 'ratchet') * (this.cal.spec.automatic ? this.cal.teeth('ratchet') / this.cal.teeth('crownFine') : 1);
    const room = Math.max(0, this.cal.windTurns - this.wind);
    // An automatic has no hard stop: once full, the spring's outer end slips along the barrel wall.
    const add = this.cal.spec.automatic ? turns : Math.min(turns, room);
    const before = Math.floor(this.ratchetTurns * n);
    this.wind += Math.min(add, room);
    this.slipTurns += Math.max(0, add - room);
    this.ratchetTurns += add;
    if (Math.floor(this.ratchetTurns * n) !== before) this.onClick?.();
  }

  /** The rotor swings under gravity and the push of the wrist. Both directions wind the spring. */
  private swing(dt: number) {
    if (dt <= 0) return;
    const steps = Math.max(1, Math.min(40, Math.ceil(dt / 0.02))), h = Math.min(dt / steps, 0.05);
    let turned = 0;
    for (let i = 0; i < steps; i++) {
      this.clock += h;
      const push = this.shaking ? 95 * Math.sign(Math.sin(this.clock * 1.9)) : this.worn ? 7 * Math.sin(this.clock * 0.9) + 5 * Math.sin(this.clock * 2.17) : 0;
      this.rotorSpeed += (push - 9 * Math.sin(this.rotor) - 6.5 * this.rotorSpeed * (this.shaking ? 1 : 0.18)) * h;
      if (!push && Math.abs(this.rotorSpeed) < 0.02 && Math.abs(Math.sin(this.rotor)) < 0.002) this.rotorSpeed = 0;
      this.rotor += this.rotorSpeed * h;
      turned += Math.abs(this.rotorSpeed * h);
    }
    // Fast-forward runs through more swings than are drawn.
    if (turned) this.addWind(((turned * dt) / (steps * h) / TAU) * this.cal.rotorRatio);
  }

  private consume(trainSeconds: number) {
    this.wind = Math.max(0, this.wind - (trainSeconds / this.reserve) * this.cal.windTurns);
    if (this.wind < 1e-9) this.wind = 0;
  }

  private run(dt: number) {
    const BEAT = this.cal.beat;
    switch (this.caps.mode) {
      case 'none': this.stop(); return;
      case 'locked': {
        // One tooth drops onto a pallet stone and the train is held.
        const next = Math.ceil(this.trainTime / BEAT + 1e-6) * BEAT;
        this.trainTime = Math.round(next / (2 * BEAT)) * 2 * BEAT;
        this.stop();
        return;
      }
      case 'freewheel': {
        const target = (this.reserve / FREE_SECONDS) * (0.45 + 0.9 * this.windFraction);
        this.freeSpeed += (target - this.freeSpeed) * (1 - Math.exp(-dt / 0.7));
        const adv = Math.min(this.freeSpeed * dt, this.windFraction * this.reserve);
        this.trainTime += adv;
        this.consume(adv);
        if (this.wind === 0) this.stop();
        return;
      }
      case 'ticking': {
        const target = amplitudeFor(this.windFraction);
        this.amplitude += (target - this.amplitude) * (1 - Math.exp((-dt * Math.min(this.speed, 1)) / 1.1));
        const before = this.trainTime;
        const oldBeat = Math.floor(this.phase / Math.PI + 0.5);
        this.phase += this.phaseRate * dt * Math.min(this.speed, 1);
        if (Math.floor(this.phase / Math.PI + 0.5) !== oldBeat) this.onTick?.();
        if (this.speed > 1) {
          // Fast-forward: the train runs ahead, the balance is still drawn at its natural rate.
          this.trainTime += Math.min(dt * this.speed, this.windFraction * this.reserve);
          this.rebase();
        } else {
          this.trainTime = (this.beatBase + this.cal.escapement.pose(this.phase, this.amplitude).beats) * BEAT;
        }
        this.consume(Math.max(0, this.trainTime - before));
        // Too little torque to unlock the lever: the watch has run down.
        if (target < MIN_AMPLITUDE) { this.wind = 0; this.stop(); }
        return;
      }
    }
  }

  /** Keep the beat counter in step after a fast-forward so returning to 1× does not jump. */
  private rebase() {
    const pose = this.cal.escapement.pose(this.phase, this.amplitude).beats;
    let base = Math.round(this.trainTime / this.cal.beat - pose);
    if (base % 2) base++;
    this.beatBase = base;
  }

  private settle(dt: number, tau: number) {
    this.amplitude *= Math.exp(-dt / tau);
    this.phase += this.phaseRate * dt * Math.min(this.speed, 1);
    if (this.amplitude < 0.01) { this.amplitude = 0; this.phase = START_PHASE; }
  }

  private readonly zero = Object.fromEntries((['barrel', 'arbor', 'centre', 'third', 'fourth', 'escape', 'great', 'crownWheel', 'cannon', 'minute', 'hour', 'intermediate', 'setting', 'dateGear', 'dateWheel', 'corrector', 'autoDriver', 'reduction', 'reverserLow', 'auxLow', 'rotor', 'reverserUp', 'auxUp'] satisfies Shaft[]).map((k) => [k, 0])) as Record<Shaft, number>;

  angles(): Angles {
    const { cal } = this;
    const minute = (this.trainTime / 3600) * TAU;
    const arbor = -this.ratchetTurns * TAU;
    const roots: Partial<Record<Shaft, number>> = { fourth: minute * 60, arbor, cannon: minute + this.setOffset };
    if (cal.spec.automatic) roots.rotor = this.rotor;
    const a = { ...this.zero, ...cal.solve(roots) };
    // The centre wheel carries the minute arbor, so it exists even in a train that skips it.
    if (this.crown === 'date' && cal.spec.crown.includes('date')) a.setting -= (this.correctorTurn * cal.teeth('corrector')) / cal.teeth('setting');
    a.corrector = this.correctorTurn;
    // At rest the impulse jewel sits in the fork; without a balance the lever is banked.
    let balance = 0, lever = this.caps.mode === 'ticking' ? 0 : cal.escapement.bank;
    if (this.amplitude > 0) {
      const pose = cal.escapement.pose(this.phase, this.amplitude);
      balance = pose.balance;
      lever = pose.lever;
    }
    return {
      ...a, lever, balance,
      crown: (a.crownWheel * cal.teeth('crownWheel')) / cal.spec.windingPinion + this.crownExtra,
      date: this.datePosition, slip: -this.slipTurns * TAU,
    };
  }
}
