import { Group, Mesh, Vector3, type Material, type MeshPhysicalMaterial } from 'three';
import type { Calibre, PartId } from '../sim/calibre';
import type { Movement } from '../sim/movement';
import type { Materials } from './materials';
import { BUILDERS } from './parts';
import { caseMiddle } from './parts/body';
import { Bracelet, between, lying, type Bend } from './parts/bracelet';
import { Ctx, type Part } from './parts/common';
import { MAT_TOP } from './workshop';

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const inOut = (t: number) => t * t * (3 - 2 * t);

/** What the watch lies on: the flat ground of the poster, or the case holder, the mat and the bench beyond it. */
const SURFACE = { poster: () => -9, bench: (x: number) => (x < 30 ? MAT_TOP + 4.6 : x < 86 ? MAT_TOP : MAT_TOP - 3) };

interface Placing { part: Part; t: number; from: Vector3; done: () => void; seated: boolean }

/** The watch on the bench: all part models, their poses, and the mounting animation. */
export class Watch {
  /** World-oriented holder. Bridge side faces up when `flip` is 0. */
  readonly root = new Group();
  readonly frame = new Group();
  readonly parts = new Map<PartId, Part>();
  readonly shown = new Set<PartId>();
  private flipT = 1; private flipFrom = 1; private flipTo = 1;
  private pull = 0;
  private glass = false;
  private placing: Placing[] = [];
  onSeat: ((id: PartId) => void) | null = null;
  onScrew: (() => void) | null = null;

  readonly bracelet: Bracelet;
  private lie: { dial: Bend; back: Bend } | null = null;
  private arriving = 1;
  private readonly x: Ctx;

