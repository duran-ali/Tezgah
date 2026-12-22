import { Matrix4, PerspectiveCamera, Quaternion, Vector3 } from 'three';
import type { CalibreId } from '../sim/calibre';
import { calibre } from '../sim/calibres';
import { ALL_CAPS, Movement } from '../sim/movement';
import type { Materials } from './materials';
import type { Stage } from './stage';
import { Watch } from './watch';

/** Part of the picture the watch may fill, as fractions of the frame from its middle: [x, y, half width, half height]. */
const ROOM = { wide: [0.165, 0.03, 0.325, 0.42], tall: [0, 0.16, 0.47, 0.285] } as const;
/** Where the dial faces when nobody has touched the watch: towards the visitor, up and to the side. */
const REST = { wide: new Vector3(0.66, 0.36, 0.72), tall: new Vector3(0.44, 0.52, 0.72) };
const NEAR = 0.32, FAR = 1.7;
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** Turns the watch so that the dial looks along `to`, with 12 o'clock as far up as that allows. */
function facing(to: Vector3) {
  const d = to.clone().normalize(), up = new Vector3(0, 1, 0).addScaledVector(d, -d.y).normalize();
  // World axes of the lying watch: x crown, y bridges, z 12 o'clock.
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3().crossVectors(up, d), d.clone().negate(), up));
}

/** The welcome screen: a running watch taken apart in the air. The visitor turns it, comes closer and asks about its parts. */
export class Showcase {
  readonly watch: Watch;
  private readonly movement: Movement;
  private turn = new Quaternion();
  private touched = false;
  private spin: [number, number] = [0, 0];
  private zoom = 1; private zoomTo = 1;
  /** What the camera looks at and turns about, measured from the middle of the watch in the watch's own frame. */
  private off = new Vector3(); private offTo = new Vector3();
  private stage: Stage | null = null;
  private fitted = ''; private open = { dist: 200, aside: [0, 0] as [number, number] }; private shut = this.open;

  constructor(M: Materials, id: CalibreId) {
    const cal = calibre(id);
    this.watch = new Watch(M, cal);
    for (const p of cal.parts) this.watch.build(p.id);
    this.watch.attach(); for (const p of cal.parts) this.watch.show(p.id);
    this.watch.bracelet.object.visible = true; // as built: open, curving away behind the dial
    this.movement = new Movement(cal);
    this.reset();
  }
  /** Sets the hands to now. */
  reset() {
    const n = new Date(), m = this.movement;
    m.reset(); m.caps = ALL_CAPS(m.cal); m.wind = m.cal.windTurns * 0.9;
    m.trainTime = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds(); m.dateSet = n.getDate() - 1; m.start();
  }
    /** Turns the watch like a ball under the finger; pixels. */
  drag(dx: number, dy: number, dt: number) {
    this.touched = true; this.rotate(dx * 0.0075, dy * 0.0075);
    if (dt > 0) this.spin = [mix(this.spin[0], (dx * 0.0075) / dt, 0.4), mix(this.spin[1], (dy * 0.0075) / dt, 0.4)];
  }
  hold() { this.spin = [0, 0]; }
  private rotate(x: number, y: number) { this.turn.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), x)).premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), y)).normalize(); }
  closer(f: number) {
    this.zoomTo = Math.min(FAR, Math.max(NEAR, this.zoomTo / f));
    if (this.zoomTo > 0.97) this.offTo.set(0, 0, 0); // the whole watch fits again
  }
  /** Back to the whole watch. */
  whole() { this.zoomTo = 1; this.offTo.set(0, 0, 0); }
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
    this.touched = true; this.hold();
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
  focus(world: Vector3) { this.touched = true; this.offTo.copy(this.watch.root.worldToLocal(world.clone())); this.offTo.y -= this.middle; this.keep(this.offTo); }
  private aside: [number, number] = [0, 0];

  /** Distance and sideways shift that make the watch, open or shut, fill its part of the picture. */
  private fit(stage: Stage, wide: boolean, open: boolean) {
    const [cx, cy, hx, hy] = wide ? ROOM.wide : ROOM.tall, cam = new PerspectiveCamera(stage.camera.fov, stage.camera.aspect, 1, 4000), pts: Vector3[] = [];
    const [a, b] = open ? this.watch.span : [-6, 6], mid = (a + b) / 2, q = facing(wide ? REST.wide : REST.tall);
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

  step(dt: number, stage: Stage, wide: boolean) {
    this.stage = stage;
    const m = this.movement, { watch } = this;
    m.wind = m.cal.windTurns * 0.9; m.step(dt); watch.update(dt, m);
    const size = `${wide}:${stage.camera.aspect.toFixed(3)}:${watch.span}`;
    if (size !== this.fitted) { this.fitted = size; this.open = this.fit(stage, wide, true); this.shut = this.fit(stage, wide, false); if (!this.touched) this.turn = facing(wide ? REST.wide : REST.tall); }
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
