import { describe, expect, it } from 'vitest';
import { AXES, BEAT, DEG, MAX_WIND_TURNS, TAU, TEETH, ESCAPE_RADIUS } from '../src/sim/constants';
import { MESHES, PHASE, PITCH, dist, mod, toothPhase } from '../src/sim/gears';
import { BANK, beatProgress, escapementPose } from '../src/sim/escapement';
import { SPRING_POINTS, relaxedTurns, springShape } from '../src/sim/mainspring';
import { Movement } from '../src/sim/movement';
import { Assembly, PARTS } from '../src/sim/assembly';

const T = TEETH;
const kit = (upTo?: string) => {
  const m = new Movement(); const a = new Assembly(m);
  for (const p of PARTS) { expect(a.install(p.id)).toEqual({ ok: true }); if (p.id === upTo) break; }
  return { m, a };
};
const run = (m: Movement, s: number, dt = 1 / 60) => { for (let t = 0; t < s; t += dt) m.step(dt); };
const windFull = (m: Movement) => { m.winding = true; run(m, 14); m.winding = false; };

describe('gear train', () => {
  it('gives 18 000 vph', () => {
    const escapeRevPerHour = (T.centreWheel / T.thirdPinion) * (T.thirdWheel / T.fourthPinion) * (T.fourthWheel / T.escapePinion);
    expect(escapeRevPerHour * T.escapeWheel * 2).toBe(18000);
  });
  it('turns the seconds wheel once a minute and hour hand 1/12 of the minute hand', () => {
    const m = new Movement(); m.trainTime = 3600;
    const a = m.angles();
    expect(a.fourth).toBeCloseTo(60 * TAU); expect(a.cannon).toBeCloseTo(TAU); expect(a.hour).toBeCloseTo(TAU / 12);
    m.trainTime = BEAT; expect(m.angles().escape).toBeCloseTo(-12 * DEG);
  });
  it('meshes tooth into gap at every contact, also after turning', () => {
    const m = new Movement(); m.trainTime = 12345.678;
    const a = m.angles();
    const shaft: Record<string, number> = {
      barrel: a.barrel, centrePinion: a.centre, centreWheel: a.centre, thirdPinion: a.third, thirdWheel: a.third,
      fourthPinion: a.fourth, fourthWheel: a.fourth, escapePinion: a.escape, crownWheel: 0.7,
      ratchet: (-0.7 * T.crownWheel) / T.ratchet, cannon: a.cannon, minuteWheel: a.minuteWheel, minutePinion: a.minuteWheel,
      hourWheel: a.hour, intermediate: a.intermediate, setting: a.setting,
    };
    for (const k of MESHES) {
      const [p, q] = [AXES[k.axisA], AXES[k.axisB]];
      const th = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const sum = toothPhase(th, shaft[k.a]! + PHASE[k.a], T[k.a]) + toothPhase(th + Math.PI, shaft[k.b]! + PHASE[k.b], T[k.b]);
      expect(Math.abs(mod(sum, 1) - 0.5), `${k.a}-${k.b}`).toBeLessThan(1e-6);
      // The minute wheel drives two gears, so its radius carries the 0.03 mm axis reading error.
      expect(Math.abs(PITCH[k.a] + PITCH[k.b] - dist(p, q))).toBeLessThan(0.03);
    }
  });
  it('has the pallet on the escape-balance line at a workable distance', () => {
    const d = dist(AXES.escape, AXES.pallet);
    expect(d / ESCAPE_RADIUS).toBeGreaterThan(1.1); expect(d / ESCAPE_RADIUS).toBeLessThan(1.18);
    expect(d + dist(AXES.pallet, AXES.balance)).toBeCloseTo(dist(AXES.escape, AXES.balance), 2);
  });
});

describe('escapement', () => {
  it('advances 12° per beat, ends exactly, swaps the lever', () => {
    expect(beatProgress(0)).toBe(0); expect(beatProgress(1)).toBe(1);
    const A = 270 * DEG;
    const s = escapementPose(-Math.PI / 2, A), e = escapementPose(Math.PI / 2, A), f = escapementPose(1.5 * Math.PI, A);
    expect([s.beats, e.beats, f.beats]).toEqual([0, 1, 2]);
    expect(s.lever).toBeCloseTo(BANK); expect(e.lever).toBeCloseTo(-BANK); expect(f.lever).toBeCloseTo(BANK);
    expect(BANK / DEG).toBeGreaterThan(4); expect(BANK / DEG).toBeLessThan(7);
  });
  it('is continuous', () => {
    let p = escapementPose(-1.5, 4.7);
    for (let ph = -1.5; ph < 9; ph += 1e-4) {
      const q = escapementPose(ph, 4.7);
      expect(Math.abs(q.beats - p.beats)).toBeLessThan(0.02); expect(Math.abs(q.lever - p.lever)).toBeLessThan(0.002);
      p = q;
    }
  });
});

