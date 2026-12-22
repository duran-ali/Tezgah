import { Color, Group, Mesh, Raycaster, Vector2, Vector3, type Camera, type Material, type MeshPhysicalMaterial, type Object3D } from 'three';
import type { Calibre, PartId } from '../sim/calibre';
import type { Movement } from '../sim/movement';
import { SCREW_LIFT, progress, reachOf, spread, type Hit, type Place } from './explode';
import { fuse } from './fuse';
import type { Materials } from './materials';
import { build } from './parts';
import { dress, type Tone } from './tones';
import { caseMiddle } from './parts/body';
import { Bracelet, between, lying, type Bends } from './parts/bracelet';
import { Ctx, type Part } from './parts/common';
import { MAT_TOP } from './workshop';

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const inOut = (t: number) => t * t * (3 - 2 * t);

/** Gives back the graphics memory of everything below `o`. */
const free = (o: Object3D) => o.traverse((q) => { if (q instanceof Mesh) { q.geometry.dispose(); if (q.userData.print) { const m = q.material as MeshPhysicalMaterial; m.map?.dispose(); m.dispose(); } } });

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
  private flipT = 1; private flipFrom = 1; private flipTo: 0 | 1 = 1;
  private pull = 0;
  private glass = false;
  private placing: Placing[] = [];
  onSeat: ((id: PartId) => void) | null = null;
  onScrew: (() => void) | null = null;

  readonly bracelet: Bracelet;
  private readonly middle: Group;
  private lie: { dial: Bends; back: Bends } | null = null;
  private arriving = 1;
  private readonly x: Ctx;

  constructor(readonly M: Materials, readonly cal: Calibre, tone?: Tone) {
    this.x = new Ctx(cal, M); if (tone) this.x.dial = dress(this.x.L.dial, tone);
    // Movement axes to world: crown (+y) to the right, 12 o'clock (+x) towards the viewer, bridges (+z) up.
    this.frame.matrixAutoUpdate = false;
    this.frame.matrix.set(0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 0, 1);
    this.root.add(this.frame);
    this.middle = caseMiddle(this.x).object; fuse(this.middle); this.frame.add(this.middle);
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

  build(id: PartId) { const p = build(this.x, id); fuse(p.object); this.parts.set(id, p); p.object.visible = false; return p; }
  /** Makes the dial and its hands again in another colour, each in the place of the old one. Returns what was replaced. */
  repaint(tone: Tone): PartId[] {
    this.dull(); this.x.dial = dress(this.x.L.dial, tone);
    const ids = (['dial', 'hourHand', 'minuteHand', 'secondHand', 'chronoHand'] as PartId[]).filter((id) => this.parts.has(id));
    for (const id of ids) {
      const old = this.parts.get(id)!, p = this.build(id);
      p.object.visible = old.object.visible; p.object.position.copy(old.object.position); old.object.parent?.add(p.object); old.object.removeFromParent(); free(old.object);
    }
    if (this.glass) this.setGlass(true);
    return ids;
  }
  attach() { for (const p of this.parts.values()) this.frame.add(p.object); }

  /** Which side is up (or turning up). */
  get side() { return (this.after ?? this.waiting ?? this.flipTo) === 0 ? 'back' : 'dial'; }
  get turning() { return this.flipT < 1; }
  /** Finishes a turn at once. */
  snap() { this.flipT = 1; this.root.rotation.x = Math.PI * this.flipTo; this.root.position.y = 0; this.drape(); }
  turnTo(side: 'back' | 'dial') {
    const to = side === 'back' ? 0 : 1;
    if (to === (this.after ?? this.waiting ?? this.flipTo)) return;
    this.after = null;
    // Taken apart, the watch closes first, turns, and opens towards the new side.
    if (this.apart > 0) { if (this.expanded) { this.waiting = to; this.wide = false; } else this.after = to; return; }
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

  // ---------- taken apart ----------
  private apart = 0;
  private wide = false;
  private waiting: 0 | 1 | null = null;
  /** The side to turn up once closed, and the one that was up before the watch was taken apart. */
  private after: 0 | 1 | null = null;
  private before: 0 | 1 = 0;
  private places = new Map<PartId, Place>();
  /** Lets every part float clear of the next one, or puts them back. */
  expand(on: boolean, atOnce = false, back = false) {
    if (on && !this.apart && this.waiting === null) this.before = this.after ?? this.flipTo;
    this.waiting = null; this.after = !on && back && this.before !== this.flipTo ? this.before : null;
    if (on && !this.apart) this.places = spread(this.cal, this.parts, this.shown, this.side);
    this.wide = on; if (atOnce) { this.apart = on ? 1 : 0; this.arrange(); }
  }
  /** Puts the parts at one moment of the way, for still pictures. */
  at(k: number) { this.apart = k; this.arrange(); }
  get expanded() { return this.wide || this.waiting !== null; }
  get moving() { return this.apart !== (this.wide ? 1 : 0) || this.waiting !== null || this.after !== null; }
  /** 0 closed, 1 apart, eased. */
  get openness() { return progress(this.apart, 1); }
  /** From the case to the last floating part, millimetres, in the direction of the bridges. */
  get span(): [number, number] { const z = [...this.places.values()].map((p) => p.z); return [Math.min(-7, ...z) - 3, Math.max(7, ...z) + 3]; }
  private arrange() {
    const far = reachOf(this.places);
    for (const [id, p] of this.places) {
      if (!this.shown.has(id) || this.placing.some((q) => q.part.id === id)) continue;
      const part = this.parts.get(id)!, t = id === 'stem' ? progress(Math.min(1, this.apart * 2.5), 1) : progress(this.apart, Math.abs(p.z) / far);
      part.object.position.set(0, p.y * t, p.z * t);
      for (const s of part.screws) s.object.position.z = s.axis * SCREW_LIFT * (p.z ? t : 0);
    }
  }
  private stepApart(dt: number) {
    if (this.wide ? this.apart < 1 : this.apart > 0) { this.apart = Math.min(1, Math.max(0, this.apart + (this.wide ? dt / 2.6 : -dt / 1.5))); this.arrange(); }
    if (this.apart > 0) return;
    if (this.after !== null) { const to = this.after; this.after = null; this.turnTo(to ? 'dial' : 'back'); }
    if (this.waiting === null) return;
    if (this.flipTo !== this.waiting) { const to = this.waiting; this.waiting = null; this.turnTo(to ? 'dial' : 'back'); this.waiting = to; } else if (!this.turning) this.expand(true);
  }

  private readonly ray = new Raycaster();
  /** The part under a point of the picture (-1…1). What stands behind clear glass counts before the glass. */
  hit(at: Vector2, camera: Camera): Hit | null {
    this.root.updateMatrixWorld(true); this.ray.setFromCamera(at, camera);
    let glass: Hit | null = null;
    for (const h of this.ray.intersectObject(this.frame, true)) {
      let o: Object3D | null = h.object, on = true, clasp = false, top: Object3D = h.object;
      for (; o && o !== this.frame; o = o.parent) { on &&= o.visible; clasp ||= o === this.bracelet.clasp; top = o; }
      if (!on) continue;
      const id = top === this.middle ? 'case' : top === this.bracelet.object ? 'bracelet' : (top.name as PartId);
      if (id !== 'case' && id !== 'bracelet' && !this.parts.has(id)) continue;
      if (clasp) { const object = this.bracelet.clasp; return { id: 'clasp', object, at: object.worldToLocal(h.point.clone()) }; }
      const hit: Hit = { id, object: top, at: top.worldToLocal(h.point.clone()) }, m = (h.object as Mesh).material;
      if ((Array.isArray(m) ? m : [m]).every((x) => x === this.M.glass || x === this.M.ghost)) { glass ??= hit; continue; }
      return hit;
    }
    return glass;
  }
  private lit = new Map<Mesh, Material | Material[]>();
  private readonly bright = new Map<Material, Material>();
  /** Lets go of the bright copies: they would keep the prints of an old dial in memory. */
  private dull() { this.mark(null); for (const b of this.bright.values()) b.dispose(); this.bright.clear(); }
  /** Makes one part stand out, or none. */
  mark(object: Object3D | null) {
    for (const [mesh, m] of this.lit) mesh.material = m;
    this.lit.clear();
    const shine = (m: Material) => {
      let b = this.bright.get(m) as MeshPhysicalMaterial | undefined;
      if (!b) { b = m.clone() as MeshPhysicalMaterial; if (b.emissive) { b.emissive = new Color(0xff8a3a); b.emissiveIntensity = 0.2; } this.bright.set(m, b); }
      return b;
    };
    object?.traverse((o) => { if (o instanceof Mesh && o.material !== this.M.glass) { this.lit.set(o, o.material); o.material = Array.isArray(o.material) ? o.material.map(shine) : shine(o.material); } });
  }

  show(id: PartId) {
    const p = this.parts.get(id)!; p.object.visible = true; p.object.position.set(0, 0, 0); this.shown.add(id);
    for (const s of p.screws) { s.object.visible = true; s.object.position.z = 0; s.object.rotation.z = 0; }
  }
  /** Frees the GPU memory of this watch when another calibre takes its place. */
  dispose() { this.dull(); free(this.root); this.root.removeFromParent(); }
  clear() { this.mark(null); this.apart = 0; this.wide = false; this.waiting = this.after = null; this.places.clear(); this.placing = []; this.shown.clear(); for (const p of this.parts.values()) p.object.visible = false; }

  /** Bridges, barrel cover and case back turn to glass so the works stay visible. */
  setGlass(on: boolean) {
    this.mark(null);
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

  private seen: Record<string, number> = {};
  /** Moves everything on by `dt`. Returns whether anything on the watch looks different from before. */
  update(dt: number, m: Movement): boolean {
    let moved = this.busy || this.moving || this.arriving < 1;
    if (this.flipT < 1) {
      this.flipT = Math.min(1, this.flipT + dt / 1.1);
      const k = inOut(this.flipT);
      this.root.rotation.x = Math.PI * (this.flipFrom + (this.flipTo - this.flipFrom) * k);
      this.root.position.y = 26 * Math.sin(Math.PI * k);
      this.drape();
    }
    if (this.arriving < 1) { this.arriving = Math.min(1, this.arriving + dt / 0.9); this.bracelet.apart = 90 * (1 - ease(this.arriving)); }
    this.stepApart(dt);
    const pull = (m.cal.spec.crown.indexOf(m.crown) / (m.cal.spec.crown.length - 1) - this.pull) * (1 - Math.exp(-dt / 0.06)); this.pull += pull; moved ||= Math.abs(pull) > 1e-5;
    for (const q of [...this.placing]) this.stepPlacing(q, dt);
    // A closed barrel hides the spring completely. Drawing it anyway leaks specks through the dial: its edge-on strips upset MSAA depth.
    if (this.shown.has('mainspring')) this.parts.get('mainspring')!.object.visible = this.apart > 0 || this.glass || !this.shown.has('arbor') || this.placing.some((q) => q.part.id === 'arbor');
    const a = m.angles();
    for (const id of this.shown) { const p = this.parts.get(id)!; if (p.object.visible) p.update?.(a, m, this.pull); }
    const { seen } = this; for (const k in a) { const v = a[k as keyof typeof a]; if (!(Math.abs(v - seen[k]!) < 1e-6)) { seen[k] = v; moved = true; } }
    return moved;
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
