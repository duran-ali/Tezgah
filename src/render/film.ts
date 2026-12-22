import { Vector3 } from 'three';
import type { PartId } from '../sim/calibre';
import { calibre } from '../sim/calibres';
import { DEG } from '../sim/constants';
import { ALL_CAPS, Movement } from '../sim/movement';
import type { Materials } from './materials';
import type { Stage } from './stage';
import { Watch } from './watch';

/** One moment of the film. `at` is what the camera looks at, in the movement's own frame, so it stays on that part while the watch turns. */
interface Key { t: number; yaw: number; dist: number; rise: number; at: [number, number, number] }
const WHOLE: Key['at'] = [0, 0, 1];
/** One full turn. The watch never stops turning: it is only slower while the camera is close. */
export const LENGTH = 50;
export const KEYS: Key[] = [
  { t: 0, yaw: -34, dist: 160, rise: 5, at: WHOLE },
  { t: 6, yaw: -9, dist: 56, rise: 2, at: [1.5, 6.5, -2] },
  { t: 9.5, yaw: 6, dist: 42, rise: 3, at: [0.6, 10, -2] },
  { t: 13.5, yaw: 50, dist: 142, rise: 8, at: WHOLE },
  { t: 18, yaw: 116, dist: 158, rise: 6, at: WHOLE },
  { t: 21.5, yaw: 150, dist: 132, rise: 4, at: WHOLE },
  { t: 26, yaw: 169, dist: 40, rise: -3, at: [2, -4.4, 4.5] },
  { t: 30.5, yaw: 183, dist: 25, rise: 5, at: [8.3, -0.2, 3.6] },
  { t: 35.5, yaw: 196, dist: 36, rise: -6, at: [-6.6, 3.4, 2.6] },
  { t: 39.5, yaw: 234, dist: 132, rise: 3, at: WHOLE },
  { t: 43.8, yaw: 286, dist: 54, rise: 8, at: [0, 21, 0.4] },
];
export interface Detail { from: number; to: number; name: string; text: string }
export const DETAILS: Detail[] = [
  { from: 5, to: 10.8, name: 'Kadran', text: 'Tarih, gece yarısı kendiliğinden bir gün ilerler.' },
  { from: 24.2, to: 28, name: 'Rotor', text: 'Kolun her hareketinde sallanır. İki yöne de dönse zembereği kurar.' },
  { from: 29, to: 32.6, name: 'Balans', text: 'Saniyede sekiz kez vurur. Saatin hızını o belirler.' },
  { from: 33.8, to: 37.6, name: 'Zemberek', text: 'Kovanın içinde sarılı durur, 42 saat yetecek gücü saklar.' },
  { from: 42, to: 46, name: 'Tepe', text: 'İçerideyken zembereği kurar, çekilince tarihi ve saati ayarlar.' },
];
/** The words appear in the first rounds only. After that the film goes on without them. */
export const ROUNDS = 2;
export const detailAt = (time: number) => (time >= ROUNDS * LENGTH ? null : DETAILS.find((d) => wrap(time) >= d.from && wrap(time) < d.to) ?? null);
/** The still picture for visitors who prefer no motion. */
export const RESTING = 22.2;

/** What is left of the watch when the dial faces the camera. */
const FRONT = new Set<PartId>(['plate', 'stem', 'cannon', 'hourWheel', 'dateRing', 'dialRing', 'dial', 'hourHand', 'minuteHand', 'secondHand', 'crystal', 'caseBack']);
const wrap = (t: number) => ((t % LENGTH) + LENGTH) % LENGTH;
/** Smooth curve through the keys that never overshoots them (Fritsch–Carlson), closed over the turn. */
function curve(f: (k: Key) => number, perTurn = 0) {
  const n = KEYS.length, v = KEYS.map(f), T = (i: number) => KEYS[((i % n) + n) % n]!.t + Math.floor(i / n) * LENGTH, V = (i: number) => v[((i % n) + n) % n]! + Math.floor(i / n) * perTurn;
  const slope = (i: number) => (V(i + 1) - V(i)) / (T(i + 1) - T(i));
  const m = KEYS.map((_, i) => { const a = slope(i - 1), b = slope(i); return a * b <= 0 ? 0 : (2 * a * b) / (a + b); });
  return (time: number) => {
    const t = wrap(time); let i = n - 1; while (KEYS[i]!.t > t) i--;
    const h = T(i + 1) - T(i), u = (t - T(i)) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * V(i) + (u3 - 2 * u2 + u) * h * m[i]! + (3 * u2 - 2 * u3) * V(i + 1) + (u3 - u2) * h * m[(i + 1) % n]!;
  };
}
const yaw = curve((k) => k.yaw, 360), dist = curve((k) => Math.log(k.dist)), rise = curve((k) => k.rise);
const at = [0, 1, 2].map((j) => curve((k) => k.at[j as 0 | 1 | 2])) as [(t: number) => number, (t: number) => number, (t: number) => number];

