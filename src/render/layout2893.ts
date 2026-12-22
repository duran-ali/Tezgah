import type { Calibre } from '../sim/calibre';
import { DEG, type Vec2 } from '../sim/constants';
import { circle, clip, disc, region, round, slot, union, type P } from '../geo/poly';
import { bridgeOutline, PLATE_R, Z_HAND, type Heights, type Layout } from './layout';

/** Pivot of the lever that carries the setting wheel between the minute wheel and the corrector's wheel. */
export const LEVER_PIVOT: Vec2 = [-2.6, 4.2];
/** Seat of the 24-hour hand, the lowest of the four. */
export const Z_GMT = -2.3;
/** Directions of the corrector, seen from the wheel it rolls around: at the date ring, at rest, at the 24-hour hand's wheel. */
export const CORRECTOR_WAY = { date: 128 * DEG, rest: 148 * DEG, gmt: 163.8 * DEG };
export const correctorAt = (c: Calibre, lean: number): Vec2 => {
  const [x, y] = c.axis('intermediate'), [a, b] = c.axis('corrector'), { date, rest, gmt } = CORRECTOR_WAY;
  const r = Math.hypot(a - x, b - y), t = rest + (lean > 0 ? (date - rest) * lean : (rest - gmt) * lean);
  return [x + r * Math.cos(t), y + r * Math.sin(t)];
};
/** Heights of the self-winding block and of the dial side, shared by the builders. */
export const AUTO = { low: [3.54, 3.72], b: [4.08, 4.2], a: [4.36, 4.48], frame: [4.56, 4.84], gear: [4.93, 5.06] } as const;

