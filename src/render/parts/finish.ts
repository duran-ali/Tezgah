import { Group, Matrix4, Mesh, MeshPhysicalMaterial, PlaneGeometry } from 'three';
import { AXES, DEG, TAU } from '../../sim/constants';
import { circle, cut, rect, rotate, union, type P } from '../../geo/poly';
import { faceted, lathe } from '../../geo/solid';
import { slots, type Materials } from '../materials';
import { canvasTexture } from '../textures';
import { DOWN, Part, UP, Z } from './common';

const S = AXES.fourth;
const SUB_R = 4.35;
/** Dial angle (clockwise from 12) to the movement frame: 12 is +x and 3 is +y. */
const at = (deg: number, r: number): P => [r * Math.cos(deg * DEG), r * Math.sin(deg * DEG)];

/** Flat print seen from the dial side. `px` = pixels per mm. */
export function print(w: number, h: number, px: number, dialSide: boolean, draw: (g: CanvasRenderingContext2D) => void, metal = false) {
  const t = canvasTexture(Math.round(w * px), Math.round(h * px), (g) => { g.scale(px, px); g.translate(w / 2, h / 2); draw(g); });
  const m = new Mesh(new PlaneGeometry(w, h), new MeshPhysicalMaterial({ map: t, transparent: true, roughness: metal ? 0.3 : 0.6, metalness: metal ? 0.6 : 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
  if (dialSide) m.applyMatrix4(new Matrix4().set(0, 1, 0, 0, 1, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1));
  m.receiveShadow = true; m.userData.print = true;
  return m;
}

export function dial(M: Materials) {
  const p = new Part('dial', M, [0, 0], DOWN, Z.dial);
  const centre = circle(0, 0, 1.3, 40), sec = circle(S[0], S[1], 0.4, 24);
  p.solid(cut(circle(0, 0, 18.1, 240), centre, circle(S[0], S[1], SUB_R, 120)), Z.dial, -0.76, slots(M.rhodium, M.dial, M.steelPolished, M.rhodium), { top: 0, bottom: 0.05 });
  p.solid(cut(circle(0, 0, 18.0, 160), centre, sec), -0.76, Z.dialBack, slots(M.rhodium, M.dial), { top: 0 });
  const sub = p.shaft(S);
  p.solid(cut(circle(0, 0, SUB_R + 0.02, 120), circle(0, 0, 0.4, 24)), -0.79, -0.75, slots(M.subDial), { top: 0 }, sub);
  p.mesh(lathe([[SUB_R - 0.02, -0.98], [SUB_R + 0.16, -0.98], [SUB_R + 0.2, -0.95], [SUB_R - 0.02, -0.8], [SUB_R - 0.02, -0.98]], 120), M.steelPolished, sub);
  // Applied batons, double at 12, cut short at 9 for the seconds.
  for (let h = 0; h < 12; h++) {
    const long = h % 3 === 0;
    const [r0, r1] = h === 9 ? [14.75, 16.1] : long ? [12.1, 16.1] : [12.9, 16.1];
    for (const off of h === 0 ? [-0.62, 0.62] : [0]) {
      const w = 0.42;
      const g = p.shaft([0, 0]); g.rotation.z = h * 30 * DEG;
      const s = p.shaft([0, off], g);
      p.mesh(faceted([[r0!, 0.02], [r0! + 0.3, w], [r1! - 0.3, w], [r1!, 0.02]], Z.dial + 0.02, 0.14, 0.36), slots(M.casePolished), s);
    }
  }
  const art = print(36, 36, 56, true, (g) => {
    g.strokeStyle = g.fillStyle = '#eef1f4'; g.lineCap = 'butt';
    for (let i = 0; i < 300; i++) {
      const five = i % 25 === 0, min = i % 5 === 0;
      g.save(); g.rotate((i / 300) * TAU); g.lineWidth = five ? 0.16 : min ? 0.1 : 0.045;
      g.beginPath(); g.moveTo(0, -17.35); g.lineTo(0, five ? -16.45 : min ? -16.65 : -16.95); g.stroke(); g.restore();
    }
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 1.36px "Archivo Variable", Arial, sans-serif'; g.letterSpacing = '0.42px'; g.fillText('SAAT ATÖLYESİ', 0.2, -7.4);
    g.font = '400 0.82px "Archivo Variable", Arial, sans-serif'; g.letterSpacing = '0.26px';
    g.fillText('ELLE KURMALI', 0.1, 7.2); g.fillText('17 TAŞ', 0.1, 8.5);
  });
  art.position.z = Z.dial - 0.004; p.object.add(art);
  const art2 = print(9, 9, 110, true, (g) => {
    g.strokeStyle = g.fillStyle = '#eef1f4'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < 60; i++) { g.save(); g.rotate((i / 60) * TAU); g.lineWidth = i % 5 ? 0.045 : 0.09; g.beginPath(); g.moveTo(0, -4.05); g.lineTo(0, i % 5 ? -3.7 : -3.45); g.stroke(); g.restore(); }
    g.font = '500 0.85px "Archivo Variable", Arial, sans-serif';
    for (const n of [60, 15, 30, 45]) { const a = (n / 60) * TAU; g.fillText(String(n), 2.75 * Math.sin(a), -2.75 * Math.cos(a) + 0.04); }
  });
  art2.position.set(S[0], S[1], -0.796); p.object.add(art2);
  // Feet that lock into the plate.
  for (const q of [[-11.1, -10.6], [11.1, 10.2]] as const) p.turn([[0.4, Z.dialBack], [0.4, 0.6]], M.gilt, p.shaft(q));
  return p;
}

/** Dauphine hand: two mirrored facets meeting in a ridge, on a turned hub. */
function hand(p: Part, z: number, tail: P[], blade: P[], bore: number, hub: number, to: Group) {
  const M = slots(p.M.casePolished);
  p.mesh(faceted(tail, z + 0.14, 0.04, 0.14), M, to); p.mesh(faceted(blade, z + 0.14, 0.04, 0.14), M, to);
  p.solid(cut(circle(0, 0, hub, 64), circle(0, 0, bore, 32)), z - 0.04, z + 0.14, M, { top: 0, bottom: 0.05 }, to);
}
export function hourHand(M: Materials) {
  const p = new Part('hourHand', M, at(0, 0), DOWN, Z.hour);
  const g = p.shaft([0, 0]);
  hand(p, Z.hour, [[-3.2, 0.5], [-1.2, 0.72]], [[1.2, 1.05], [10.3, 0.12], [10.7, 0]], 1.0, 1.6, g);
  p.update = (a) => { g.rotation.z = a.hour; };
  return p;
}
export function minuteHand(M: Materials) {
  const p = new Part('minuteHand', M, at(0, 0), DOWN, Z.minute);
  const g = p.shaft([0, 0]);
  hand(p, Z.minute, [[-4, 0.42], [-0.9, 0.6]], [[0.9, 0.85], [15.4, 0.09], [15.9, 0]], 0.3, 1.2, g);
  p.turn([[0.5, Z.minute - 0.08], [0.7, Z.minute]], M.casePolished, g, 0.05);
  p.update = (a) => { g.rotation.z = a.cannon; };
  return p;
}
export function secondHand(M: Materials) {
  const p = new Part('secondHand', M, S, DOWN, Z.second);
  const g = p.shaft(S);
  p.solid(cut(union([[-1.35, -0.14], [0, -0.1], [3.75, -0.035], [3.75, 0.035], [0, 0.1], [-1.35, 0.14]], circle(0, 0, 0.4, 32)), circle(0, 0, 0.09, 20)), Z.second, Z.second + 0.12, slots(M.casePolished), { top: 0, bottom: 0.03 }, g);
  p.turn([[0.16, Z.second - 0.05], [0.24, Z.second]], M.casePolished, g, 0.03);
  p.update = (a) => { g.rotation.z = a.fourth; };
  return p;
}

export function crystal(M: Materials) {
  const p = new Part('crystal', M, [0, 0], DOWN, -3);
  p.mesh(lathe([[18.42, -1.0], [18.42, -1.95], [20.6, -1.95], [20.95, -2.15], [20.7, -2.75], [19.2, -3.45], [18.1, -3.6], [17.5, -3.5], [17.45, -3.3], [17.45, -2.5], [18.0, -1.0], [18.42, -1.0]].reverse() as P[], 200, 0.45), M.casePolished);
  const top: P[] = Array.from({ length: 13 }, (_, i) => { const r = (17.5 * (12 - i)) / 12; return [r, -3.35 - 0.55 * (1 - (r / 17.5) ** 2)]; });
  const g = p.mesh(lathe([...top.reverse(), [17.5, -2.7], [0, -2.75]], 96, 0.4), M.glass);
  g.castShadow = false; g.receiveShadow = false; g.renderOrder = 5;
  return p;
}
export function caseBack(M: Materials) {
  const p = new Part('caseBack', M, [0, 0], UP, 5);
  const notches = Array.from({ length: 6 }, (_, i) => rotate(rect(18.9, -0.9, 23, 0.9), (i * TAU) / 6 + 0.26));
  p.solid(cut(circle(0, 0, 20.3, 220), circle(0, 0, 16.4, 200), ...notches), 4.32, 5.45, slots(M.casePolished, M.casePolished, M.casePolished, M.casePolished), { top: 0.4 });
  p.solid(cut(circle(0, 0, 18.4, 200), circle(0, 0, 16.9, 200)), 3.6, 4.32, slots(M.caseBrushed), { top: 0 });
  const art = print(41, 41, 40, false, (g) => {
    g.fillStyle = '#4a4d52'; g.font = '600 0.95px "Archivo Variable", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const text = 'SAAT ATÖLYESİ  ·  KALİBRE 6497-1  ·  17 TAŞ  ·  18.000 V/S  ·  46 SAAT  ·  ';
    [...text].forEach((c, i) => { g.save(); g.rotate((i / text.length) * TAU); g.fillText(c, 0, -17.55); g.restore(); });
  }, true);
  art.position.z = 5.455; p.object.add(art);
  const g = p.mesh(lathe([[0, 4.75], [16.4, 4.75], [16.4, 5.3], [16.2, 5.4], [0, 5.4]], 96), M.glass);
  g.castShadow = false; g.receiveShadow = false; g.renderOrder = 5;
  return p;
}

/** Engraved, gold-filled lettering for the barrel bridge. */
export function bridgeEngraving() {
  const m = print(12, 6, 90, false, (g) => {
    g.fillStyle = '#7d5a1c'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 1.0px "Archivo Variable", Arial, sans-serif'; g.letterSpacing = '0.2px';
    g.fillText('ON YEDİ TAŞ', 0, -0.8); g.fillText('6497-1', 0, 0.75);
  }, true);
  m.position.set(5.6, 5.6, Z.bridge + 0.004); m.rotation.z = 41 * DEG;
  return m;
}