/** Everything about one moment: angle of the watch, where the camera is and what it looks at. */
export function moment(t: number) {
  const a = yaw(t) * DEG, [x, y, z] = [at[0](t), at[1](t), at[2](t)], d = Math.exp(dist(t)), r = rise(t) * DEG;
  // Upright watch: 12 o'clock (+x) is up, the crown (+y) right and the bridges (+z) away from the camera; then the turn.
  const target = new Vector3(y * Math.cos(a) - z * Math.sin(a), x, -y * Math.sin(a) - z * Math.cos(a));
  return { yaw: a, dist: d, target, camera: new Vector3(target.x, target.y + d * Math.sin(r), target.z + d * Math.cos(r)) };
}
/** The weight hangs towards 6 o'clock and sways as the watch is turned; it gets a push before its close-up. */
export function rotorAt(t: number) {
  const u = wrap(t), w = (2 * Math.PI) / LENGTH, since = u - 22;
  const push = since > 0 ? 1.5 * Math.sin(since * 1.9) * Math.exp(-since / 7) * Math.min(1, since / 1.2) * Math.min(1, (LENGTH - u) / 4) : 0;
  return 0.16 * Math.sin(u * w * 9) + 0.07 * Math.sin(u * w * 14 + 1) - 0.07 * Math.sin(1) + push;
}

/** The welcome film: an openworked 2824-2 turning on its axis, dial and see-through back, with the camera moving in on the details. */
export class Film {
  readonly watch: Watch;
  private readonly movement: Movement;
  /** Film time, seconds. */
  time = 0;
  private shown = 0;
  private readonly inside: PartId[];

  constructor(M: Materials) {
    const cal = calibre('2824-2');
    this.watch = new Watch(M, cal, true);
    for (const p of cal.parts) this.watch.build(p.id);
    this.watch.attach(); for (const p of cal.parts) this.watch.show(p.id);
    this.watch.bracelet.object.visible = true; // as built: open, curving away from the camera
    this.inside = cal.parts.map((p) => p.id).filter((id) => !FRONT.has(id));
    this.watch.root.rotation.order = 'YXZ';
    this.movement = new Movement(cal);
    this.reset();
  }
  /** Sets the hands and the date to now. */
  reset() {
    const n = new Date(), m = this.movement;
    m.reset(); m.caps = ALL_CAPS(m.cal); m.wind = m.cal.windTurns * 0.9;
    m.trainTime = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds(); m.dateSet = n.getDate() - 1; m.start();
  }
  get detail() { return detailAt(this.time); }

  step(dt: number, stage: Stage, wide: boolean) {
    const m = this.movement;
    this.time += dt; this.shown += dt;
    m.wind = m.cal.windTurns * 0.9; m.step(dt); m.rotor = rotorAt(this.time);
    this.watch.update(dt, m);
    const s = moment(this.time);
    this.watch.root.rotation.set(-Math.PI / 2, s.yaw, 0);
    // Nothing behind the dial can be seen from the front. Drawing it anyway costs time and leaks specks through the dial.
    const front = Math.cos(s.yaw) > 0.25;
    for (const id of this.inside) this.watch.parts.get(id)!.object.visible = !front;
    // The first seconds come in from further away.
    s.camera.sub(s.target).multiplyScalar(1 + 0.8 * Math.exp(-this.shown * 1.4)).add(s.target);
    // Text stands at the bottom left; on a phone below the watch.
    stage.shot(s.camera, s.target, wide ? [0.14, 0.02] : [0, 0.13]);
  }
}
