import { Group, Mesh, type Material, MeshBasicMaterial } from 'three';
import { describe, expect, it } from 'vitest';
import { circle, cut, rect } from '../src/geo/poly';
import { extrude, lathe, pack, signedVolume } from '../src/geo/solid';
import { boxesOf, fuse } from '../src/render/fuse';

describe('solids that move together', () => {
  const [a, b, glass] = [new MeshBasicMaterial(), new MeshBasicMaterial(), new MeshBasicMaterial({ transparent: true })];
  const solid = (m: Material | Material[], x = 0) => { const g = extrude(cut(rect(x, 0, x + 4, 4), circle(x + 2, 2, 1)), 0, 1), o = new Mesh(g, pack(g, m)); o.castShadow = o.receiveShadow = true; return o; };
  it('become one mesh and keep every triangle, material and box', () => {
    const g = new Group(), arm = new Group(), parts = [solid([a, a, b, b]), solid(b, 6), solid(a, 12)], ring = new Mesh(lathe([[1, 0], [2, 0], [2, 1], [1, 1], [1, 0]]), b); ring.castShadow = ring.receiveShadow = true;
    const volume = [...parts, ring].reduce((t, m) => t + signedVolume(m.geometry), 0), window = solid(glass), alone = solid(a); g.add(...parts, ring, window, arm); arm.add(alone);
    fuse(g);
    expect(g.children).toHaveLength(3); expect(g.children).toContain(window); expect(arm.children).toEqual([alone]);
    const one = g.children.at(-1) as Mesh; expect(one.material).toEqual([a, b]); expect(one.geometry.groups).toHaveLength(2);
    expect(signedVolume(one.geometry)).toBeCloseTo(volume, 6); expect(boxesOf(one)).toHaveLength(4); expect(boxesOf(one)[1]!.min.x).toBeCloseTo(6, 6);
  });
  it('leaves moved solids alone', () => {
    const g = new Group(), m = solid(a); m.position.x = 1; g.add(m, solid(a)); fuse(g); expect(g.children).toHaveLength(2);
  });
});
