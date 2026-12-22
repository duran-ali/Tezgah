import { describe, expect, it } from 'vitest';
import { dist, mod, toothPhase, type CalibreId, type PartId } from '../src/sim/calibre';
import { CALIBRE_IDS, calibre } from '../src/sim/calibres';
import { DEG, TAU } from '../src/sim/constants';
import { beatProgress } from '../src/sim/escapement';
import { SPRING_POINTS } from '../src/sim/mainspring';
import { ALL_CAPS, Movement, dateTravel } from '../src/sim/movement';
import { Assembly } from '../src/sim/assembly';

const kit = (id: CalibreId, upTo?: PartId) => {
  const m = new Movement(calibre(id)); const a = new Assembly(m);
  for (const p of m.cal.parts) { expect(a.install(p.id), p.id).toEqual({ ok: true }); if (p.id === upTo) break; }
  return { m, a };
};
const run = (m: Movement, s: number, dt = 1 / 60) => { for (let t = 0; t < s; t += dt) m.step(dt); };
const windFull = (m: Movement) => { m.winding = true; for (let i = 0; i < 40 && !m.full; i++) run(m, 1); m.winding = false; };

describe.each(CALIBRE_IDS)('calibre %s', (id) => {
  const c = calibre(id), s = c.spec, B = c.beat;

  describe('gear train', () => {
    it('gives the stated beat rate', () => {
      const e = Math.abs(c.solve({ fourth: 60 * TAU }).escape!) / TAU;
      expect(e * s.escape.teeth * 2).toBeCloseTo(s.beatsPerHour, 6);
    });
    it('turns seconds, minutes and hours at the right rates, all clockwise', () => {
      const m = new Movement(c); m.trainTime = 3600;
      const a = m.angles();
      expect(a.fourth).toBeCloseTo(60 * TAU); expect(a.centre).toBeCloseTo(TAU); expect(a.cannon).toBeCloseTo(TAU); expect(a.hour).toBeCloseTo(TAU / 12);
      m.trainTime = B; expect(m.angles().escape).toBeCloseTo(-Math.PI / s.escape.teeth);
    });
    it('meshes tooth into gap at every contact, also after turning', () => {
      const m = new Movement(c); m.trainTime = 12345.678; m.rotor = 3.3; (m as unknown as { ratchetTurns: number }).ratchetTurns = 1.234;
      const a = m.angles();
      for (const [g, h] of s.meshes) {
        const G = c.gear(g), H = c.gear(h), p = c.axis(G.axis), q = c.axis(H.axis);
        const th = Math.atan2(q[1] - p[1], q[0] - p[0]);
        const sum = toothPhase(th, a[G.shaft] + c.phase[g]!, G.z) + toothPhase(th + Math.PI, a[H.shaft] + c.phase[h]!, H.z);
        expect(Math.abs(mod(sum, 1) - 0.5), `${g}-${h}`).toBeLessThan(1e-6);
        // A gear that drives two others carries the axis reading error in its radius.
        expect(Math.abs(c.pitch[g]! + c.pitch[h]! - dist(p, q)), `${g}-${h}`).toBeLessThan(0.06);
      }
    });
    it('has the pallet on the escape-balance line at a workable distance', () => {
      const d = dist(c.axis('escape'), c.axis('pallet'));
      expect(d / s.escape.radius).toBeGreaterThan(1.1); expect(d / s.escape.radius).toBeLessThan(1.18);
      expect(d + dist(c.axis('pallet'), c.axis('balance'))).toBeCloseTo(dist(c.axis('escape'), c.axis('balance')), 2);
      // The two pallet stones catch teeth half a pitch out of step.
      expect(mod(s.escape.span, 1)).toBe(0.5);
    });
  });

  describe('escapement', () => {
    const { pose, bank } = c.escapement;
    it('advances half a tooth per beat, ends exactly, swaps the lever', () => {
      expect(beatProgress(0)).toBe(0); expect(beatProgress(1)).toBe(1);
      const A = 270 * DEG, [x, y, z] = [pose(-Math.PI / 2, A), pose(Math.PI / 2, A), pose(1.5 * Math.PI, A)];
      expect([x.beats, y.beats, z.beats]).toEqual([0, 1, 2]);
      expect(x.lever).toBeCloseTo(bank); expect(y.lever).toBeCloseTo(-bank); expect(z.lever).toBeCloseTo(bank);
      expect(bank / DEG).toBeGreaterThan(4); expect(bank / DEG).toBeLessThan(7);
    });
    it('is continuous', () => {
      let p = pose(-1.5, 4.7), worstBeat = 0, worstLever = 0;
      for (let ph = -1.5; ph < 9; ph += 1e-4) {
        const q = pose(ph, 4.7);
        worstBeat = Math.max(worstBeat, Math.abs(q.beats - p.beats)); worstLever = Math.max(worstLever, Math.abs(q.lever - p.lever));
        p = q;
      }
      expect(worstBeat).toBeLessThan(0.02); expect(worstLever).toBeLessThan(0.002);
    });
  });

  it('mainspring adds exactly one coil per winding turn and stays in the drum', () => {
    const b = new Float32Array(SPRING_POINTS * 2), { arborR, drumR } = s.spring;
    for (const w of [0, 1, 3, c.windTurns]) {
      expect(c.spring.shape(w, b)).toBeCloseTo(c.spring.relaxed + w, 3);
      const r = Array.from({ length: SPRING_POINTS }, (_, i) => b[i * 2]!);
      expect(Math.min(...r)).toBeGreaterThan(arborR - 0.01); expect(Math.max(...r)).toBeLessThan(drumR + 0.01);
      expect(b[SPRING_POINTS * 2 - 1]).toBeCloseTo(0, 4);
    }
  });

  describe('running', () => {
    it('ticks at its rate and keeps time', () => {
      const { m } = kit(id); windFull(m); let ticks = 0; m.onTick = () => ticks++;
      expect(m.start()).toBe(true); const t0 = m.trainTime; run(m, 60);
      expect(Math.abs(ticks - 60 / B)).toBeLessThanOrEqual(2);
      expect(Math.abs(m.trainTime - t0 - 60)).toBeLessThan(0.3);
    });
    it('clamps winding at the power reserve', () => {
      const { m } = kit(id); windFull(m); m.winding = true; run(m, 5);
      expect(m.hoursLeft).toBeCloseTo(s.reserveHours); expect(m.full).toBe(true);
    });
    it('runs for its reserve, stops cleanly, and can be rewound', () => {
      const { m } = kit(id); windFull(m); m.speed = 3600; m.start(); const t0 = m.trainTime; run(m, 75);
      expect(m.running).toBe(false); expect(m.wind).toBeLessThan(0.02);
      const h = (m.trainTime - t0) / 3600; expect(h).toBeGreaterThan(s.reserveHours - 1.2); expect(h).toBeLessThan(s.reserveHours + 0.2);
      m.speed = 1; windFull(m); expect(m.start()).toBe(true);
    });
    it('does not jump after the tab was hidden or when leaving fast-forward', () => {
      const { m } = kit(id); windFull(m); m.start(); run(m, 2); let t = m.trainTime; m.step(600); expect(m.trainTime - t).toBeLessThan(0.5);
      m.speed = 60; run(m, 3); m.speed = 1; t = m.trainTime; m.step(1 / 60); expect(Math.abs(m.trainTime - t)).toBeLessThan(0.45);
    });
    it('unwinds freely without an escapement and locks with only the pallet fork', () => {
      const { m, a } = kit(id, s.windParts?.at(-1) ?? 'ratchet'); expect(m.caps.mode).toBe('freewheel'); windFull(m); m.start(); run(m, 25);
      expect(m.wind).toBe(0); expect(m.running).toBe(false);
      for (const p of c.parts) { if (!a.installed.has(p.id)) expect(a.install(p.id).ok).toBe(true); if (p.id === 'palletBridge') break; }
      windFull(m); m.start(); const w = m.wind; run(m, 5); expect(m.running).toBe(false); expect(m.wind).toBeCloseTo(w);
    });
    it('sets the hands only with the crown pulled', () => {
      const { m } = kit(id); m.turnHands(1); expect(m.angles().cannon).toBe(0);
      m.setCrown('set'); m.turnHands(TAU); expect(m.displayTime).toBeCloseTo(3600); expect(m.angles().centre).toBeCloseTo(0);
    });
    it('is empty again after a reset', () => {
      const { m } = kit(id); windFull(m); m.start(); run(m, 3); m.reset();
      const a = m.angles(); expect(a.arbor).toBeCloseTo(0); expect(a.fourth).toBe(0); expect(a.crown).toBeCloseTo(0); expect(m.running).toBe(false); expect(m.wind).toBe(0);
    });
  });

  describe('assembly', () => {
    it('lists every part once, with requirements that come earlier', () => {
      const seen = new Set<PartId>();
      for (const p of c.parts) { expect(seen.has(p.id), p.id).toBe(false); for (const r of p.requires) expect(seen.has(r), `${p.id} needs ${r}`).toBe(true); seen.add(p.id); expect(p.name && p.how && p.why).toBeTruthy(); }
    });
    it('refuses parts out of order and says what is missing', () => {
      const a = new Assembly(new Movement(c)); a.install('plate');
      const r = a.check('mainspring'); expect(r.ok).toBe(false); if (!r.ok) expect(r.reason).toContain('Zemberek kovanı');
    });
    it('refuses the pallet fork while the spring is wound, accepts after release', () => {
      const { m, a } = kit(id, c.parts[c.parts.findIndex((p) => p.id === 'pallet') - 1]!.id); m.winding = true; run(m, 1); m.winding = false;
      const r = a.check('pallet'); expect(r.ok).toBe(false); if (!r.ok) expect(r.reason).toContain('Boşalt');
      m.releasing = true; run(m, 4); expect(a.check('pallet').ok).toBe(true);
    });
    it('survives bad saved data and restores good data', () => {
      const a = new Assembly(new Movement(c));
      for (const t of [null, '', '{', '[]', '{"v":9}', '{"v":1,"parts":["balance","nope",3]}']) { a.load(t); expect(a.installed.size).toBe(0); }
      const { a: b } = kit(id, 'barrel'); a.load(b.save()); expect([...a.installed]).toEqual([...b.installed]);
    });
    it('ends with every ability the calibre has', () => { expect(kit(id).m.caps).toEqual(ALL_CAPS(c)); });
  });
});

