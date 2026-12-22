import { CylinderGeometry, Group, Mesh, MeshPhysicalMaterial, PlaneGeometry, Vector2 } from 'three';
import { rect, region, round, type P } from '../geo/poly';
import { extrude, lathe } from '../geo/solid';
import type { Materials } from './materials';
import { slots } from './materials';
import { matNormal, tile, woodMaps } from './textures';

export const MAT_TOP = -11.5;

/** Bench, rubber mat, case holder and a few hand tools. Built once, y up. */
export function workshop(M: Materials) {
  const g = new Group();
  const add = (m: Mesh, cast = true) => { m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const wood = woodMaps();
  const bench = add(new Mesh(new PlaneGeometry(1500, 1500), new MeshPhysicalMaterial({
    map: repeat(wood.color, 3.2), normalMap: repeat(wood.normal, 3.2), normalScale: new Vector2(0.7, 0.7), roughness: 0.48, clearcoat: 0.12, clearcoatRoughness: 0.45,
  })), false);
  bench.rotation.x = -Math.PI / 2; bench.position.y = MAT_TOP - 3;

  const flat = (o: Mesh, y: number) => { o.rotation.x = -Math.PI / 2; o.position.y = y; return add(o); };
  const rubber = new MeshPhysicalMaterial({ color: 0x24312e, roughness: 0.9, normalMap: tile(matNormal(), 22), normalScale: new Vector2(0.5, 0.5) });
  flat(new Mesh(extrude(region(round(rect(-118, -84, 118, 84), 7)), 0, 3, { top: 0.8 }), slots(rubber)), MAT_TOP - 3);

  // Case holder: a turned grey delrin ring with a soft lip.
  const delrin = new MeshPhysicalMaterial({ color: 0x141618, roughness: 0.72 });
  const holder = new Mesh(lathe([[13.2, 0], [27, 0], [27.8, 0.8], [27.8, 3.6], [27, 4.4], [18.6, 5.4], [17.6, 5.4], [13.2, 4.2], [13.2, 0]], 120, 0.3), delrin);
  holder.rotation.x = -Math.PI / 2; holder.position.y = MAT_TOP; add(holder);

  // Screwdrivers with coloured collars.
  [0xb3202c, 0xd9a21b, 0x2d62a8].forEach((c, i) => {
    const d = new Group();
    const part = (pr: P[], m: MeshPhysicalMaterial) => { const o = new Mesh(lathe(pr, 40), m); o.castShadow = o.receiveShadow = true; d.add(o); };
    part([[0, 0], [0.55, 0], [0.55, 16], [0, 16]], M.steelPolished);
    part([[0, 15], [1.6, 16], [2.4, 19], [2.4, 26], [0, 26]], M.casePolished);
    part([[0, 26], [2.5, 26], [2.5, 30], [0, 30]], new MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.5 }));
    part([[0, 30], [2.4, 30], [2.1, 34], [2.4, 38], [2.4, 74], [2, 76], [0, 76]], M.caseBrushed);
    part([[0, 76.4], [3.1, 76.4], [3.3, 77], [3.3, 79.4], [2.9, 80], [0, 80.2]], M.casePolished);
    d.rotation.set(0, Math.PI * 0.93 - i * 0.05, 0); d.position.set(57 + i * 10, MAT_TOP + 3.3, 46 - i * 3); g.add(d);
  });

  // Tweezers: two tapered leaves meeting at the back.
  const leaf = extrude(region(round([[0, -2.6], [60, -4.3], [112, -3.4], [112, 3.4], [60, 4.3], [0, 2.6], [-14, 0.45], [-22, 0.12], [-22, -0.12], [-14, -0.45]], [0, 8, 1.5, 1.5, 8, 0, 6, 0, 0, 6])), 0, 1, { top: 0.25, bottom: 0.1 });
  const tw = new Group();
  for (const s of [1, -1]) { const o = new Mesh(leaf, slots(M.caseBrushed, M.caseBrushed, M.casePolished, M.casePolished)); o.castShadow = o.receiveShadow = true; o.rotation.x = -Math.PI / 2; o.rotation.y = s * 0.018; o.position.y = s > 0 ? 3.4 : 0.4; tw.add(o); }
  tw.position.set(-47, MAT_TOP + 0.3, -46); tw.rotation.y = -Math.PI / 2 - 0.07; // clear of the bracelet
  g.add(tw);

  // Loupe standing on the mat.
  const l = new Group(); l.position.set(-82, MAT_TOP, 34); g.add(l);
  const black = new MeshPhysicalMaterial({ color: 0x0f1011, roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const lp = new Mesh(lathe([[9.6, 0], [11.2, 0], [11.6, 1], [11.6, 8], [14.6, 21], [15.4, 22], [15.4, 24.5], [14.6, 25], [13.4, 25], [13.2, 21], [10, 7], [9.6, 0]], 80, 0.4), black);
  const ring = new Mesh(lathe([[11.6, 2], [12.1, 2.2], [12.1, 5], [11.6, 5.2], [11.6, 2]], 80), M.casePolished);
  for (const o of [lp, ring]) { o.rotation.x = -Math.PI / 2; o.castShadow = o.receiveShadow = true; l.add(o); }
  const lens = new Mesh(new CylinderGeometry(9.7, 9.7, 1, 48), M.glass); lens.position.y = 3; l.add(lens);

  // Small oil cups.
  [0xb03030, 0x3a7a4a, 0xc9a23a].forEach((c, i) => {
    const cup = new Mesh(lathe([[0, 0], [5.6, 0], [6, 0.5], [6, 4.4], [5.5, 5], [4.6, 5], [3.4, 3.4], [0, 2.8]], 56, 0.5), new MeshPhysicalMaterial({ color: c, roughness: 0.3, clearcoat: 0.8 }));
    cup.rotation.x = -Math.PI / 2; cup.position.set(70 + i * 15, MAT_TOP, -62); add(cup);
  });
  return g;
}
function repeat<T extends { clone(): T; repeat: Vector2; needsUpdate: boolean }>(t: T, n: number) { const c = t.clone(); c.repeat.set(n, n); c.needsUpdate = true; return c; }
