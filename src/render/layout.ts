import type { Calibre, CalibreId } from '../sim/calibre';
import { DEG, type Vec2 } from '../sim/constants';
import { l7750 } from './layout7750';
import { circle, clip, disc, move, region, rotate, round, slot, union, type P, type Region, type Ring } from '../geo/poly';
import { l2893 } from './layout2893';

export const PLATE_R = 18.3;
/** Pivot of the lever that carries the 2824-2's setting wheel between the minute wheel and the date corrector. */
export const CORRECTOR_PIVOT: Vec2 = [-3.75, 4.19];

/** Heights along the movement axis. Negative is towards the dial. */
export const Z_HAND = {
  plateDial: -0.5, recess: 0.3, floor: 0.75, plateTop: 1.6, stem: 1.4,
  escape: [0.95, 1.09], lever: [0.95, 1.1], third: [1.1, 1.25], fourth: [1.58, 1.72], centre: [2.4, 2.54],
  /** Barrel: underside, teeth, spring, cover, square of the arbor, ratchet wheel. */
  drum: 0.86, barrelTeeth: [1.75, 2.15], spring: [1.02, 2.08], lid: [2.12, 2.26], square: [2.98, 3.44], ratchet: [3.13, 3.44], crownWheel: [2.93, 3.4],
  bridge0: 2.7, bridge: 3.5,
  rim: [2.72, 3.2], hairspring: 3.42, cock0: 3.74, cock: 4.25,
  dial: -0.95, dialBack: -0.56, second: -1.08, hour: -1.34, minute: -1.7,
  /** Case: how far the front and the back move out from the 6497-1. */
  front: 0, back: 0,
};
export type Heights = { [K in keyof typeof Z_HAND]: (typeof Z_HAND)[K] extends number ? number : [number, number] };

export interface BridgeShape { outline: Region; screws: Vec2[] }
export interface DialStyle {
  face: 'blue' | 'enamel' | 'silver' | 'black' | 'green' | 'opaline' | 'burgundy' | 'salmon';
  ink: string;
  markers: 'baton' | 'thin' | 'arabic' | 'lume';
  hands: 'dauphine' | 'slim' | 'leaf' | 'lume';
  lines: string[];
}
export interface Layout {
  Z: Heights;
  /** Keyless works: side of the setting works (1 = towards 12), offset along the stem, travel of the sliding pinion. */
  keyless: { side: 1 | -1; dy: number; travel: number; recess: Region; jumperPlate: Ring; jumperScrews: Vec2[] };
  plate: { screws: Vec2[]; holes: [number, number, number][]; views: [number, number, number][] };
  barrelBridge: BridgeShape;
  trainBridge: BridgeShape;
  palletBridge: BridgeShape & { open: Region; passage: Region };
  cock: { foot: Ring; arm: Ring; screw: Vec2; index: number; stud: number };
  balanceR: number;
  engraving: { at: Vec2; turn: number; lines: [string, string]; size?: number };
  dial: DialStyle;
  /** Inner radius of the case back's seat, where the rotor needs more room. */
  backSeat?: number;
}

/** Outline of a bridge: a rounded polygon trimmed by the movement's edge. */
export const bridgeOutline = (pts: P[], r: number | number[] = 0.5): Region => clip(round(pts, r), circle(0, 0, PLATE_R - 0.5, 220));

const quarter = (r: Ring): Ring => rotate(r, -Math.PI / 2);
const quarterV = ([x, y]: Vec2): Vec2 => [y, -x];
const flip = (r: Ring): Ring => r.map(([x, y]) => [-x, y] as P).reverse();

