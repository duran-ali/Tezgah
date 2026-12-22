import type { Calibre } from '../sim/calibre';
import { DEG } from '../sim/constants';
import { region, round } from '../geo/poly';
import { bridgeOutline, type Layout } from './layout';

/** ETA 7750: the train lies under one large bridge, the chronograph on top of it, the calendar on a platform of its own. */
export const l7750 = (_: Calibre): Layout => ({
  Z: {
    plateDial: -0.5, recess: 0.3, floor: 0.75, plateTop: 1.6, stem: 1.4,
    escape: [0.95, 1.09], lever: [0.95, 1.1], third: [1.5, 1.62], fourth: [1.24, 1.36], centre: [2.22, 2.35],
    drum: 0.86, barrelTeeth: [1.72, 2.06], spring: [1.02, 1.96], lid: [2.0, 2.12], square: [2.86, 3.34], ratchet: [3.1, 3.34], crownWheel: [2.9, 3.34],
    bridge0: 2.45, bridge: 3.04,
    rim: [2.17, 2.65], hairspring: 2.87, cock0: 3.19, cock: 3.7,
    dial: -2.72, dialBack: -2.36, second: -2.88, hour: -3.12, minute: -3.48,
    front: -1.93, back: 2.0,
  },
  keyless: { side: 1, dy: -0.85, travel: 2.2, recess: [], jumperPlate: [], jumperScrews: [] },
  plate: {
    screws: [[-15.4, -7.4], [0.6, -16.2], [15.0, 5.6], [14.95, -2.1], [6.9, -5.2], [11.0, -11.6]],
    holes: [[13.0, 9.4, 1.1], [-13.0, 11.6, 0.42], [-15.6, 6.6, 0.42], [14.9, -8.6, 0.9], [-9.6, -14.2, 0.9], [6.4, -16.2, 0.42], [-2.6, -16.9, 0.42], [16.9, 1.2, 0.42], [-16.9, -2.6, 0.42]],
    views: [[4.0, -11.4, 0.6], [8.6, -13.0, 0.8]],
  },
  barrelBridge: {
    outline: bridgeOutline([[13.4, 1.9], [19.5, -3.0], [22, 22], [-22, 22], [-22, -22], [3.4, -22], [4.3, -17.4], [5.0, -13.4], [2.2, -9.4], [2.4, -6.2]], [0.8, 0, 0, 0, 0, 0, 0.5, 0.9, 0.5, 0.8]),
    screws: [[-15.4, -7.4], [0.6, -16.2], [15.0, 5.6]],
  },
  trainBridge: { outline: [], screws: [] },
  palletBridge: {
    outline: region(round([[5.2, -9.4], [5.1, -6.4], [6.0, -4.3], [8.0, -4.6], [11.6, -7.4], [12.6, -10.4], [11.8, -12.9], [8.6, -13.0], [6.6, -12.2], [5.2, -11.6]], [0.6, 1.2, 1.3, 1.6, 2, 1.8, 1.4, 1.6, 0.8, 0.6])),
    screws: [[6.9, -5.6], [10.9, -11.7]], open: region(round([[6.6, -9.4], [8.4, -9.6], [8.2, -8.0], [6.8, -8.0]], 0.4)),
    passage: region(round([[3.6, -12.6], [6.8, -12.4], [9.2, -8.6], [7.6, -6.8], [5.0, -9.2]], 0.4)),
  },
  cock: {
    foot: round([[13.9, 1.4], [22, -4.6], [20, -10.5], [13.2, -7.4], [11.2, -3.0]], [0.8, 0, 0, 0.6, 0.8]),
    arm: round([[7.0, -6.1], [13.3, 0.6], [14.6, -7.6], [9.2, -9.9]], [0.1, 0.8, 0.8, 0.1]),
    screw: [14.95, -2.1], index: 100 * DEG, stud: -112 * DEG,
  },
  balanceR: 5.9,
  engraving: { at: [-8.9, 0], turn: 90 * DEG, lines: ['TWENTY-FIVE JEWELS', '7750'], size: 1.05 },
  dial: { face: 'opaline', ink: '#17181b', markers: 'lume', hands: 'lume', lines: ['AUTOMATIC', 'CHRONOGRAPH', '25 JEWELS'] },
});
