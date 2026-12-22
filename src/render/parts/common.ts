import { Group, Mesh, Vector3, type BufferGeometry, type Material } from 'three';
import type { Angles, Movement } from '../../sim/movement';
import type { AxisName, Calibre, GearName, PartId } from '../../sim/calibre';
import type { Vec2 } from '../../sim/constants';
import { circle, cut, disc, move, rect, region, type P, type Region, type Ring } from '../../geo/poly';
import { extrude, lathe, turned, type ExtrudeOptions } from '../../geo/solid';
import { slots, type Materials } from '../materials';
import { layoutOf, type Heights, type Layout } from '../layout';
import { openwork } from '../openwork';

/** Everything a part builder needs to know about the calibre it belongs to. */
export class Ctx {
  readonly L: Layout;
  readonly Z: Heights;
  /** `open`: bridges and winding wheels are cut out so the works can be seen through them. */
  constructor(readonly c: Calibre, readonly M: Materials, readonly open = false) { this.L = open ? openwork(c, layoutOf(c)) : layoutOf(c); this.Z = this.L.Z; }
  at(a: AxisName) { return this.c.axis(a); }
  teeth(g: GearName) { return this.c.teeth(g); }
  pitch(g: GearName) { return this.c.pitch[g]!; }
  phase(g: GearName) { return this.c.phase[g]!; }
  /** Direction from the escape wheel to the pallet fork and balance. */
  get escapeLine() { const e = this.at('escape'), p = this.at('pallet'); return Math.atan2(p[1] - e[1], p[0] - e[0]); }
  /** Places a shape drawn for the 6497-1 keyless works into this calibre. */
  keyless(r: Ring): Ring { const { side, dy } = this.L.keyless; return move(side === 1 ? r : r.map(([x, y]) => [-x, y] as P).reverse(), 0, dy); }
  keylessAt([x, y]: Vec2): P { const { side, dy } = this.L.keyless; return [x * side, y + dy]; }
}

export interface Screw { object: Group; axis: 1 | -1; seat: number }

export interface PartModel {
  id: PartId;
  object: Group;
  /** Point the pointer holds while dragging, in the movement frame. */
  anchor: Vector3;
  /** Direction the part comes from. */
  from: Vector3;
  screws: Screw[];
  /** Bridges that can be shown as glass. */
  cover?: boolean;
  update?: (a: Angles, m: Movement, pull: number) => void;
}

export const UP = new Vector3(0, 0, 1);
export const DOWN = new Vector3(0, 0, -1);

export class Part implements PartModel {
  object = new Group();
  screws: Screw[] = [];
  cover?: boolean;
  update?: PartModel['update'];
  anchor: Vector3;
  readonly M: Materials;
  constructor(readonly id: PartId, readonly x: Ctx, at: Vec2, public from = UP, z = 2) {
    this.M = x.M;
    this.object.name = id;
    this.anchor = new Vector3(at[0], at[1], z);
  }
  /** Adds a mesh; `to` defaults to the part itself. */
  mesh(g: BufferGeometry, m: Material | Material[], to: Group = this.object) {
    const mesh = new Mesh(g, m);
    mesh.castShadow = mesh.receiveShadow = true;
    to.add(mesh);
    return mesh;
  }
  /** A sub-group turning about an axis parallel to z. */
  shaft([x, y]: Vec2, to: Group = this.object) { const g = new Group(); g.position.set(x, y, 0); to.add(g); return g; }

  solid(r: Region, z0: number, z1: number, m: Material | Material[], o?: ExtrudeOptions, to?: Group) { return this.mesh(extrude(r, z0, z1, o), m, to); }
  turn(steps: P[], m: Material | Material[], to?: Group, bevel?: number) { return this.mesh(turned(steps, bevel), m, to); }

  /** Pressed ruby bearing with an oil sink. `up` = polished side faces the bridge side. */
  jewel([x, y]: Vec2, z0: number, z1: number, r: number, up = true, hole = 0.13) {
    const s = this.shaft([x, y]);
    const sink = r * 0.55, d = Math.min(0.14, (z1 - z0) * 0.45);
    const pr: P[] = up
      ? [[hole, z0], [r, z0], [r, z1 - 0.05], [r - 0.05, z1], [sink, z1], [sink * 0.75, z1 - d * 0.6], [hole, z1 - d], [hole, z0]]
      : [[hole, z0 + d], [sink * 0.75, z0 + d * 0.6], [sink, z0], [r - 0.05, z0], [r, z0 + 0.05], [r, z1], [hole, z1], [hole, z0 + d]];
    this.mesh(lathe(pr, 40), this.M.ruby, s);
    return s;
  }

  /** Slotted cheese-head screw. `seat` is the height of the underside of the head. */
  screw([x, y]: Vec2, seat: number, { r = 1.02, h = 0.5, up = true, mat = this.M.blued as Material, shank = 1.4, slot = 0.16 } = {}) {
    const g = new Group(); g.position.set(x, y, 0);
    const inner = new Group(); g.add(inner);
    const s = up ? 1 : -1;
    const half = cut(circle(0, 0, r, 56), rect(-r * 2, -slot, r * 2, slot));
    const a = seat + s * h * 0.45, b = seat + s * h;
    const M = slots(mat);
    if (up) {
      this.solid(disc(0, 0, r, 56), seat, a, M, { top: 0 }, inner);
      this.solid(half, a, b, M, { top: 0.07 }, inner);
      this.turn([[r * 0.45, seat - shank], [r * 0.45, seat]], this.M.steel, inner);
    } else {
      this.solid(disc(0, 0, r, 56), a, seat, M, { top: 0 }, inner);
      this.solid(half, b, a, M, { top: 0, bottom: 0.07 }, inner);
      this.turn([[r * 0.45, seat], [r * 0.45, seat + shank]], this.M.steel, inner);
    }
    inner.rotation.z = (x * 1.7 + y * 2.3) % 3;
    this.object.add(g);
    this.screws.push({ object: g, axis: s as 1 | -1, seat });
    return g;
  }
}

export { region };
