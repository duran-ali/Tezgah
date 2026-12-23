import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { CalibreId } from '../sim/calibre';
import { calibre } from '../sim/calibres';
import { ALL_CAPS, Movement } from '../sim/movement';
import type { Materials } from './materials';
import type { Stage } from './stage';
import type { Tone } from './tones';
import { Watch } from './watch';

/** Part of the picture the watch may fill, as fractions of the frame from its middle: [x, y, half width, half height]. */
const ROOM = { wide: [0.195, 0.045, 0.295, 0.42], tall: [0, 0.16, 0.47, 0.285] } as const;
/** Where the dial faces when the page opens: towards the visitor, up and to the side. */
const REST = { wide: new Vector3(0.66, 0.36, 0.72), tall: new Vector3(0.44, 0.52, 0.72) };
const NEAR = 0.32, FAR = 1.7;
/** Left alone, the open watch turns about its long axis and leans from the dial side to the works and back. It is never seen end on, so every part stays in view. */
const TURN = (2 * Math.PI) / 50, LEAN = (2 * Math.PI) / 70, LOWEST = -0.56, WAIT = 5, SAMPLES = 12;
const ease = (t: number) => t * t * (3 - 2 * t);
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Turns the watch so that the dial looks along `to`, with 12 o'clock as far up as that allows. */
function facing(to: Vector3) {
  const d = to.clone().normalize(), up = new Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize();
  // World axes of the lying watch: x crown, y bridges, z 12 o'clock.
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, d), d.clone().negate(), up));
}

/** The dial's direction when the watch has leaned by `lean`: 0 is the opening view, π shows the works. */
function leaning(rest: Vector3, lean: number) {
  const side = Math.hypot(rest.x, rest.y), top = Math.atan2(rest.z, side), a = mix(top, LOWEST, (1 - Math.cos(lean)) / 2);
  return new Vector3((rest.x / side) * Math.cos(a), (rest.y / side) * Math.cos(a), Math.sin(a));
}
/** Sets a movement to the visitor's clock and calendar. The fourth hand shows Greenwich, the chronograph counts the visit. */
export function tellTime(m: Movement) {
  const n = new Date(), counted = m.chronoTime;
  m.reset(); m.caps = ALL_CAPS(m.cal); m.wind = m.cal.windTurns * 0.9;
  m.trainTime = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds(); m.dateSet = n.getDate() - 1; m.daySet = (n.getDay() + 6) % 7;
  m.gmtSet = Math.round(n.getTimezoneOffset() / 60); m.start(); m.pushStart(); m.chronoTime = counted;
}

/** The welcome screen: a running watch taken apart in the air. The visitor turns it, comes closer and asks about its parts. */
export class Showcase {
  readonly watch: Watch;
  private readonly movement: Movement;
  private turn = new Quaternion();
  private touched = false;
  /** Turning by itself: how far round and how far over, how long nobody has touched it, and how far it is back on its way. */
  private round = 0; private lean = 0; private idle = 0; private follow = 0; private back = 3; private from = new Quaternion();
  /** How far it is on its way back to the opening view; 1 when it is not going there. */
  private homing = 1;
  /** Somebody is reading about a part. */
  asked = false;
  private spin: [number, number] = [0, 0];
  private zoom = 1; private zoomTo = 1;
  /** What the camera looks at and turns about, measured from the middle of the watch in the watch's own frame. */
  private off = new Vector3(); private offTo = new Vector3();
  private stage: Stage | null = null;
  private fitted = ''; private wide = true; private open = { dist: 200, aside: [0, 0] as [number, number] }; private shut = this.open; private fits = [this.open];