describe('2824-2 self-winding', () => {
  it('winds whichever way the rotor turns, always in the same direction', () => {
    const { m } = kit('2824-2'); const seen = [0, 0]; let last = m.angles();
    m.shaking = true;
    for (let i = 0; i < 600; i++) {
      m.step(1 / 60); const a = m.angles(), d = a.rotor - last.rotor;
      if (Math.abs(d) > 1e-6) {
        seen[d > 0 ? 0 : 1]!++;
        expect(a.arbor).toBeLessThan(last.arbor);
        // Exactly one reversing wheel is coupled: its two discs turn together, the other overruns.
        const up = [a.reverserUp - last.reverserUp, a.auxUp - last.auxUp], low = [a.reverserLow - last.reverserLow, a.auxLow - last.auxLow];
        const k = d < 0 ? 0 : 1;
        expect(up[k]! / low[k]!).toBeCloseTo(1, 5); expect(up[1 - k]! / low[1 - k]!).toBeCloseTo(-1, 5);
      }
      last = a;
    }
    expect(seen[0]).toBeGreaterThan(100); expect(seen[1]).toBeGreaterThan(100);
    expect(m.hoursLeft).toBeGreaterThan(0.2); expect(m.hoursLeft).toBeLessThan(1);
  });
  it('slips instead of overwinding', () => {
    const { m } = kit('2824-2'); windFull(m); const a = m.angles().arbor; m.winding = true; run(m, 2);
    expect(m.wind).toBeCloseTo(m.cal.windTurns); expect(m.angles().arbor).toBeLessThan(a - 1); expect(m.angles().slip).toBeLessThan(-1);
  });
  it('comes to rest when left alone', () => { const { m } = kit('2824-2'); m.shaking = true; run(m, 3); m.shaking = false; run(m, 60); const r = m.rotor; run(m, 1); expect(Math.abs(m.rotor - r)).toBeLessThan(0.01); });
});