const RECESS: Ring = round([[10.6, 14.4], [6.4, 15.2], [2.6, 14.6], [2.2, 17.3], [-1.6, 17.85], [-4.6, 16.9], [-6.9, 14.9], [-6.6, 13], [-3.4, 11.6], [0, 10], [2, 7], [6.4, 6], [10.4, 8.6], [11, 11]], 1.1);
const JUMPER: Ring = flip(round([[-10.2, 11.4], [-9, 13.4], [-7.2, 14.1], [-5.2, 14.7], [-4.3, 11.7], [-1.2, 10.9], [0.6, 11.25], [1.5, 9.8], [0.4, 8.2], [-0.7, 7.1], [-1.6, 5.0], [-3.2, 4.2], [-5.6, 4.35], [-7.6, 4.9], [-8.4, 8.9]], [0.6, 1, 0.8, 0.5, 0.8, 0.6, 0.9, 1.1, 0.8, 0.8, 0.9, 0.8, 0.8, 1, 1]));
const PALLET_OUT: Ring = round([[5.6, -8.2], [6.6, -9.1], [7.8, -8.6], [10.6, -9.5], [13.6, -8.4], [14.6, -5], [13.6, -1.2], [10.5, 0.1], [6.9, -0.2], [5.4, -1.9], [5.6, -4.2], [6.4, -6.2]], [0.7, 0.8, 1.2, 2, 2.4, 2.6, 2.6, 2.4, 1.6, 1.3, 1.6, 1.6]);
const PALLET_OPEN: Ring = round([[8.3, -7.1], [10.6, -5], [9, -3], [7.2, -5.4]], 0.5);
const PALLET_PASS: Ring = round([[4.5, -10], [8.8, -8.8], [10.8, -4.6], [7.6, -3.2], [4.5, -6.5]], 0.4);
const COCK_FOOT: Ring = round([[11.25, 3.9], [11.25, 9.0], [13.4, 12.2], [22, 12.2], [22, -1.1], [15.6, -0.9]], [0.6, 0.8, 0.8, 0, 0, 0.6]);
const COCK_ARM: Ring = round([[8.0, -3.1], [11.25, 5.2], [12.6, 6.2], [17.4, 0.6], [16.6, -0.6], [11.3, -6.1]], [0.1, 0.5, 0.5, 0.5, 0.8, 0.1]);
const TRAIN: Ring = round([[-3.72, -3.55], [-20, -22], [16, -22], [12.2, -12.95], [5.65, -9.5], [0.25, -3.55]], 0.5);
const edge = (r: Ring) => clip(r, circle(0, 0, PLATE_R - 0.5, 220));

const l6497 = (c: Calibre): Layout => ({
  Z: Z_HAND as Heights,
  keyless: {
    side: 1, dy: 0, travel: 0.85, jumperPlate: JUMPER, jumperScrews: [[5.5, 8.25]],
    recess: union(disc(...c.axis('minute'), 4.15), disc(...c.axis('intermediate'), 2.25), disc(...c.axis('setting'), 2.25), disc(0, 0, 2.1), RECESS),
  },
  plate: {
    screws: [[-6.71, 14.26], [7.9, 11.3], [-11.48, -7.68], [-8.06, -12.6], [7.1, -14.3], [15.1, 3.4]],
    holes: [[14.7, 5.9, 0.9], [-16.1, -4.2, 0.9], [13.75, 8.2, 0.42], [-14.7, -6.9, 0.42], [-6.1, -14.1, 1.4], [1.2, -16.8, 0.9], [-4.4, -16.5, 0.42], [10.4, -13.4, 0.42], [16.5, 0.7, 0.42], [-13.2, -11, 0.42], [4.4, 16.5, 0.42], [11.9, 12.3, 0.42]],
    views: [[4.8, -7.5, 0.9], [7.2, -9.55, 0.7]],
  },
  barrelBridge: { outline: bridgeOutline([[10.35, 22], [-22, 22], [-22, -9.65], [-10.2, -9.65], [-4, -2.62], [1.1, -2.62], [10.35, 5.45]], 0.55), screws: [[-6.71, 14.26], [7.9, 11.3], [-11.48, -7.68]] },
  trainBridge: { outline: edge(TRAIN), screws: [[-8.06, -12.6], [7.1, -14.3]] },
  palletBridge: { outline: region(PALLET_OUT), screws: [[6.9, -1.95], [12.6, -7.1]], open: region(PALLET_OPEN), passage: region(PALLET_PASS) },
  cock: { foot: COCK_FOOT, arm: COCK_ARM, screw: [15.1, 3.4], index: 52 * DEG, stud: -70 * DEG },
  balanceR: 6.5,
  engraving: { at: [5.6, 5.6], turn: 41 * DEG, lines: ['SEVENTEEN JEWELS', '6497-1'] },
  dial: { face: 'blue', ink: '#eef1f4', markers: 'baton', hands: 'dauphine', lines: ['17 JEWELS'] },
});

