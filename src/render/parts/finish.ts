import { Matrix4, Mesh, MeshPhysicalMaterial, PlaneGeometry, type Group, type Material } from 'three';
import { DEG, TAU } from '../../sim/constants';
import { circle, cut, rect, region, rotate, round, union, type P, type Region, type Ring } from '../../geo/poly';
import { faceted, lathe } from '../../geo/solid';
import { slots } from '../materials';
import { canvasTexture } from '../textures';
import { DOWN, Part, UP, type Ctx } from './common';

const SUB_R = 4.35;
const FONT = '"Archivo Variable", Arial, sans-serif';
/** Dial angle (clockwise from 12) to the movement frame: 12 is +x and 3 is +y. */
const at = (deg: number, r: number): P => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];
const number = (n: number) => n.toLocaleString('tr-TR');

/** Flat print seen from the dial side. `px` = pixels per mm. */
export function print(w: number, h: number, px: number, dialSide: boolean, draw: (g: CanvasRenderingContext2D) => void, metal = false) {
  const t = canvasTexture(Math.round(w * px), Math.round(h * px), (g) => { g.scale(px, px); g.translate(w / 2, h / 2); draw(g); });
  const m = new Mesh(new PlaneGeometry(w, h), new MeshPhysicalMaterial({ map: t, transparent: true, roughness: metal ? 0.3 : 0.6, metalness: metal ? 0.6 : 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  if (dialSide) m.applyMatrix4(new Matrix4().set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1));
  m.receiveShadow = true; m.userData.print = true;
  return m;
}

export function dial(x: Ctx) {
  const { M, Z } = x, look = x.L.dial, z = Z.dial, S = x.at('fourth'), date = !!x.c.part.dateRing;
  const small = Math.hypot(...S) > 1, subHour = small ? (Math.round(Math.atan2(S[1], S[0]) / (30 * DEG)) + 12) % 12 : -1;
  const p = new Part('dial', x, [0, 0], DOWN, z);
  const face = M.dials[look.face], centre = circle(0, 0, 1.3, 40), ink = look.ink;
  const window: Ring[] = date ? [round([[-1.28, 13.5], [1.28, 13.5], [1.28, 16.45], [-1.28, 16.45]], 0.12)] : [];
  const low = date ? Z.dialBack : z + 0.19;
  p.solid(cut(circle(0, 0, 18.1, 240), centre, ...window, ...(small ? [circle(S[0], S[1], SUB_R, 120)] : [])), z, low, slots(M.rhodium, face.main, date ? face.main : M.steelPolished, M.rhodium), { top: 0, bottom: date ? 0.02 : 0.05 });
  if (small) {
    p.solid(cut(circle(0, 0, 18.0, 160), centre, circle(S[0], S[1], 0.4, 24)), z + 0.19, Z.dialBack, slots(M.rhodium, face.main), { top: 0 });
    const sub = p.shaft(S);
    p.solid(cut(circle(0, 0, SUB_R + 0.02, 120), circle(0, 0, 0.4, 24)), z + 0.16, z + 0.2, slots(face.sub), { top: 0 }, sub);
    p.mesh(lathe([[SUB_R - 0.02, z - 0.03], [SUB_R + 0.16, z - 0.03], [SUB_R + 0.2, z], [SUB_R - 0.02, z + 0.15], [SUB_R - 0.02, z - 0.03]], 120), look.face === 'enamel' ? face.main : M.steelPolished, sub);
  }
  if (date) {
    // Polished frame around the date.
    p.solid(cut(round([[-1.62, 13.16], [1.62, 13.16], [1.62, 16.79], [-1.62, 16.79]], 0.2), ...window), z - 0.12, z + 0.01, slots(M.casePolished), { top: 0, bottom: 0.08 });
  }

  // Applied markers; those next to the small seconds are cut short, the one at the date window is left out.
  const start = (h: number, r0: number) => (h === subHour ? Math.hypot(...S) + SUB_R + 0.4 : r0);
  const bars = (h: number, off: number, r0: number, r1: number, w: number, lume = false) => {
    const g = p.shaft([0, 0]); g.rotation.z = h * 30 * DEG;
    const s = p.shaft([0, off], g);
    if (!lume) { p.mesh(faceted([[r0, 0.02], [r0 + 0.3, w], [r1 - 0.3, w], [r1, 0.02]], z + 0.02, 0.14, 0.36), slots(M.casePolished), s); return; }
    p.solid(cut(rect(r0, -w, r1, w), rect(r0 + 0.16, -w + 0.16, r1 - 0.16, w - 0.16)), z - 0.26, z + 0.01, slots(M.casePolished), { top: 0, bottom: 0.05 }, s);
    p.solid(region(rect(r0 + 0.15, -w + 0.15, r1 - 0.15, w - 0.15)), z - 0.2, z + 0.01, slots(M.lume), { top: 0 }, s);
  };
  for (let h = 0; h < 12; h++) {
    const long = h % 3 === 0;
    if (look.markers === 'baton') for (const off of h === 0 ? [-0.62, 0.62] : [0]) bars(h, off, start(h, long ? 12.1 : 12.9), 16.1, 0.42);
    if (look.markers === 'thin') for (const off of h === 0 ? [-0.36, 0.36] : [0]) bars(h, off, start(h, long ? 11.6 : 12.6), 16.3, 0.2);
    if (look.markers === 'lume' && h !== 3) for (const off of h === 0 ? [-0.72, 0.72] : [0]) bars(h, off, long ? 11.7 : 12.7, 15.9, 0.52, true);
  }

  const art = print(36, 36, 56, true, (g) => {
    g.strokeStyle = g.fillStyle = ink; g.lineCap = 'butt'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const ticks = look.markers === 'arabic' ? 60 : look.markers === 'thin' ? 60 : 300, each = ticks / 60;
    for (let i = 0; i < ticks; i++) {
      const five = i % (5 * each) === 0, min = i % each === 0;
      g.save(); g.rotate((i / ticks) * TAU);
      if (look.markers === 'arabic') { g.lineWidth = five ? 0.3 : 0.09; g.beginPath(); g.moveTo(0, -17.3); g.lineTo(0, -16.5); g.stroke(); }
      else { g.lineWidth = five ? 0.16 : min ? (look.markers === 'thin' ? 0.07 : 0.1) : 0.045; g.beginPath(); g.moveTo(0, -17.35); g.lineTo(0, five ? -16.45 : min ? -16.65 : -16.95); g.stroke(); }
      g.restore();
    }
    if (look.markers === 'arabic') {
      // Railway minute track and painted numerals.
      g.lineWidth = 0.07; for (const r of [17.3, 16.5]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      g.font = `500 4.1px ${FONT}`;
      for (let h = 1; h <= 12; h++) { if (h === subHour) continue; const a = h * 30 * DEG; g.fillText(String(h), 13.35 * Math.sin(a), -13.35 * Math.cos(a) + 0.22); }
    }
    const thin = look.markers === 'thin';
    g.font = `${thin ? 500 : 600} ${thin ? 1.15 : 1.36}px ${FONT}`; g.letterSpacing = thin ? '0.6px' : '0.42px'; g.fillText('SAAT ATÖLYESİ', 0.2, -7.4);
    g.font = `400 0.82px ${FONT}`; g.letterSpacing = '0.26px';
    // Small seconds at 6 take the lower half, so the lines go to its side of the centre.
    const top = subHour === 6 ? -5.6 : 7.2;
    look.lines.forEach((t, i) => g.fillText(t, 0.1, top + i * 1.3));
  });
  art.position.z = z - 0.004; p.object.add(art);
  if (small) {
    const art2 = print(9, 9, 110, true, (g) => {
      g.strokeStyle = g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * TAU); g.lineWidth = i % 5 ? 0.045 : 0.09; g.beginPath(); g.moveTo(0, -4.05); g.lineTo(0, i % 5 ? -3.7 : -3.45); g.stroke(); g.restore(); }
      g.font = `500 0.85px ${FONT}`;
      for (const n of [60, 15, 30, 45]) { const a = (n / 60) * TAU; g.fillText(String(n), 2.75 * Math.sin(a), -2.75 * Math.cos(a) + 0.04); }
    });
    art2.position.set(S[0], S[1], z + 0.154); p.object.add(art2);
  }
  // Feet that lock into the plate.
  const feet: P[] = date ? [at(228, 17.75), at(48, 17.75)] : [[-11.1, -10.6], [11.1, 10.2]];
  for (const q of feet) p.turn([[date ? 0.25 : 0.4, Z.dialBack], [date ? 0.25 : 0.4, date ? -0.9 : 0.6]], M.gilt, p.shaft(q));
  return p;
}

/** Hand from two mirrored facets meeting in a ridge, on a turned hub. */
function hand(p: Part, z: number, tail: P[], blade: P[], bore: number, hub: number, to: Group, metal: Material = p.M.casePolished) {
  const M = slots(metal);
  if (tail.length) p.mesh(faceted(tail, z + 0.14, 0.04, 0.14), M, to);
  p.mesh(faceted(blade, z + 0.14, 0.04, 0.14), M, to);
  p.solid(cut(circle(0, 0, hub, 64), circle(0, 0, bore, 32)), z - 0.04, z + 0.14, M, { top: 0, bottom: 0.05 }, to);
}
/** Flat hand cut from sheet, with an optional luminous insert. */
function flatHand(p: Part, z: number, shape: Region, lume: Ring | null, bore: number, to: Group, metal: Material) {
  p.solid(cut(shape, circle(0, 0, bore, 32), ...(lume ? [lume] : [])), z, z + 0.14, slots(metal), { top: 0, bottom: 0.05 }, to);
  if (lume) p.solid(region(lume), z + 0.03, z + 0.12, slots(p.M.lume), { top: 0 }, to);
}
/** Leaf-shaped outline from hub to tip. */
const leaf = (len: number, w: number): Ring => { const top: P[] = Array.from({ length: 25 }, (_, i) => { const t = i / 24; return [0.8 + (len - 0.8) * t, w * (0.32 + 0.68 * Math.sin(Math.PI * Math.min(1, t * 1.5 + 0.02) ** 0.9)) * (1 - t ** 2.2) + 0.03] as P; }); return [...top.map(([a, b]) => [a, -b] as P), ...top.reverse()]; };

function mainHand(x: Ctx, id: 'hourHand' | 'minuteHand') {
  const { M, Z } = x, hour = id === 'hourHand', z = hour ? Z.hour : Z.minute, style = x.L.dial.hands;
  const p = new Part(id, x, [0, 0], DOWN, z), g = p.shaft([0, 0]);
  const through = !hour && !!x.c.spec.automatic; // the seconds arbor passes through the minute hand
  const bore = hour ? 1.0 : through ? 0.45 : 0.3;
  if (style === 'dauphine') hand(p, z, hour ? [[-3.2, 0.5], [-1.2, 0.72]] : [[-4, 0.42], [-0.9, 0.6]], hour ? [[1.2, 1.05], [10.3, 0.12], [10.7, 0]] : [[0.9, 0.85], [15.4, 0.09], [15.9, 0]], bore, hour ? 1.6 : 1.2, g);
  if (style === 'slim') hand(p, z, hour ? [[-2.6, 0.2], [-1, 0.26]] : [[-3.6, 0.17], [-0.8, 0.24]], hour ? [[1, 0.3], [10.6, 0.17], [10.9, 0]] : [[0.8, 0.27], [15.7, 0.1], [16, 0]], bore, hour ? 1.35 : 1.0, g);
  if (style === 'leaf') flatHand(p, z, union(leaf(hour ? 10.4 : 15.9, hour ? 0.95 : 0.7), circle(0, 0, hour ? 1.65 : 1.25, 64), rect(hour ? -2.6 : -3.4, -0.14, 0, 0.14)), null, bore, g, M.blued);
  if (style === 'lume') {
    const len = hour ? 10.4 : 15.6, w = hour ? 0.72 : 0.56;
    const body = round([[0.6, -0.3], [2.4, -w], [len - 1.1, -w], [len, 0], [len - 1.1, w], [2.4, w], [0.6, 0.3]], 0.08);
    const glow = round([[2.9, -w + 0.2], [len - 1.25, -w + 0.2], [len - 0.45, 0], [len - 1.25, w - 0.2], [2.9, w - 0.2]], 0.05);
    flatHand(p, z, union(body, circle(0, 0, hour ? 1.6 : 1.25, 64), rect(-2.4, -0.3, 0, 0.3)), glow, bore, g, M.casePolished);
  }
  if (!hour && !through) p.turn([[0.5, z - 0.08], [0.7, z]], style === 'leaf' ? M.blued : M.casePolished, g, 0.05);
  p.update = (a) => { g.rotation.z = hour ? a.hour : a.cannon; };
  return p;
}
export const hourHand = (x: Ctx) => mainHand(x, 'hourHand');
export const minuteHand = (x: Ctx) => mainHand(x, 'minuteHand');

export function secondHand(x: Ctx) {
  const { M } = x, S = x.at('fourth'), z = x.Z.second, metal = x.L.dial.hands === 'leaf' ? M.blued : M.casePolished;
  const p = new Part('secondHand', x, S, DOWN, z);
  const g = p.shaft(S);
  if (Math.hypot(...S) < 1) {
    const w = 0.07;
    p.solid(cut(union([[-5.2, -0.13], [0, -0.11], [16.2, -w / 2], [16.2, w / 2], [0, 0.11], [-5.2, 0.13]], round(rect(-5.6, -0.34, -3.2, 0.34), 0.3), circle(0, 0, 0.75, 44), circle(12.4, 0, 0.42, 36)), circle(12.4, 0, 0.27, 28)), z, z + 0.12, slots(metal), { top: 0, bottom: 0.03 }, g);
    p.solid(region(circle(12.4, 0, 0.28, 28)), z + 0.02, z + 0.1, slots(M.lume), { top: 0 }, g);
    p.turn([[0.3, z - 0.1], [0.44, z]], metal, g, 0.04);
  } else {
    p.solid(cut(union([[-1.35, -0.14], [0, -0.1], [3.75, -0.035], [3.75, 0.035], [0, 0.1], [-1.35, 0.14]], circle(0, 0, 0.4, 32)), circle(0, 0, 0.09, 20)), z, z + 0.12, slots(metal), { top: 0, bottom: 0.03 }, g);
    p.turn([[0.16, z - 0.05], [0.24, z]], metal, g, 0.03);
  }
  p.update = (a) => { g.rotation.z = a.fourth; };
  return p;
}

export function crystal(x: Ctx) {
  const { M } = x;
  const p = new Part('crystal', x, [0, 0], DOWN, -3 + x.Z.front), in3 = p.shaft([0, 0]); in3.position.z = x.Z.front;
  p.mesh(lathe([[18.42, -1.0], [18.42, -1.95], [20.6, -1.95], [20.95, -2.15], [20.7, -2.75], [19.2, -3.45], [18.1, -3.6], [17.5, -3.5], [17.45, -3.3], [17.45, -2.5], [18.0, -1.0], [18.42, -1.0]].reverse() as P[], 200, 0.45), M.casePolished, in3);
  const top: P[] = Array.from({ length: 13 }, (_, i) => { const r = (17.5 * (12 - i)) / 12; return [r, -3.35 - 0.55 * (1 - (r / 17.5) ** 2)]; });
  const g = p.mesh(lathe([...top.reverse(), [17.5, -2.7], [0, -2.75]], 96, 0.4), M.glass, in3);
  g.castShadow = false; g.receiveShadow = false; g.renderOrder = 5;
  return p;
}
export function caseBack(x: Ctx) {
  const { M } = x;
  const p = new Part('caseBack', x, [0, 0], UP, 5 + x.Z.back), up = p.shaft([0, 0]), S = x.c.spec; up.position.z = x.Z.back;
  const notches = Array.from({ length: 6 }, (_, i) => rotate(rect(18.9, -0.9, 23, 0.9), (i * TAU) / 6 + 0.26));
  p.solid(cut(circle(0, 0, 20.3, 220), circle(0, 0, 16.4, 200), ...notches), 4.32, 5.45, slots(M.casePolished, M.casePolished, M.casePolished, M.casePolished), { top: 0.4 }, up);
  p.solid(cut(circle(0, 0, 18.4, 200), circle(0, 0, 16.9, 200)), 3.6, 4.32, slots(M.caseBrushed), { top: 0 }, up);
  const art = print(41, 41, 40, false, (g) => {
    g.fillStyle = '#4a4d52'; g.font = '600 0.95px "Archivo Variable", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = `SAAT ATÖLYESİ  ·  KALİBRE ${S.id}  ·  ${S.jewels} TAŞ  ·  ${number(S.beatsPerHour)} V/S  ·  ${S.reserveHours} SAAT  ·  `;
    [...text].forEach((c, i) => { g.save(); g.rotate((i / text.length) * TAU); g.fillText(c, 0, -17.55); g.restore(); });
  }, true);
  art.position.z = 5.455; up.add(art);
  const g = p.mesh(lathe([[0, 4.75], [16.4, 4.75], [16.4, 5.3], [16.2, 5.4], [0, 5.4]], 96), M.glass, up);
  g.castShadow = false; g.receiveShadow = false; g.renderOrder = 5;
  return p;
}

/** Engraved, gold-filled lettering for the barrel bridge. */
export function bridgeEngraving(x: Ctx) {
  const e = x.L.engraving, z = x.c.spec.automatic ? x.Z.square[0] + 0.19 : x.Z.bridge;
  const m = print(12, 6, 90, false, (g) => {
    g.fillStyle = '#7d5a1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `600 1.0px ${FONT}`; g.letterSpacing = '0.2px';
    g.fillText(e.lines[0], 0, -0.8); g.fillText(e.lines[1], 0, 0.75);
  }, true);
  m.position.set(...(e.at as P), z + 0.004); m.rotation.z = e.turn; m.scale.setScalar(e.size ?? 1);
  return m;
}