describe('2824-2 date and stop lever', () => {
  it('changes once at midnight and stays put by day', () => {
    expect(dateTravel(12 * 3600)).toBe(0); expect(dateTravel(22 * 3600)).toBe(0);
    expect(dateTravel(86400 - 2)).toBeLessThan(0.5); expect(dateTravel(86400)).toBe(1); expect(dateTravel(86400 * 3 + 60)).toBe(3);
    const { m } = kit('2824-2'); m.setCrown('set'); expect(m.date).toBe(1);
    m.turnHands(23.9 * TAU); expect(m.date).toBe(1); m.turnHands(0.2 * TAU); expect(m.date).toBe(2);
    m.turnHands(24 * 30 * TAU); expect(m.date).toBe(1); m.turnHands(-1 * TAU); expect(m.date).toBe(31);
  });
  it('turns the date wheel once a day', () => { const { m } = kit('2824-2'); m.trainTime = 86400; expect(m.angles().dateWheel).toBeCloseTo(TAU); });
  it('quick-sets only in the middle crown position, without moving the hands', () => {
    const { m } = kit('2824-2'); m.turnDate(1); expect(m.date).toBe(1);
    m.setCrown('date'); const t = m.displayTime; for (let i = 0; i < 40; i++) m.turnDate(0.1); m.settleDate(); expect(m.date).toBe(5); expect(m.displayTime).toBe(t);
    m.turnHands(1); expect(m.displayTime).toBe(t);
  });
  it('stops the seconds while the crown is out and goes on afterwards', () => {
    const { m } = kit('2824-2'); windFull(m); m.start(); run(m, 5); m.setCrown('set'); const t = m.trainTime; run(m, 3);
    expect(m.trainTime).toBe(t); expect(m.running).toBe(true); expect(m.amplitude).toBe(0);
    m.setCrown('wind'); run(m, 5); expect(m.trainTime - t).toBeGreaterThan(4.4); expect(m.trainTime - t).toBeLessThan(5.5);
  });
  it('has no stop lever in the hand-wound calibres', () => { const { m } = kit('6497-1'); windFull(m); m.start(); run(m, 1); m.setCrown('set'); const t = m.trainTime; run(m, 2); expect(m.trainTime).toBeGreaterThan(t + 1.5); });
});

