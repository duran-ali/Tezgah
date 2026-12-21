import { BEAT, DEG, MAX_WIND_TURNS, RESERVE_HOURS, TAU, TEETH } from './constants';
import { amplitudeFor, BANK, escapementPose } from './escapement';

export type RunMode = 'none' | 'freewheel' | 'locked' | 'ticking';

/** What the installed parts allow. Filled in by the assembly, not decided here. */
export interface Capabilities { canWind: boolean; canSet: boolean; mode: RunMode; motionWorks: boolean }

export interface Angles {
  barrel: number; arbor: number; centre: number; third: number; fourth: number; escape: number;
  lever: number; balance: number; ratchet: number; crownWheel: number; crown: number;
  cannon: number; minuteWheel: number; hour: number; intermediate: number; setting: number;
}

const RESERVE = RESERVE_HOURS * 3600;
const PHASE_RATE = Math.PI / BEAT;
const WIND_RATE = 0.55; // ratchet turns per second while winding
const FREE_SECONDS = 11; // unloading time of a full spring with no escapement
const MIN_AMPLITUDE = 45 * DEG;
const START_PHASE = -Math.PI / 2;

export class Movement {
  caps: Capabilities = { canWind: false, canSet: false, mode: 'none', motionWorks: false };
  wind = 0;            // ratchet turns stored in the spring
  running = false;
  winding = false;
  releasing = false;
  stemOut = false;
  speed = 1;
  amplitude = 0;
  trainTime = 0;       // seconds of time shown by the train
  private ratchetTurns = 0;
  private phase = START_PHASE;
  private beatBase = 0; // beats counted before the current oscillation run
  private freeSpeed = 0;
  private setOffset = 0; // cannon pinion slip against the centre arbor (rad)
  private crownExtra = 0;
  /** Called once per audible event. */
  onTick: (() => void) | null = null;
  onClick: (() => void) | null = null;

  get windFraction() { return this.wind / MAX_WIND_TURNS; }
  get hoursLeft() { return this.windFraction * RESERVE_HOURS; }
  get full() { return this.wind >= MAX_WIND_TURNS - 1e-9; }
  get freewheeling() { return this.running && this.caps.mode === 'freewheel'; }

  start() {
    if (this.wind <= 0 || this.caps.mode === 'none') return false;
    if (this.caps.mode === 'ticking') {
      if (amplitudeFor(this.windFraction) < MIN_AMPLITUDE) return false;
      this.beatBase = Math.round(this.trainTime / BEAT);
      if (this.beatBase % 2) this.beatBase--; // entry stone locks on even beats
      this.trainTime = this.beatBase * BEAT;
      this.phase = START_PHASE;
      this.amplitude = 0.35 * amplitudeFor(this.windFraction);
    }
    this.freeSpeed = 0;
    this.running = true;
    return true;
  }

  stop() { this.running = false; this.freeSpeed = 0; }

  /** Turn the crown in the pulled-out position. Positive = hands forward. */
  turnHands(cannonRadians: number) {
    if (!this.caps.canSet || !this.stemOut) return;
    this.setOffset += cannonRadians;
    this.crownExtra += (cannonRadians * TEETH.cannon) / TEETH.slidingPinion;
  }

  /** Displayed time in seconds since 12:00. */
  get displayTime() { return this.trainTime + (this.setOffset / TAU) * 3600; }

  step(dtReal: number) {
    const dt = Math.min(Math.max(dtReal, 0), 0.1); // hidden tab: never jump
    if (this.winding && this.caps.canWind && !this.stemOut) this.addWind(WIND_RATE * dt);
    if (this.releasing) {
      this.ratchetTurns -= Math.min(this.wind, 3 * dt);
      this.wind = Math.max(0, this.wind - 3 * dt);
      if (this.wind === 0) this.releasing = false;
    }
    if (this.running) this.run(dt);
    else if (this.amplitude > 0) this.settle(dt);
  }

  private addWind(turns: number) {
    const add = Math.min(turns, MAX_WIND_TURNS - this.wind);
    const before = Math.floor(this.ratchetTurns * TEETH.ratchet);
    this.wind += add;
    this.ratchetTurns += add;
    if (Math.floor(this.ratchetTurns * TEETH.ratchet) !== before) this.onClick?.();
  }

  private consume(trainSeconds: number) {
    this.wind = Math.max(0, this.wind - (trainSeconds / RESERVE) * MAX_WIND_TURNS);
    if (this.wind < 1e-9) this.wind = 0;
  }

  private run(dt: number) {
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
        const target = (RESERVE / FREE_SECONDS) * (0.45 + 0.9 * this.windFraction);
        this.freeSpeed += (target - this.freeSpeed) * (1 - Math.exp(-dt / 0.7));
        const adv = Math.min(this.freeSpeed * dt, this.windFraction * RESERVE);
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
        this.phase += PHASE_RATE * dt * Math.min(this.speed, 1);
        if (Math.floor(this.phase / Math.PI + 0.5) !== oldBeat) this.onTick?.();
        if (this.speed > 1) {
          // Fast-forward: the train runs ahead, the balance is still drawn at its natural rate.
          this.trainTime += Math.min(dt * this.speed, this.windFraction * RESERVE);
          this.rebase();
        } else {
          this.trainTime = (this.beatBase + escapementPose(this.phase, this.amplitude).beats) * BEAT;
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
    const pose = escapementPose(this.phase, this.amplitude).beats;
    let base = Math.round(this.trainTime / BEAT - pose);
    if (base % 2) base++;
    this.beatBase = base;
  }

  private settle(dt: number) {
    this.amplitude *= Math.exp(-dt / 0.5);
    this.phase += PHASE_RATE * dt * Math.min(this.speed, 1);
    if (this.amplitude < 0.01) { this.amplitude = 0; this.phase = START_PHASE; }
  }

  angles(): Angles {
    const centre = (this.trainTime / 3600) * TAU;
    const third = (-centre * TEETH.centreWheel) / TEETH.thirdPinion;
    const fourth = (-third * TEETH.thirdWheel) / TEETH.fourthPinion;
    const escape = (-fourth * TEETH.fourthWheel) / TEETH.escapePinion;
    const barrel = (-centre * TEETH.centrePinion) / TEETH.barrel;
    const ratchet = -this.ratchetTurns * TAU;
    const crownWheel = (-ratchet * TEETH.ratchet) / TEETH.crownWheel;
    const cannon = centre + this.setOffset;
    const minuteWheel = (-cannon * TEETH.cannon) / TEETH.minuteWheel;
    const intermediate = (-minuteWheel * TEETH.minuteWheel) / TEETH.intermediate;
    // At rest the impulse jewel sits in the fork; without a balance the lever is banked.
    let balance = 0, lever = this.caps.mode === 'ticking' ? 0 : BANK;
    if (this.amplitude > 0) {
      const pose = escapementPose(this.phase, this.amplitude);
      balance = pose.balance;
      lever = pose.lever;
    }
    return {
      barrel, arbor: ratchet, centre, third, fourth, escape, lever, balance, ratchet, crownWheel,
      crown: (crownWheel * TEETH.crownWheel) / TEETH.windingPinion + this.crownExtra,
      cannon, minuteWheel, hour: (-minuteWheel * TEETH.minutePinion) / TEETH.hourWheel,
      intermediate, setting: -intermediate,
    };
  }
}
