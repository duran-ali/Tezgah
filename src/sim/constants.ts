/** ETA/Unitas 6497-1. Units: mm, seconds, radians. Axes measured on ETA CT 6497-1 (2014). */
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export type Vec2 = readonly [number, number];

/** Movement frame: +z bridge side, +y crown (3 o'clock), +x 12 o'clock. */
export const AXES = {
  centre: [0, 0],
  barrel: [-8.21, 4.41],
  third: [-2.31, -6.21],
  fourth: [0, -10.08],
  escape: [4.36, -10.51],
  pallet: [6.74, -7.85],
  balance: [9.98, -4.23],
  crownWheel: [0, 11.25],
  click: [-12.08, -2.95],
  minute: [4.38, 2.41],
  intermediate: [2.43, 7.5],
  setting: [0, 9.78],
  settingLever: [-2.18, 16.7],
  yoke: [8.2, 13.2],
} as const satisfies Record<string, Vec2>;

export const TEETH = {
  barrel: 88,
  centrePinion: 12, centreWheel: 80,
  thirdPinion: 10, thirdWheel: 60,
  fourthPinion: 8, fourthWheel: 70,
  escapePinion: 7, escapeWheel: 15,
  ratchet: 56, crownWheel: 35, windingPinion: 14,
  cannon: 12, minuteWheel: 36, minutePinion: 10, hourWheel: 40,
  setting: 16, intermediate: 16, slidingPinion: 10,
} as const;

export const BEATS_PER_HOUR = 18000;
export const BEAT = 3600 / BEATS_PER_HOUR; // 0.2 s
export const LIFT_ANGLE = 44 * DEG;
export const RESERVE_HOURS = 46;
export const JEWELS = 17;

/** Hours per barrel revolution, and ratchet turns for a full wind. */
export const BARREL_HOURS = TEETH.barrel / TEETH.centrePinion;
export const MAX_WIND_TURNS = RESERVE_HOURS / BARREL_HOURS;

export const ESCAPE_RADIUS = 3.15;
export const ROLLER_RADIUS = 1.0; // impulse jewel orbit
export const SPRING = { arborR: 1.5, drumR: 7.2, coils: 0 } as const;