describe('2893-2', () => {
  const HOUR = 3600, stepped = (m: Movement, hours: number) => { for (let i = 0; i < hours * 10; i++) m.turnGmt(0.1); m.settleDate(); };
  it('turns the 24-hour hand once a day, at exactly half the speed of the hour hand', () => {
    const { m } = kit('2893-2'); m.trainTime = 86400; const a = m.angles();
    expect(a.gmt).toBeCloseTo(TAU, 9); expect(a.hour).toBeCloseTo(2 * TAU, 9); expect(a.dateWheel).toBeCloseTo(TAU, 9);
    // Left alone, the hour star stays on its wheel: the gears agree with the clock.
    expect(a.hourStar).toBeCloseTo(a.hourDriver, 9);
  });
  it('moves the 24-hour hand in whole hours without touching the time or the date', () => {
    const { m } = kit('2893-2'); m.trainTime = 10.5 * HOUR; m.turnGmt(1); expect(m.gmtTime).toBe(10.5 * HOUR);
    m.setCrown('date'); const t = m.displayTime, before = m.angles();
    m.turnGmt(0.1); expect(m.gmtTime).toBe(t); // the jumper still holds the star
    m.turnGmt(0.5); expect(m.gmtTime).toBe(t + HOUR); m.settleDate(); expect(m.gmtTime).toBe(t + HOUR);
    stepped(m, 6); expect(m.gmtTime).toBeCloseTo(t + 7 * HOUR, 6); expect(m.displayTime).toBe(t); expect(m.date).toBe(1);
    const a = m.angles();
    expect((a.hourStar - a.hourDriver) / DEG).toBeCloseTo(-7 * 40, 6);
    for (const k of ['hour', 'cannon', 'fourth', 'dateWheel'] as const) expect(a[k]).toBe(before[k]);
    // The crown really drives it: one turn of the corrector is 24 hours.
    expect((a.corrector * 24) / TAU).toBeCloseTo(-7, 6);
    m.setCrown('wind'); m.trainTime += 2 * HOUR; expect(m.gmtTime).toBeCloseTo(t + 9 * HOUR, 6);
  });
  it('sets both hands together in the outer crown position', () => {
    const { m } = kit('2893-2'); m.setCrown('date'); stepped(m, 3); m.setCrown('set'); m.turnHands(5 * TAU);
    expect(m.displayTime).toBeCloseTo(5 * HOUR); expect(m.gmtTime).toBeCloseTo(8 * HOUR);
  });
  it('sets the date with the crown turned the other way, one day per finger, and leaves the 24-hour hand alone', () => {
    const { m } = kit('2893-2'); m.setCrown('date'); for (let i = 0; i < 40; i++) m.turnDate(0.1); m.settleDate();
    expect(m.date).toBe(5); expect(m.gmtTime).toBe(0); expect(m.angles().corrector).toBeCloseTo(TAU);
    run(m, 0.5); expect(m.angles().lean).toBeCloseTo(1, 3); m.turnGmt(1); run(m, 0.5); expect(m.angles().lean).toBeCloseTo(-1, 3);
    m.setCrown('wind'); run(m, 0.5); expect(m.angles().lean).toBeCloseTo(0, 3);
  });
  it('changes the date at midnight of the main time, not of the second time zone', () => {
    const { m } = kit('2893-2'); m.setCrown('date'); stepped(m, 5); m.setCrown('set'); m.turnHands(20 * TAU);
    expect(m.gmtTime).toBeCloseTo(25 * HOUR); expect(m.date).toBe(1); m.turnHands(4.1 * TAU); expect(m.date).toBe(2);
  });
  it('stops the balance while the crown is fully out', () => {
    const { m } = kit('2893-2'); windFull(m); m.start(); run(m, 5); m.setCrown('date'); const t0 = m.trainTime; run(m, 2); expect(m.trainTime - t0).toBeGreaterThan(1.7);
    m.setCrown('set'); const t = m.trainTime; run(m, 3); expect(m.trainTime).toBe(t); expect(m.amplitude).toBe(0);
    m.setCrown('wind'); run(m, 5); expect(m.trainTime - t).toBeGreaterThan(4.4); expect(m.trainTime - t).toBeLessThan(5.5);
  });
  it('winds whichever way the rotor turns: one disc of the reversing wheel always goes the right way', () => {
    const { m } = kit('2893-2'); const seen = [0, 0]; let last = m.angles(); m.shaking = true;
    for (let i = 0; i < 600; i++) {
      m.step(1 / 60); const a = m.angles(), d = a.rotor - last.rotor;
      if (Math.abs(d) > 1e-6) {
        const k = d > 0 ? 0 : 1; seen[k]!++;
        expect(a.arbor).toBeLessThan(last.arbor);
        const low = a.reverserLow - last.reverserLow, discs = [a.reverserUp - last.reverserUp, a.reverserB - last.reverserB];
        expect(discs[0]! / discs[1]!).toBeCloseTo(-1, 9);
        expect(Math.max(discs[0]! / low, discs[1]! / low)).toBeCloseTo(1, 5);
      }
      last = a;
    }
    expect(seen[0]).toBeGreaterThan(100); expect(seen[1]).toBeGreaterThan(100); expect(m.hoursLeft).toBeGreaterThan(0.2); expect(m.hoursLeft).toBeLessThan(1);
  });
  it('cannot be wound before the train bridge closes the chain', () => {
    expect(kit('2893-2', 'ratchet').m.caps.canWind).toBe(false); expect(kit('2893-2', 'trainBridge').m.caps.mode).toBe('freewheel');
    expect(kit('2893-2', 'hourWheel').m.caps).toMatchObject({ date: true, gmt: false }); expect(kit('2893-2', 'gmtWheel').m.caps.gmt).toBe(true);
  });
});