describe('mainspring', () => {
  it('adds exactly one coil per winding turn and stays in the drum', () => {
    const b = new Float32Array(SPRING_POINTS * 2);
    for (const w of [0, 1, 3, MAX_WIND_TURNS]) {
      expect(springShape(w, b)).toBeCloseTo(relaxedTurns + w, 3);
      for (let i = 0; i < SPRING_POINTS; i++) { expect(b[i * 2]!).toBeGreaterThan(1.49); expect(b[i * 2]!).toBeLessThan(7.21); }
      expect(b[SPRING_POINTS * 2 - 1]).toBeCloseTo(0, 4);
    }
  });
});

describe('running', () => {
  it('ticks 5 times a second and keeps time', () => {
    const { m } = kit(); windFull(m); let ticks = 0; m.onTick = () => ticks++;
    expect(m.start()).toBe(true); const t0 = m.trainTime; run(m, 60);
    expect(ticks).toBeGreaterThanOrEqual(299); expect(ticks).toBeLessThanOrEqual(301);
    expect(m.trainTime - t0).toBeGreaterThan(59.7); expect(m.trainTime - t0).toBeLessThan(60.3);
  });
  it('clamps winding at 46 h', () => {
    const { m } = kit(); windFull(m); run(m, 1); m.winding = true; run(m, 5);
    expect(m.hoursLeft).toBeCloseTo(46); expect(m.full).toBe(true);
  });
  it('runs about 46 h, stops cleanly, and can be rewound', () => {
    const { m } = kit(); windFull(m); m.speed = 3600; m.start(); const t0 = m.trainTime; run(m, 60);
    expect(m.running).toBe(false); expect(m.wind).toBe(0);
    expect((m.trainTime - t0) / 3600).toBeGreaterThan(45); expect((m.trainTime - t0) / 3600).toBeLessThan(46.1);
    expect(m.start()).toBe(false); m.speed = 1; windFull(m); expect(m.start()).toBe(true);
  });
  it('does not jump after the tab was hidden', () => {
    const { m } = kit(); windFull(m); m.start(); run(m, 2); const t = m.trainTime; m.step(600);
    expect(m.trainTime - t).toBeLessThan(0.5);
  });
  it('does not jump when returning from fast-forward', () => {
    const { m } = kit(); windFull(m); m.start(); m.speed = 60; run(m, 3); m.speed = 1; const t = m.trainTime; m.step(1 / 60);
    expect(Math.abs(m.trainTime - t)).toBeLessThan(0.45);
  });
  it('unwinds freely without an escapement and locks with only the pallet fork', () => {
    const { m, a } = kit('ratchet'); expect(m.caps.mode).toBe('freewheel'); windFull(m); m.start(); run(m, 25);
    expect(m.wind).toBe(0); expect(m.running).toBe(false);
    for (const p of ['cannon', 'pallet', 'palletBridge'] as const) expect(a.install(p).ok).toBe(true);
    windFull(m); m.start(); const w = m.wind; run(m, 5); expect(m.running).toBe(false); expect(m.wind).toBeCloseTo(w);
  });
  it('sets the hands only with the crown pulled', () => {
    const { m } = kit(); m.turnHands(1); expect(m.angles().cannon).toBe(0);
    m.stemOut = true; m.turnHands(TAU); expect(m.displayTime).toBeCloseTo(3600); expect(m.angles().centre).toBe(0);
  });
});

describe('assembly', () => {
  it('refuses parts out of order and says what is missing', () => {
    const a = new Assembly(new Movement()); a.install('plate');
    const r = a.check('mainspring'); expect(r.ok).toBe(false); if (!r.ok) expect(r.reason).toContain('Zemberek kovanı');
  });
  it('refuses the pallet fork while the spring is wound, accepts after release', () => {
    const { m, a } = kit('cannon'); m.winding = true; run(m, 1); m.winding = false;
    const r = a.check('pallet'); expect(r.ok).toBe(false); if (!r.ok) expect(r.reason).toContain('Boşalt');
    m.releasing = true; run(m, 4); expect(a.check('pallet').ok).toBe(true);
  });
  it('survives bad saved data and restores good data', () => {
    const a = new Assembly(new Movement());
    for (const t of [null, '', '{', '[]', '{"v":9}', '{"v":1,"parts":["balance","nope",3]}']) { a.load(t); expect(a.installed.size).toBe(0); }
    const { a: b } = kit('barrel'); a.load(b.save()); expect([...a.installed]).toEqual([...b.installed]);
  });
});