/** The going train and its bridges are the 6497-1's, a quarter turn on; barrel and setting side are mirrored. */
const l6498 = (c: Calibre): Layout => {
  const b = l6497(c);
  return {
    ...b,
    keyless: { ...b.keyless, side: -1, jumperPlate: flip(JUMPER), jumperScrews: [[-5.5, 8.25]],
      recess: union(disc(...c.axis('minute'), 4.15), disc(...c.axis('intermediate'), 2.25), disc(...c.axis('setting'), 2.25), disc(0, 0, 2.1), flip(RECESS)) },
    plate: {
      screws: [[-7.7, 11.5], [6.7, 14.3], [11.3, -7.85], [-12.6, 8.06], [-14.3, -7.1], [3.4, -15.1]],
      holes: [[-11, 13.2, 0.42], [12.4, -11.9, 0.9], [15.6, -6.1, 0.42], [-16.4, 3.2, 0.9], [-15.9, 5.8, 0.42], [-13.6, -10.9, 0.42], [7.4, -13.6, 0.42], [1.2, -16.6, 0.42], [10.2, -14, 0.42], [-16.8, -1.8, 0.42], [16.4, -3.4, 0.9]],
      views: b.plate.views.map(([x, y, r]) => [y, -x, r]),
    },
    barrelBridge: { outline: bridgeOutline([[-9.6, 22], [-9.6, 10], [-2.56, 3.3], [-2.56, -1.1], [5.4, -10.3], [22, -10.3], [22, 22]], 0.55), screws: [[-7.7, 11.5], [6.7, 14.3], [11.3, -7.85]] },
    trainBridge: { outline: edge(quarter(TRAIN)), screws: b.trainBridge.screws.map(quarterV) },
    palletBridge: { outline: region(quarter(PALLET_OUT)), screws: b.palletBridge.screws.map(quarterV), open: region(quarter(PALLET_OPEN)), passage: region(quarter(PALLET_PASS)) },
    cock: { foot: quarter(COCK_FOOT), arm: quarter(COCK_ARM), screw: quarterV(b.cock.screw), index: b.cock.index - Math.PI / 2, stud: b.cock.stud - Math.PI / 2 },
    engraving: { at: [5.0, -5.6], turn: 132 * DEG, lines: ['SEVENTEEN JEWELS', '6498-1'] },
    dial: { face: 'enamel', ink: '#16181c', markers: 'arabic', hands: 'leaf', lines: ['17 JEWELS'] },
  };
};