/** ETA 2893-2. Own simplified shapes around the measured axes and screws. */
export function l2893(c: Calibre): Layout {
  const at = (k: Parameters<Calibre['axis']>[0]) => c.axis(k), cor = [1, 0.5, 0, -0.5, -1].map((l) => disc(...correctorAt(c, l), 2.2));
  const Z: Heights = {
    ...(Z_HAND as Heights), stem: 1.3,
    third: [2.45, 2.58], fourth: [2.8, 2.93],
    drum: 1.12, barrelTeeth: [1.74, 2.04], spring: [1.28, 2.06], lid: [2.1, 2.2], square: [2.26, 2.66], ratchet: [2.3, 2.62], crownWheel: [2.66, 2.92],
    bridge0: 3.04, bridge: 3.52,
    rim: [3.02, 3.46], hairspring: 3.72, cock0: 4.05, cock: 4.55,
    dial: -1.84, dialBack: -1.46, second: -3.3, hour: -2.64, minute: -2.98,
    front: -0.95, back: 1.3,
  };
  return {
    Z,
    keyless: {
      side: 1, dy: -4.45, travel: 1.05, jumperScrews: [[8.4, 6.8]],
      jumperPlate: round([[4.9, 7.6], [6.2, 6.5], [7.4, 5.6], [9.2, 5.8], [9.9, 7.8], [9.5, 9.8], [8.0, 10.2], [6.4, 9.9], [4.7, 9.6], [3.0, 10.1], [2.3, 9.6], [2.5, 8.7], [3.8, 8.3]], [0.8, 0.8, 0.8, 0.9, 0.9, 0.8, 0.8, 0.8, 0.8, 0.4, 0.4, 0.4, 0.8]),
      recess: union(
        disc(6.3, 4.6, 1.2), disc(5.0, 5.3, 1.1), disc(0, 0, 4.1), disc(...at('minute'), 3.1), disc(...at('intermediate'), 2.25), ...cor, disc(...at('gmtCorrector'), 1.5),
        region(slot(LEVER_PIVOT as P, [0.25, 6.3], 1.45)),
        region(round([[-1.2, 11.1], [-1.2, 13.7], [2.6, 13.7], [5.0, 13.4], [6.4, 14.9], [9.2, 14.4], [10.8, 11.8], [10.7, 6.4], [9.6, 4.9], [7.0, 4.7], [4.6, 5.6], [1.2, 5.6], [1.2, 10.2]], [0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.7, 0.2, 0.2])),
      ),
    },
    plate: {
      screws: [[-2.93, 13.58], [4.43, 13.3], [-11.15, -8.15], [5.29, -8.15], [9.0, 10.65], [10.87, -8.86]],
      holes: [[13.9, 7.4, 0.9], [-13.4, 11.2, 0.42], [15.6, -6.7, 0.42], [-15.2, -7.2, 0.42], [1.9, 16.9, 0.42], [2.6, -15.8, 0.9], [-5.4, -15.6, 0.42], [16.8, 2.6, 0.42], [-8.8, 14.6, 0.9], [13.1, -10.8, 0.42]],
      views: [[6.1, -3.6, 0.7]],
    },
    barrelBridge: {
      outline: bridgeOutline([[6.4, 7.9], [6.4, 22], [-22, 22], [-22, -22], [-7.2, -16], [-6.3, -10.6], [-3.5, -9.0], [-2.9, -6.6], [-5.0, -4.5], [-4.6, -1.0], [-3.6, 2.4], [-1.4, 4.6], [2.4, 5.7]], [0.8, 0, 0, 0, 0.8, 1.6, 1.4, 1.2, 1.4, 3, 2.4, 2, 1.4]),
      screws: [[-2.93, 13.58], [4.43, 13.3], [-11.15, -8.15]],
    },
    trainBridge: {
      outline: bridgeOutline([[-1.4, 1.6], [1.5, 1.6], [2.3, -0.7], [4.1, -2.4], [4.5, -5.0], [7.6, -7.0], [9.2, -11], [9.6, -22], [-1.6, -22], [-1.4, -12.4], [2.2, -8.6], [1.0, -5.6], [-1.4, -5.6], [-3.6, -5.0], [-3.7, -3.0], [-2.0, -1.4]], [1.2, 1.2, 1.4, 1.2, 1.4, 1.2, 1, 0, 0, 1, 1.4, 1, 1.4, 1, 1, 1.4]),
      screws: [[5.29, -8.15]],
    },
    palletBridge: {
      outline: region(round([[4.9, -0.5], [4.8, -2.3], [6.4, -3.3], [8.6, -4.0], [12.0, -4.2], [12.9, -1.6], [11.0, -0.5], [8.6, -0.3], [6.8, 0.5]], [0.7, 0.7, 1, 1.6, 1.2, 1.2, 1, 1.4, 0.8])),
      screws: [[10.72, -2.29]], open: region(round([[7.3, -2.4], [8.8, -2.9], [8.9, -1.5], [7.6, -1.1]], 0.35)),
      passage: region(round([[3.9, -4.6], [7.6, -3.6], [8.9, -1.4], [8.7, 1.0], [6.2, 1.2], [3.9, 0]], 0.4)),
    },
    cock: {
      foot: round([[7.0, 8.4], [7.0, 22], [22, 15], [14.4, 8.2], [12.0, 7.3]], [0.8, 0, 0, 0.7, 0.8]),
      arm: round([[7.1, 0.9], [7.0, 9.0], [12.3, 8.6], [11.55, 0.9]], [0.1, 0.8, 0.8, 0.1]),
      screw: [9.0, 10.65], index: 103 * DEG, stud: -58 * DEG,
    },
    balanceR: 6.13,
    engraving: { at: [-11.2, 9.6], turn: 45 * DEG, lines: ['TWENTY-ONE JEWELS', '2893-2'], size: 0.9 },
    dial: { face: 'green', ink: '#f1ead6', markers: 'lume', hands: 'lume', lines: ['AUTOMATIC', 'GMT', '21 JEWELS'] },
    backSeat: 18.02,
  };
}
export const inPlate = (r: Parameters<typeof clip>[0], d = 0.5) => clip(r, circle(0, 0, PLATE_R - d, 220));