  constructor(M: Materials, id: CalibreId, tone?: Tone) {
    const cal = calibre(id);
    this.watch = new Watch(M, cal, tone);
    for (const p of cal.parts) this.watch.build(p.id);
    this.watch.attach(); for (const p of cal.parts) this.watch.show(p.id);
    this.watch.bracelet.object.visible = true; // as built: open, curving away behind the dial
    this.movement = new Movement(cal);
    tellTime(this.movement);
  }
  /** Sets the watch again after it stood still for a while. */
  tell() { tellTime(this.movement); }
  /** Somebody took the watch in hand: it stops turning for a while. */
  private held() { this.touched = true; this.homing = 1; this.idle = this.follow = 0; }
  /** Turns the watch like a ball under the finger; pixels. */
  drag(dx: number, dy: number, dt: number) {
    this.held(); this.rotate(dx * 0.0075, dy * 0.0075);
    if (dt > 0) this.spin = [mix(this.spin[0], (dx * 0.0075) / dt, 0.4), mix(this.spin[1], (dy * 0.0075) / dt, 0.4)];
  }
  hold() { this.spin = [0, 0]; this.held(); }
  private rotate(x: number, y: number) { this.turn.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), x)).premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), y)).normalize(); }
  closer(f: number) {
    this.held();
    this.zoomTo = Math.min(FAR, Math.max(NEAR, this.zoomTo / f));
    if (this.zoomTo > 0.97) this.offTo.set(0, 0, 0); // the whole watch fits again
  }
  /** Puts the watch back the way the page opened with it, over the time it needs to close. */
  rest(atOnce: boolean) {
    this.whole(); this.spin = [0, 0]; this.touched = false; this.round = this.lean = 0;
    this.from.copy(this.turn); this.homing = atOnce ? 1 : 0; if (atOnce) this.turn = this.pose(0, 0);
  }
  /** Back to the whole watch. */
  whole() { this.idle = this.follow = 0; this.zoomTo = 1; this.offTo.set(0, 0, 0); }
  /** Nothing happens but the slow turn. */
  get drifting() { return this.follow >= 1 && !this.watch.moving && Math.abs(this.zoom - this.zoomTo) < 1e-3; }
  get near() { return this.zoomTo < 0.8; }

  private get middle() { const [a, b] = this.watch.span; return ((a + b) / 2) * this.watch.openness; }
  private get distance() { return Math.exp(mix(Math.log(this.shut.dist), Math.log(this.open.dist), this.watch.openness)) * this.zoom; }
  /** Keeps the view on the watch, however far somebody pushes it. */
  private keep(v: Vector3) {
    const [a, b] = this.watch.span, m = this.middle, r = Math.hypot(v.x, v.z), R = 22;
    v.y = Math.min(b - m, Math.max(a - m, v.y)); if (r > R) { v.x *= R / r; v.z *= R / r; }
    return v;
  }
  /** Slides the picture along with the finger; pixels. */
  slide(dx: number, dy: number) {
    if (!this.stage) return;
    this.hold();
    const k = 1 / this.stage.scale(this.distance);
    this.keep(this.off.add(new Vector3(-dx * k, dy * k, 0).applyQuaternion(this.turn.clone().invert()))); this.offTo.copy(this.off);
  }
  /** Two fingers: they moved by (dx, dy) and spread by `f`, around a point (px, py) from the middle of the picture. */
  pinch(dx: number, dy: number, f: number, px: number, py: number) {
    const [ax, ay] = this.aside, H = this.stage!.host, was = this.zoom;
    this.zoomTo = this.zoom = Math.min(FAR, Math.max(NEAR, this.zoom / f)); const g = was / this.zoom - 1;
    this.slide(dx - (px - ax * H.clientWidth) * g, dy - (py + ay * H.clientHeight) * g);
  }
  /** After sliding, turning should go round the nearest part of the watch and not a point in front of or behind it. The picture stays as it is. */
  settle() {
    const [a, b] = this.watch.span, m = this.middle, inv = this.turn.clone().invert(), eye = new Vector3(0, 0, 1).applyQuaternion(inv), d = this.distance;
    // Closest point of the watch's axis to the line of sight through the middle of the picture.
    const c = eye.y, w = this.off, den = 1 - c * c; if (den < 0.02) return;
    const y = Math.min(b - m, Math.max(a - m, (w.y - c * w.dot(eye)) / den)), t = Math.max(-d * 2, Math.min(d * 0.7, c * y - w.dot(eye)));
    const zoom = (this.zoom * (d - t)) / d; if (zoom < NEAR || zoom > FAR) return;
    this.off.addScaledVector(eye, t); this.offTo.copy(this.off); this.zoom = this.zoomTo = zoom;
  }
  /** Brings a spot of the watch, given in the world, to the middle. */
  focus(world: Vector3) { this.held(); this.offTo.copy(this.watch.root.worldToLocal(world.clone())); this.offTo.y -= this.middle; this.keep(this.offTo); }
  private aside: [number, number] = [0, 0];

  private pose(round: number, lean: number) { return facing(leaning(this.wide ? REST.wide : REST.tall, lean)).multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), round)); }
  /** Turns slowly while nobody holds the watch, reads about a part or looks at it from close by. */
  private wander(dt: number) {
    const free = this.homing >= 1 && this.watch.expanded && !this.watch.moving && !this.asked && this.zoomTo > 0.97 && this.offTo.lengthSq() < 1e-6;
    if (!free) { this.idle = this.follow = 0; return; }
    if ((this.idle += dt) < (this.touched ? WAIT : 0.6)) return;
    if (!this.follow) {
      // Go on from the nearest point of the way.
      this.from.copy(this.turn); let best = Infinity, at: [number, number] = [this.round, this.lean];
      for (let i = 0; i < 72; i++) for (let j = 0; j < 24; j++) { const r = (i / 36) * Math.PI, l = (j / 12) * Math.PI, d = this.turn.angleTo(this.pose(r, l)); if (d < best - 1e-6) { best = d; at = [r, l]; } }
      [this.round, this.lean] = at; this.back = Math.max(3, best * 4.5); // never in a hurry
    }
    this.follow = Math.min(1, this.follow + dt / this.back); const f = ease(this.follow);
    this.round += TURN * f * dt; this.lean += LEAN * f * dt;
    this.turn.copy(this.from).slerp(this.pose(this.round, this.lean), f);
  }

  /** Distance and sideways shift that make the watch, open or shut, fill its part of the picture. */
  private fit(stage: Stage, wide: boolean, open: boolean, lean = 0) {
    const [cx, cy, hx, hy] = wide ? ROOM.wide : ROOM.tall, cam = new PerspectiveCamera(stage.camera.fov, stage.camera.aspect, 1, 4000), pts: Vector3[] = [];
    const [a, b] = open ? this.watch.span : [-6, 6], mid = (a + b) / 2, q = facing(leaning(wide ? REST.wide : REST.tall, lean));
    for (const z of [a, b]) for (let i = 0; i < 16; i++) { const t = (i / 16) * 2 * Math.PI, r = open ? 21 : 24; pts.push(new Vector3(r * Math.cos(t), z - mid, r * Math.sin(t)).applyQuaternion(q)); }
    const box = (d: number) => {
      cam.position.set(0, 0, d); cam.updateMatrixWorld(); const p = pts.map((v) => v.clone().project(cam)), x = p.map((v) => v.x / 2), y = p.map((v) => v.y / 2);
      return { l: Math.min(...x), r: Math.max(...x), b: Math.min(...y), t: Math.max(...y) };
    };
    let lo = 60, hi = 1500;
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2, e = box(d); if (e.r - e.l > 2 * hx || e.t - e.b > 2 * hy) lo = d; else hi = d; }
    const e = box(hi);
    return { dist: hi, aside: [cx - (e.l + e.r) / 2, cy - (e.b + e.t) / 2] as [number, number] };
  }

  /** The fit for the present lean, between the prepared ones. */
  private fitting() {
    const l = Math.acos(Math.cos(this.lean)) / Math.PI * SAMPLES, i = Math.min(SAMPLES - 1, Math.floor(l)), a = this.fits[i]!, b = this.fits[i + 1]!, t = l - i;
    return { dist: mix(a.dist, b.dist, t), aside: [mix(a.aside[0], b.aside[0], t), mix(a.aside[1], b.aside[1], t)] as [number, number] };
  }
  /** One moment of the slow turn, for still pictures. */
  at(round: number, lean: number) { this.round = round; this.lean = lean; this.turn = this.pose(round, lean); this.open = this.fitting(); }
  step(dt: number, stage: Stage, wide: boolean) {
    this.stage = stage;
    const m = this.movement, { watch } = this;
    m.wind = m.cal.windTurns * 0.9; m.step(dt); watch.update(dt, m);
    const size = `${wide}:${stage.camera.aspect.toFixed(3)}:${watch.span}`;
    if (size !== this.fitted) {
      this.fitted = size; this.wide = wide; this.shut = this.fit(stage, wide, false);
      this.fits = Array.from({ length: SAMPLES + 1 }, (_, i) => this.fit(stage, wide, true, (i / SAMPLES) * Math.PI)); this.open = this.fitting();
      if (!this.touched && this.homing >= 1) this.turn = this.pose(this.round, this.lean);
    }
    if (this.homing < 1) { this.homing = Math.min(1, this.homing + dt / 1.5); this.turn.copy(this.from).slerp(this.pose(0, 0), ease(this.homing)); }
    this.wander(dt);
    // The column is longest when seen from the side, so the camera moves with the lean.
    { const to = this.fitting(), f = 1 - Math.exp(-dt / 0.5); this.open = { dist: mix(this.open.dist, to.dist, f), aside: [mix(this.open.aside[0], to.aside[0], f), mix(this.open.aside[1], to.aside[1], f)] }; }
    if (dt > 0 && Math.hypot(...this.spin) > 1e-3) { this.rotate(this.spin[0] * dt, this.spin[1] * dt); const f = Math.exp(-dt * 5); this.spin = [this.spin[0] * f, this.spin[1] * f]; }
    const late = dt > 0 ? Math.exp(-dt / 0.14) : 0; this.zoom = mix(this.zoomTo, this.zoom, late); this.off.lerp(this.offTo, 1 - late);
    const k = watch.openness, { open, shut } = this;
    // Turn about whatever is in the middle of the picture.
    watch.root.quaternion.copy(this.turn);
    watch.root.position.set(0, this.middle, 0).add(this.off).negate().applyQuaternion(this.turn);
    this.aside = [mix(shut.aside[0], open.aside[0], k), mix(shut.aside[1], open.aside[1], k)];
    stage.shot(new Vector3(0, 0, this.distance), new Vector3(), this.aside);
  }
}
