import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three';

/** A flat ribbon wound into a spiral, rebuilt from [radius, angle] pairs when its shape changes. */
export class SpiralRibbon {
  readonly geometry = new BufferGeometry();
  private pos: Float32Array;
  private nor: Float32Array;
  constructor(readonly points: number, readonly thickness: number, readonly z0: number, readonly z1: number) {
    // Four faces (inner, outer, top, bottom), two vertices per point each.
    this.pos = new Float32Array(points * 8 * 3);
    this.nor = new Float32Array(points * 8 * 3);
    const uv = new Float32Array(points * 8 * 2);
    const idx: number[] = [];
    for (let f = 0; f < 4; f++) for (let i = 0; i < points; i++) {
      const v = (f * points + i) * 2;
      uv.set([i * 0.1, 0, i * 0.1, 1], v * 2);
      if (i + 1 < points) {
        const q = [v, v + 1, v + 3, v, v + 3, v + 2];
        idx.push(...(f === 1 || f === 3 ? q.reverse() : q));
      }
    }
    this.geometry.setAttribute('position', new BufferAttribute(this.pos, 3));
    this.geometry.setAttribute('normal', new BufferAttribute(this.nor, 3));
    this.geometry.setAttribute('uv', new BufferAttribute(uv, 2));
    this.geometry.setIndex(idx);
  }
  set(shape: ArrayLike<number>, turn = 0) {
    const { points: n, pos, nor, z0, z1 } = this;
    const h = this.thickness / 2; let far = 0;
    for (let i = 0; i < n; i++) {
      const r = shape[i * 2]!, a = shape[i * 2 + 1]! + turn, c = Math.cos(a), s = Math.sin(a);
      const ri = r - h, ro = r + h; if (ro > far) far = ro;
      const put = (f: number, k: number, rr: number, z: number, nx: number, ny: number, nz: number) => {
        const o = ((f * n + i) * 2 + k) * 3;
        pos[o] = rr * c; pos[o + 1] = rr * s; pos[o + 2] = z; nor[o] = nx; nor[o + 1] = ny; nor[o + 2] = nz;
      };
      put(0, 0, ri, z0, -c, -s, 0); put(0, 1, ri, z1, -c, -s, 0);
      put(1, 0, ro, z0, c, s, 0); put(1, 1, ro, z1, c, s, 0);
      put(2, 0, ri, z1, 0, 0, 1); put(2, 1, ro, z1, 0, 0, 1);
      put(3, 0, ri, z0, 0, 0, -1); put(3, 1, ro, z0, 0, 0, -1);
    }
    this.geometry.attributes.position!.needsUpdate = true;
    this.geometry.attributes.normal!.needsUpdate = true;
    (this.geometry.boundingSphere ??= new Sphere(new Vector3(0, 0, (z0 + z1) / 2))).radius = Math.hypot(far, (z1 - z0) / 2);
  }
}