const l7001 = (c: Calibre): Layout => {
  const dy = -1.55, side = -1 as const, put = (r: Ring) => move(flip(r), 0, dy);
  return {
    Z: Z_HAND as Heights,
    keyless: { side, dy, travel: 1.3, jumperPlate: put(JUMPER), jumperScrews: [[-6.3, 5.7], [-8.4, 8.3]],
      recess: union(disc(...c.axis('minute'), 4.15), disc(...c.axis('setting'), 2.3), disc(0, 0, 2.3), put(RECESS)) },
    plate: {
      screws: [[-5.8, 12.8], [5.2, 13.6], [12.8, -6], [-10.9, -10.5], [-12.1, 7.1], [8.3, -11.3]],
      holes: [[-16.6, 3.1, 0.5], [16.6, -4.3, 0.5], [-10.6, 12.9, 0.42], [12.4, -10.4, 0.42], [-14.2, -7.8, 0.42], [-14.9, 1.4, 0.9], [15.4, -7.8, 0.42], [3, -15.8, 0.42], [-7.2, -14.6, 0.9]],
      views: [[-9.1, -7.6, 0.75], [-6.9, -4.1, 0.75]],
    },
    barrelBridge: { outline: bridgeOutline([[-3.0, -1.7], [-3.0, 4.3], [-11.6, 14.2], [-10, 22], [22, 22], [22, -15.6], [13.2, -9.9], [5.2, -4.7], [-0.6, -2.5]], [0.5, 0.5, 0.5, 0, 0, 0, 0.6, 1.4, 1.0]), screws: [[-5.8, 12.8], [5.2, 13.6], [12.8, -6]] },
    trainBridge: { outline: bridgeOutline([[-3.4, 4.0], [-3.4, -1.5], [-7.0, -2.9], [-9.5, -6.6], [-9.9, -14.2], [-10.5, -22], [-22, -22], [-22, 15], [-12.4, 14.2]], [0.5, 0.7, 1.4, 1.6, 0.5, 0, 0, 0, 0.5]), screws: [[-10.9, -10.5], [-12.1, 7.1]] },
    palletBridge: {
      outline: region(round([[-7.4, -6.1], [-7.2, -8.3], [-4.6, -10.8], [-3.6, -14.4], [1.6, -15], [4.4, -11.6], [3.4, -6.6], [-1.2, -4.4], [-4.4, -5.6]], [0.8, 0.8, 1.6, 1.8, 2, 2.4, 2.4, 2, 1.6])),
      screws: [[1.6, -12.9]], open: region(round([[-4.4, -9.4], [-3, -7], [-1.2, -8], [-2.6, -10.6]], 0.4)),
      passage: region(round([[-8.4, -4.6], [-4.6, -5.2], [-0.4, -7.2], [-2.2, -11.6], [-6.4, -10], [-8.6, -9]], 0.4)),
    },
    cock: {
      foot: round([[5.6, -22], [22, -18], [13.0, -10.7], [7.0, -6.8], [5.6, -9]], [0, 0, 0.8, 0.8, 0.8]),
      arm: round([[-1.6, -12.0], [6.4, -15.4], [8.2, -8], [6.6, -7.2], [-1.4, -7.55]], [0.1, 0.8, 0.8, 0.6, 0.1]),
      screw: [8.3, -11.3], index: 118 * DEG, stud: 38 * DEG,
    },
    balanceR: 7.1,
    engraving: { at: [8.3, -4.45], turn: 147 * DEG, lines: ['SEVENTEEN JEWELS', '7001'], size: 0.68 },
    dial: { face: 'silver', ink: '#2a2c30', markers: 'thin', hands: 'slim', lines: ['17 JEWELS'] },
  };
};

const Z_AUTO: Heights = {
  ...(Z_HAND as Heights),
  third: [2.45, 2.58], fourth: [2.8, 2.93],
  drum: 1.15, barrelTeeth: [1.88, 2.18], spring: [1.31, 2.2], lid: [2.24, 2.36], square: [2.85, 3.42], ratchet: [3.14, 3.42], crownWheel: [3.06, 3.5],
  bridge0: 3.08, bridge: 3.7,
  rim: [3.1, 3.58], hairspring: 3.82, cock0: 4.14, cock: 4.65,
  dial: -1.8, dialBack: -1.4, second: -2.86, hour: -2.16, minute: -2.52,
  front: -0.95, back: 1.95,
};