describe('7750 chronograph', () => {
  const ticking = () => { const { m } = kit('7750'); windFull(m); expect(m.start()).toBe(true); run(m, 2); return m; };
  it('needs its last spring before the pushers do anything', () => {
    const { m } = kit('7750', 'minuteJumper'); expect(m.caps.chronograph).toBe(false); expect(m.pushStart()).toBe(false); expect(m.chrono).toBe('zero');
    expect(kit('7750', 'clutchSpring').m.caps.chronograph).toBe(true);
  });
  it('starts, stops and goes on while the watch keeps running', () => {
    const m = ticking(), t0 = m.trainTime;
    m.pushStart(); run(m, 10); expect(m.chronoTime).toBeGreaterThan(9.8); expect(m.chronoTime).toBeLessThan(10.2); expect(m.angles().clutch).toBeGreaterThan(0.99); expect(m.angles().hammer).toBeLessThan(0.01);
    m.pushStart(); const held = m.chronoTime; run(m, 5); expect(m.chronoTime).toBe(held); expect(m.angles().brake).toBeGreaterThan(0.99); expect(m.trainTime - t0).toBeGreaterThan(14.8);
    m.pushStart(); run(m, 5); expect(m.chronoTime).toBeGreaterThan(held + 4.8);
  });
  it('blocks the reset while it runs and flies back to zero from a stop', () => {
    const m = ticking(); m.pushStart(); run(m, 7);
    expect(m.pushReset()).toBe(false); expect(m.chronoTime).toBeGreaterThan(6.8);
    m.pushStart(); run(m, 0.5); expect(m.pushReset()).toBe(true); run(m, 0.5);
    const a = m.angles(); expect(m.chronoTime).toBe(0); expect(a.hammer).toBeGreaterThan(0.99);
    for (const k of ['chrono', 'minuteCounter', 'hourCounter'] as const) expect(Math.abs(a[k]), k).toBeLessThan(1e-9);
  });
  it('turns home the shorter way without a jump', () => {
    const m = ticking(); m.pushStart(); run(m, 1); m.chronoTime = 45 + 60 * 20; m.pushStart(); const before = m.angles().chrono; m.pushReset();
    const at = mod(m.angles().chrono - before + Math.PI, TAU) - Math.PI; expect(Math.abs(at)).toBeLessThan(1e-6);
    let last = m.angles().chrono; expect(last).toBeCloseTo(-TAU / 4, 1);
    for (let i = 0; i < 12; i++) { m.step(0.01); const now = m.angles().chrono; expect(now).toBeGreaterThanOrEqual(last - 1e-9); last = now; }
    expect(last).toBeCloseTo(0);
  });
  it('counts 30 minutes and 12 hours to a turn, the minutes in jumps', () => {
    const { m } = kit('7750'); const at = (s: number) => { m.chronoTime = s; return m.angles(); };
    expect(at(1800.5).minuteCounter).toBeCloseTo(TAU); expect(at(43200).hourCounter).toBeCloseTo(TAU); expect(at(60).chrono).toBeCloseTo(TAU);
    expect(at(30).minuteCounter).toBe(0); expect(at(58).minuteCounter).toBe(0); expect(at(61).minuteCounter).toBeCloseTo(TAU / 30); expect(at(118).minuteCounter).toBeCloseTo(TAU / 30);
  });
  it('holds the hour counter while the barrel goes on turning its lower wheel', () => {
    const { m } = kit('7750'); const a = m.angles(); m.trainTime = 43200; const b = m.angles();
    expect(b.hourCounter).toBe(a.hourCounter); expect(Math.abs(b.hourDrive - a.hourDrive)).toBeGreaterThan(1);
    // Running, the lower wheel would carry the counter round in 12 hours, within a few per cent of slip.
    expect(Math.abs(b.hourDrive - a.hourDrive) / TAU).toBeGreaterThan(0.9); expect(Math.abs(b.hourDrive - a.hourDrive) / TAU).toBeLessThan(1.1); expect(b.hourDrive).toBeGreaterThan(a.hourDrive);
  });
  it('costs the balance some amplitude', () => { const m = ticking(); run(m, 6); const free = m.amplitude; m.pushStart(); run(m, 6); expect(m.amplitude).toBeLessThan(free * 0.97); });
});

