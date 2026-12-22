import { Box3, InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import type { Calibre, PartId } from '../sim/calibre';
import { boxesOf } from './fuse';
import type { PartModel } from './parts/common';

/** Which face of the watch the parts leave through. The case stays behind. */
export type Face = 'back' | 'dial';
/** Where a part floats: millimetres along z, and for the stem along y, out of the case wall. */
export interface Place { z: number; y: number }

/** Free space between two parts that would touch; large ones need more, or they hide each other. */
const gap = (a: Box3, b: Box3, tight: number) => (2.6 + 0.16 * Math.min(width(a), width(b))) * tight;
const width = (b: Box3) => Math.max(b.max.x - b.min.x, b.max.y - b.min.y);
/** How far screws stand off their part. */
export const SCREW_LIFT = 4;
/** Height of the case rim on either side of the movement's zero. */
const RIM = 6.5;

/** One box per solid: a wheel on a long arbor should not claim the room of the whole arbor. */
function boxes(p: PartModel) {
  const out: Box3[] = [], screws = new Map(p.screws.map((s) => [s.object as Object3D, s.axis * SCREW_LIFT]));
  const walk = (o: Object3D, up: Matrix4, lift: number) => {
    const m = up.clone(), l = screws.get(o) ?? lift;
    if (o !== p.object) { o.updateMatrix(); m.multiply(o.matrix); }
    if (o instanceof Mesh && !(o instanceof InstancedMesh)) {
      for (const own of boxesOf(o)) {
        const b = own.clone().applyMatrix4(m);
        if (l > 0) b.max.z += l; else b.min.z += l;
        out.push(b);
      }
    }
    for (const c of o.children) walk(c, m, l);
  };
  walk(p.object, new Matrix4(), 0);
  return out;
}
const meet = (a: Box3, b: Box3) => a.min.x < b.max.x && b.min.x < a.max.x && a.min.y < b.max.y && b.min.y < a.max.y;

/** Parts in the order they stand one above the other, from the case outwards. */
export function stack(cal: Calibre, face: Face): PartId[] {
  const dial = cal.parts.filter((p) => p.side === 'dial' && p.id !== 'stem').map((p) => p.id), back = cal.parts.filter((p) => p.side === 'back').map((p) => p.id);
  return face === 'dial' ? [...back.reverse(), ...dial] : [...dial.reverse(), ...back];
}

/** A movement with many layers closes up a little, so that its parts do not get too small on the screen. */
export const LONGEST = 172;
const TIGHTEST = 0.55;
/** Moves every part just far enough out to clear the ones it was mounted on. Parts that stand side by side stay on one level. */
export function spread(cal: Calibre, parts: ReadonlyMap<PartId, PartModel>, shown: ReadonlySet<PartId>, face: Face): Map<PartId, Place> {
  const all = new Map([...shown].map((id) => [id, boxes(parts.get(id)!)]));
  let tight = 1, places = arrange(cal, all, face, tight);
  for (let i = 0; i < 6 && tight > TIGHTEST && reachOf(places) > LONGEST; i++) places = arrange(cal, all, face, (tight = Math.max(TIGHTEST, (tight * LONGEST) / reachOf(places) - 0.01)));
  return places;
}
function arrange(cal: Calibre, all: ReadonlyMap<PartId, Box3[]>, face: Face, tight: number): Map<PartId, Place> {
  const s = face === 'dial' ? -1 : 1, places = new Map<PartId, Place>(), done: { b: Box3; by: number }[] = [];
  const low = (b: Box3) => (s > 0 ? b.min.z : -b.max.z), high = (b: Box3) => (s > 0 ? b.max.z : -b.min.z);
  // The cover on the far side of the case stays with it.
  const cover: PartId = face === 'dial' ? 'caseBack' : 'crystal';
  for (const id of stack(cal, face)) {
    const own = all.get(id); if (!own) continue;
    if (id === cover) { places.set(id, { z: 0, y: 0 }); continue; }
    let by = 0;
    for (const b of own) { by = Math.max(by, RIM + 4 - low(b)); for (const d of done) if (meet(b, d.b)) by = Math.max(by, d.by + high(d.b) - low(b) + gap(b, d.b, tight)); }
    for (const b of own) done.push({ b, by });
    places.set(id, { z: s * by, y: 0 });
  }
  if (all.has('stem')) places.set('stem', { z: 0, y: 17 });
  return places;
}

const inOut = (t: number) => t * t * (3 - 2 * t);
/** Share of its way a part has gone when the watch is open by `k`. Outer parts leave first and come back last, so none passes through another. */
export function progress(k: number, share: number) { const LATE = 0.7; return inOut(Math.min(1, Math.max(0, k * (1 + LATE) - LATE * (1 - share)))); }
export const reachOf = (places: ReadonlyMap<PartId, Place>) => Math.max(1, ...[...places.values()].map((p) => Math.abs(p.z)));

/** Something the visitor can ask about, and the exact spot they touched, in the object's own frame. */
export interface Hit { id: PartId | 'case' | 'bracelet' | 'clasp'; object: Object3D; at: Vector3 }