const l2824 = (c: Calibre): Layout => {
  const dy = -1.2, side = -1 as const, put = (r: Ring) => move(flip(r), 0, dy);
  return {
    Z: Z_AUTO,
    keyless: { side, dy, travel: 0.95, jumperPlate: round([[-10.6, 10.2], [-9.4, 12.9], [-6.6, 13.5], [-5.2, 12.6], [-5.9, 9.6], [-7.6, 7.8], [-9.6, 8.2]], 0.9), jumperScrews: [[-7.5, 9.6]],
      recess: union(disc(0, 0, 4.95), disc(...c.axis('minute'), 4.1), disc(...c.axis('corrector'), 2.7), disc(...c.axis('setting'), 2.1), put(RECESS), region(round([[-11, 7.4], [-4, 7.4], [-1, 11], [-6, 14], [-10.6, 13.4]], 0.8)), disc(...c.axis('dateGear'), 2.2), region(slot(CORRECTOR_PIVOT as P, c.axis('setting') as P, 1.1)), disc(...c.axis('dateWheel'), 4.7)) },
    plate: {
      screws: [[-4.74, 13.6], [6.15, 11.0], [-14.3, -3.7], [-4.3, -11.9], [9.2, -10.6], [10.4, 12.2]],
      holes: [[13.6, 8.4, 0.9], [-12.6, 12, 0.42], [15.3, -7.7, 0.42], [-13.4, -10.4, 0.42], [-16.9, 1.6, 0.42], [2.2, 16.9, 0.42], [5.6, -14.9, 0.9], [-6.6, -15.2, 0.9], [16.6, 4.6, 0.42]],
      views: [[4.1, -1.2, 0.8], [6.9, -4.4, 0.8]],
    },
    barrelBridge: {
      outline: clip(round([[7.4, 6.4], [7.4, 22], [-22, 22], [-22, -4.4], [-15, -7.0], [-10.7, -3.2], [-4, 2.6], [3.4, 4.6]], [1.2, 0, 0, 0, 0.6, 0.6, 1.6, 1.2]), circle(0, 0, PLATE_R - 0.5, 220)),
      screws: [[-4.74, 13.6], [6.15, 11.0], [-14.3, -3.7]],
    },
    trainBridge: { outline: bridgeOutline([[-2.1, 1.7], [1.5, 1.9], [3.9, -2.2], [4.5, -6.4], [8.6, -8.7], [14.4, -10.2], [22, -16], [0, -24], [-22, -16], [-15.4, -7.6], [-11.0, -3.8]], [1.1, 1.2, 1.4, 1.8, 2, 0.5, 0, 0, 0, 0.5, 0.6]), screws: [[-4.3, -11.9], [9.2, -10.6]] },
    palletBridge: {
      outline: region(round([[5.0, -1.0], [4.9, -2.9], [6.6, -3.7], [8.4, -4.4], [11.6, -3.4], [12.6, 0.6], [11.2, 4.2], [7.6, 4.6], [6.0, 2.6], [6.4, 0.4]], [0.7, 0.7, 0.9, 1.4, 2, 2.4, 1.8, 1.6, 1.4, 1.2])),
      screws: [[7.6, 3.4], [10.3, -2.9]], open: region(round([[7.2, -2.2], [9.2, -1.4], [8.4, 0.2], [6.9, -0.6]], 0.4)),
      passage: region(round([[4, -4.4], [8, -3.4], [9.8, 0.4], [7.6, 2.0], [4, -0.2]], 0.4)),
    },
    cock: {
      foot: round([[7.9, 9.0], [7.9, 22], [22, 16], [14.6, 9.4], [12.2, 8.3]], [0.8, 0, 0, 0.6, 0.8]),
      arm: round([[7.1, 0.4], [7.9, 9.4], [12.6, 9.2], [11.4, 0.6]], [0.1, 0.8, 0.8, 0.1]),
      screw: [10.6, 12.1], index: 90 * DEG, stud: -53 * DEG,
    },
    balanceR: 6.9,
    engraving: { at: [-9.6, 12.4], turn: 48 * DEG, lines: ['TWENTY-FIVE JEWELS', '2824-2'] },
    dial: { face: 'black', ink: '#eef0ee', markers: 'lume', hands: 'lume', lines: ['AUTOMATIC', '25 JEWELS'] },
  };
};

/** How each calibre is laid out. The newer ones have a file of their own. */
const LAYOUTS: Partial<Record<CalibreId, (c: Calibre) => Layout>> = {
  '6497-1': l6497, '6498-1': l6498, '7001': l7001, '2824-2': l2824,
  '2893-2': l2893,
  '7750': l7750,
};
const cache = new Map<CalibreId, Layout>();
export function layoutOf(c: Calibre): Layout {
  let l = cache.get(c.id);
  if (!l) cache.set(c.id, (l = LAYOUTS[c.id]!(c)));
  return l;
}
export { flip };