describe('7750 day and winding', () => {
  it('changes day and date together at midnight', () => {
    const { m } = kit('7750'); m.trainTime = 86390; expect([m.day, m.date]).toEqual([0, 1]); m.trainTime = 86401; expect([m.day, m.date]).toEqual([1, 2]);
    m.trainTime = 86400 * 7 + 60; expect([m.day, m.date]).toEqual([0, 8]);
  });
  it('sets the day and the date apart from each other', () => {
    const { m } = kit('7750'); m.turnDay(1); m.turnDate(1); expect([m.day, m.date]).toEqual([0, 1]);
    m.setCrown('date'); for (let i = 0; i < 60; i++) m.turnDay(0.05); m.settleDate(); expect([m.day, m.date]).toEqual([3, 1]);
    for (let i = 0; i < 40; i++) m.turnDate(0.05); m.settleDate(); expect([m.day, m.date]).toEqual([3, 3]);
  });
  it('turns both calendar wheels once a day', () => { const { m } = kit('7750'); m.trainTime = 86400; const a = m.angles(); expect(a.dateWheel).toBeCloseTo(TAU); expect(a.dayWheel).toBeCloseTo(TAU); });
  it('winds in one direction of the rotor only', () => {
    const { m } = kit('7750'); m.shaking = true; let up = 0, idle = 0;
    for (let i = 0; i < 3000; i++) { const r = m.rotor, w = m.wind; m.step(1 / 240); const d = m.rotor - r; if (Math.abs(d) < 1e-3 || m.full) continue; if (d < 0) up += m.wind - w; else idle += m.wind - w; }
    expect(up).toBeGreaterThan(0.01); expect(idle).toBeLessThan(up * 0.05);
  });
});

it('reaches the wanted date late in the evening, while the hands already drag the ring', () => {
  for (const id of ['2824-2', '2893-2', '7750'] as const) for (const clock of [22.7, 23.5, 23.99]) {
    const m = new Movement(calibre(id)); m.caps = ALL_CAPS(m.cal); m.trainTime = clock * 3600; m.setCrown('date');
    for (let i = 0; i < 2000 && m.date !== 22; i++) m.turnDate(0.066);
    m.settleDate(); expect([id, clock, m.date]).toEqual([id, clock, 22]);
  }
});