  constructor(readonly M: Materials, readonly cal: Calibre, open = false) {
    this.x = new Ctx(cal, M, open);
    // Movement axes to world: crown (+y) to the right, 12 o'clock (+x) towards the viewer, bridges (+z) up.
    this.frame.matrixAutoUpdate = false;
    this.frame.matrix.set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1);
    this.root.add(this.frame);
    this.frame.add(caseMiddle(this.x).object);
    this.bracelet = new Bracelet(M); this.bracelet.object.visible = false; this.frame.add(this.bracelet.object);
    this.root.rotation.x = Math.PI;
  }

  /** Puts the bracelet on, lying on the given surface, or takes it off. `arrive` lets both halves slide in. */
  wear(on: keyof typeof SURFACE | null, arrive = false) {
    this.bracelet.object.visible = !!on; this.arriving = arrive ? 0 : 1; this.bracelet.apart = arrive ? 90 : 0;
    this.lie = on && { dial: lying(SURFACE[on], true), back: lying(SURFACE[on], false) };
    this.drape();
  }
  /** The links fall the other way when the watch is turned over. */
  private drape() { if (this.lie) this.bracelet.pose(between(this.lie.back, this.lie.dial, this.root.rotation.x / Math.PI)); }

  build(id: PartId) { const p = BUILDERS[id](this.x); this.parts.set(id, p); p.object.visible = false; return p; }
  attach() { for (const p of this.parts.values()) this.frame.add(p.object); }

  /** Which side is up (or turning up). */
  get side() { return this.flipTo === 0 ? 'back' : 'dial'; }
  get turning() { return this.flipT < 1; }
  /** Finishes a turn at once. */
  snap() { this.flipT = 1; this.root.rotation.x = Math.PI * this.flipTo; this.root.position.y = 0; this.drape(); }
  turnTo(side: 'back' | 'dial') {
    const to = side === 'back' ? 0 : 1;
    if (to === this.flipTo) return;
    this.flipFrom = this.root.rotation.x / Math.PI; this.flipTo = to; this.flipT = 0;
  }

  /** Shows a part hovering at an offset from its seat. */
  hover(id: PartId, offset: Vector3) {
    const p = this.parts.get(id)!; p.object.visible = true; p.object.position.copy(offset);
    for (const s of p.screws) s.object.visible = false;
  }
  hide(id: PartId) { const p = this.parts.get(id)!; p.object.visible = false; }

  place(id: PartId, done: () => void) {
    const part = this.parts.get(id)!;
    if (!part.object.visible) { part.object.position.copy(part.from).multiplyScalar(id === 'stem' ? 26 : 22); part.object.visible = true; }
    for (const s of part.screws) s.object.visible = false;
    this.shown.add(id);
    this.placing.push({ part, t: 0, from: part.object.position.clone(), done, seated: false });
  }
  get busy() { return this.placing.length > 0 || this.turning; }

  show(id: PartId) {
    const p = this.parts.get(id)!; p.object.visible = true; p.object.position.set(0, 0, 0); this.shown.add(id);
    for (const s of p.screws) { s.object.visible = true; s.object.position.z = 0; s.object.rotation.z = 0; }
  }
  /** Frees the GPU memory of this watch when another calibre takes its place. */
  dispose() { this.root.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); if (o.userData.print) { const m = o.material as MeshPhysicalMaterial; m.map?.dispose(); m.dispose(); } } }); this.root.removeFromParent(); }
  clear() { this.placing = []; this.shown.clear(); for (const p of this.parts.values()) p.object.visible = false; }

  /** Bridges, barrel cover and case back turn to glass so the works stay visible. */
  setGlass(on: boolean) {
    this.glass = on;
    for (const p of this.parts.values()) {
      if (!p.cover && p.id !== 'arbor' && p.id !== 'dial') continue;
      const target = p.id === 'arbor' ? (p.object.userData.lid as Group) : p.object;
      target.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        if (o.userData.print) { o.visible = !on; return; }
        o.userData.solid ??= o.material;
        o.material = on ? (Array.isArray(o.userData.solid) ? (o.userData.solid as Material[]).map(() => this.M.ghost) : this.M.ghost) : o.userData.solid;
        o.castShadow = !on;
      });
    }
  }

  update(dt: number, m: Movement) {
    if (this.flipT < 1) {
      this.flipT = Math.min(1, this.flipT + dt / 1.1);
      const k = inOut(this.flipT);
      this.root.rotation.x = Math.PI * (this.flipFrom + (this.flipTo - this.flipFrom) * k);
      this.root.position.y = 26 * Math.sin(Math.PI * k);
      this.drape();
    }
    if (this.arriving < 1) { this.arriving = Math.min(1, this.arriving + dt / 0.9); this.bracelet.apart = 90 * (1 - ease(this.arriving)); }
    this.pull += (m.cal.spec.crown.indexOf(m.crown) / (m.cal.spec.crown.length - 1) - this.pull) * (1 - Math.exp(-dt / 0.06));
    for (const q of [...this.placing]) this.stepPlacing(q, dt);
    // A closed barrel hides the spring completely. Drawing it anyway leaks specks through the dial: its edge-on strips upset MSAA depth.
    if (this.shown.has('mainspring')) this.parts.get('mainspring')!.object.visible = this.x.open || this.glass || !this.shown.has('arbor') || this.placing.some((q) => q.part.id === 'arbor');
    const a = m.angles();
    for (const id of this.shown) this.parts.get(id)!.update?.(a, m, this.pull);
  }

  private stepPlacing(q: Placing, dt: number) {
    const { part } = q, D = 0.7, S = 0.62;
    q.t += dt;
    const k = Math.min(1, q.t / D);
    // Come in over the seat first, then sink along the mounting direction.
    const along = part.from, h = q.from.dot(along);
    const flat = q.from.clone().addScaledVector(along, -h);
    part.object.position.copy(flat).multiplyScalar(1 - ease(Math.min(1, k * 1.7))).addScaledVector(along, h * (1 - inOut(k)));
    if (k < 1) return;
    if (!q.seated) { q.seated = true; this.onSeat?.(part.id); }
    const n = part.screws.length;
    part.screws.forEach((s, i) => {
      const u = (q.t - D - i * S * 0.75) / S;
      if (u < 0) return;
      if (!s.object.visible) { s.object.visible = true; this.onScrew?.(); }
      const v = Math.min(1, u), lift = v < 0.35 ? 9 - (v / 0.35) * 7.6 : 1.4 * (1 - (v - 0.35) / 0.65);
      s.object.position.z = s.axis * lift;
      // The crown wheel screw has a left-hand thread, as in the real calibre.
      const thread = part.id === 'crownWheel' ? -1 : 1;
      s.object.rotation.z = thread * s.axis * Math.min(1, Math.max(0, 1 - (v - 0.35) / 0.65)) * Math.PI * 4;
    });
    if (q.t >= D + (n ? S * (1 + (n - 1) * 0.75) : 0)) { this.placing.splice(this.placing.indexOf(q), 1); this.show(part.id); q.done(); }
  }
}
