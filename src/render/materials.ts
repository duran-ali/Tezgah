import { DoubleSide, MeshPhysicalMaterial, Vector2, type Material, type MeshPhysicalMaterialParameters } from 'three';
import { brushedNormal, centred, circularMaps, genevaNormal, perlageMaps, sunrayMaps, tile } from './textures';

const metal = (color: number, roughness: number, extra: MeshPhysicalMaterialParameters = {}) =>
  new MeshPhysicalMaterial({ color, metalness: 1, roughness, ...extra });

export type Mats = Material[];
/** Slots: top cap, bottom cap, bevel, wall. */
export const slots = (top: Material, bottom = top, bevel = top, wall = bevel): Mats => [top, bottom, bevel, wall];

export function createMaterials() {
  const geneva = genevaNormal(), perl = perlageMaps(), circ = circularMaps(), sun = sunrayMaps(), brush = brushedNormal();
  const RH = 0xd3d4d6, GILT = 0xe2b25c, STEEL = 0xc3c6cb;

  const rhodium = metal(RH, 0.3, { normalMap: tile(brush, 6, 3), normalScale: new Vector2(0.5, 0.5) });
  const polished = metal(0xf0f1f3, 0.07);
  const stripes = metal(RH, 0.24, { normalMap: tile(geneva, 2.5, 7, 0.0), normalScale: new Vector2(1, 1) });
  const perlage = metal(0xbfc1c4, 0.34, { normalMap: tile(perl.normal, 4.4), normalScale: new Vector2(0.7, 0.7), anisotropy: 0.55, anisotropyMap: tile(perl.aniso, 4.4) });
  const steel = metal(STEEL, 0.2, { normalMap: tile(brush, 4, 2), normalScale: new Vector2(0.4, 0.4) });
  const steelPolished = metal(0xd8dbdf, 0.08);
  const darkSteel = metal(0x8c9096, 0.28);
  const blued = metal(0x1f3d9e, 0.2, { anisotropy: 0.3 });
  const gilt = metal(GILT, 0.22);
  const giltPolished = metal(0xecc06a, 0.1);

  // Wheels of one size share a material, also between watches.
  const wheels = new Map<string, MeshPhysicalMaterial>();
  const grained = (color: number, r: number, roughness = 0.26, anisotropy = 0.7) => {
    const key = [color, r, roughness, anisotropy].join(); let m = wheels.get(key);
    if (!m) wheels.set(key, (m = metal(color, roughness, { normalMap: centred(circ.normal, r), anisotropy, anisotropyMap: centred(circ.aniso, r) })));
    return m;
  };

  const sunray = (color: number, metalness: number, roughness: number) => new MeshPhysicalMaterial({ color, metalness, roughness, normalMap: centred(sun.normal, 18.2), anisotropy: 0.85, anisotropyMap: centred(sun.aniso, 18.2), clearcoat: 0.2, clearcoatRoughness: 0.04 });
  const azure = (color: number, metalness: number, roughness: number) => new MeshPhysicalMaterial({ color, metalness, roughness, normalMap: centred(circ.normal, 4.4), normalScale: new Vector2(2.4, 2.4), anisotropy: 0.6, anisotropyMap: centred(circ.aniso, 4.4), clearcoat: 0.7, clearcoatRoughness: 0.05 });

  const dark = (m: MeshPhysicalMaterial) => { m.envMapIntensity = 0.3; m.specularIntensity = 0.14; m.specularColor.set(0xb4c4ff); m.clearcoat *= 0.4; return m; };

  const black = (m: MeshPhysicalMaterial) => { dark(m).envMapIntensity = 0.12; m.clearcoat = 0; return m; };

  return {
    rhodium, polished, stripes, perlage, steel, steelPolished, darkSteel, blued, gilt, giltPolished, grained,
    giltGrained: (r: number) => grained(GILT, r),
    steelGrained: (r: number) => grained(0xd0d2d6, r, 0.24, 0.8),
    spring: metal(0xb7c4d6, 0.22, { side: DoubleSide }),
    hairspring: metal(0x7d93c8, 0.25, { side: DoubleSide }),
    ruby: new MeshPhysicalMaterial({ color: 0x8f0020, roughness: 0.05, metalness: 0, ior: 1.6, envMapIntensity: 0.75, specularIntensity: 0.6, emissive: 0x50000f, emissiveIntensity: 0.5 }),
    hole: new MeshPhysicalMaterial({ color: 0x050506, roughness: 0.6 }),
    dials: {
      blue: {
        main: sunray(0x0c2350, 0.9, 0.36),
        sub: azure(0x0a1b3e, 0.85, 0.3),
      },
      silver: { main: sunray(0xd9dbdc, 0.75, 0.42), sub: azure(0xc9cbcd, 0.75, 0.34) },
      green: { main: sunray(0x0a3d2c, 0.88, 0.36), sub: azure(0x08301f, 0.85, 0.32) },
      burgundy: { main: sunray(0x52060f, 0.88, 0.36), sub: azure(0x3b040b, 0.85, 0.32) },
      salmon: { main: sunray(0xd98f6e, 0.78, 0.42), sub: azure(0xc67d5e, 0.78, 0.34) },
      black: { main: dark(sunray(0x08090b, 0.3, 0.42)), sub: dark(azure(0x08090b, 0.3, 0.36)) },
      // Matt silver-white with black counters.
      opaline: { main: new MeshPhysicalMaterial({ color: 0xdedcd5, metalness: 0.25, roughness: 0.55, envMapIntensity: 0.85 }), sub: black(azure(0x050607, 0, 0.42)) },
      // Fired enamel: white, glassy, no metal under the surface.
      enamel: {
        main: new MeshPhysicalMaterial({ color: 0xe9e6dc, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.62 }),
        sub: new MeshPhysicalMaterial({ color: 0xe4e1d6, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.6 }),
      },
    },
    dateRing: new MeshPhysicalMaterial({ color: 0xe8e8e4, roughness: 0.55, envMapIntensity: 0.7 }),
    steelBrushed: metal(0xc9ccd0, 0.27, { normalMap: tile(brush, 3, 2), normalScale: new Vector2(0.6, 0.6) }),
    orange: new MeshPhysicalMaterial({ color: 0xe2570f, roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.1, envMapIntensity: 0.7 }),
    red: new MeshPhysicalMaterial({ color: 0x8c0207, roughness: 0.6, envMapIntensity: 0.35, specularIntensity: 0.3 }),
    white: new MeshPhysicalMaterial({ color: 0xe9e9e4, roughness: 0.45, clearcoat: 0.3 }),
    lume: new MeshPhysicalMaterial({ color: 0xe9ecdf, roughness: 0.7 }),
    caseBrushed: metal(0xc6c8cb, 0.3, { normalMap: tile(brush, 14, 5), normalScale: new Vector2(0.9, 0.9) }),
    linkBrushed: metal(0xc6c8cb, 0.28, { normalMap: tile(brush, 14, 5, Math.PI / 2), normalScale: new Vector2(0.9, 0.9) }),
    casePolished: metal(0xe3e5e8, 0.06),
    glass: new MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.045, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.77, depthWrite: false, envMapIntensity: 0.55 }),
    ghost: new MeshPhysicalMaterial({ color: 0xbfd6e2, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.055, depthWrite: false }),
  };
}
export type Materials = ReturnType<typeof createMaterials>;
