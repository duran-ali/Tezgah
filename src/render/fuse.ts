import { Box3, BufferAttribute, BufferGeometry, InstancedMesh, Mesh, type Group, type Material, type Object3D } from 'three';

/** Solids that never move against each other become one mesh, with one group per material: the picture is the same with far fewer draw calls. */
export function fuse(root: Object3D) {
  const groups: Object3D[] = []; root.traverse((o) => { if (!(o instanceof Mesh)) groups.push(o); });
  for (const g of groups) {
    const still = g.children.filter(fixed); if (still.length < 2) continue;
    const mesh = new Mesh(...join(still)); mesh.castShadow = mesh.receiveShadow = true;
    // The exploded view needs to know the solids one by one.
    mesh.userData.boxes = still.map((m) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox!.clone(); });
    for (const m of still) { m.removeFromParent(); m.geometry.dispose(); }
    (g as Group).add(mesh);
  }
}
/** The boxes of the solids a mesh was made of. */
export function boxesOf(m: Mesh): Box3[] {
  if (m.userData.boxes) return m.userData.boxes as Box3[];
  m.geometry.computeBoundingBox(); return [m.geometry.boundingBox!];
}

/** Not a spring that changes its shape, a print, glass, or something with a place of its own. */
function fixed(o: Object3D): o is Mesh {
  if (!(o instanceof Mesh) || o instanceof InstancedMesh || o.children.length || !o.geometry.index || !o.frustumCulled || !o.visible || !o.castShadow || !o.receiveShadow || o.userData.print) return false;
  return !list(o).some((m) => m.transparent) && o.position.lengthSq() === 0 && o.quaternion.w === 1 && o.scale.x === 1 && o.scale.y === 1 && o.scale.z === 1;
}
const list = (m: Mesh) => (Array.isArray(m.material) ? m.material : [m.material]) as Material[];

function join(all: Mesh[]): [BufferGeometry, Material | Material[]] {
  const geo = new BufferGeometry(), count = all.reduce((t, m) => t + m.geometry.getAttribute('position').count, 0), pieces = new Map<Material, number[]>();
  for (const [name, n] of [['position', 3], ['normal', 3], ['uv', 2]] as const) {
    const out = new Float32Array(count * n); let at = 0;
    for (const m of all) { const a = m.geometry.getAttribute(name).array; out.set(a, at); at += a.length; }
    geo.setAttribute(name, new BufferAttribute(out, n));
  }
  let first = 0, total = 0;
  for (const m of all) {
    const index = m.geometry.index!, mats = list(m);
    for (const g of m.geometry.groups.length ? m.geometry.groups : [{ start: 0, count: index.count, materialIndex: 0 }]) {
      const mat = mats.length > 1 ? mats[g.materialIndex ?? 0]! : mats[0]!; let to = pieces.get(mat); if (!to) pieces.set(mat, (to = []));
      for (let i = g.start; i < g.start + g.count; i++) to.push(index.getX(i) + first);
      total += g.count;
    }
    first += m.geometry.getAttribute('position').count;
  }
  const index = count > 65535 ? new Uint32Array(total) : new Uint16Array(total); let start = 0, k = 0;
  for (const to of pieces.values()) { index.set(to, start); if (pieces.size > 1) geo.addGroup(start, to.length, k++); start += to.length; }
  geo.setIndex(new BufferAttribute(index, 1));
  const mats = [...pieces.keys()]; return [geo, mats.length > 1 ? mats : mats[0]!];
}
