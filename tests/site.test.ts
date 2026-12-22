import sql from '../supabase/migrations/20261222120000_site.sql?raw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CALIBRE_IDS } from '../src/sim/calibres';
import { explain, Problem, USERNAME, type Backend, type Me } from '../src/site/backend';
import { HAND_BONUS, merge, nextRank, POINTS, rank, RANKS, total, worth } from '../src/site/points';
import { Session } from '../src/site/session';

describe('points', () => {
  it('match the database, which is the one that counts', () => {
    const rows = [...sql.matchAll(/\('(\d{4}(?:-\d)?)', (\d+), (\d+)\)/g)].map((m) => [m[1], +m[2]!, +m[3]!]);
    expect(rows).toEqual(CALIBRE_IDS.map((id) => [id, POINTS[id], HAND_BONUS]));
    expect(sql).toContain(USERNAME.source.replace('^', "'^"));
  });
  it('make a master of whoever builds all four by hand, and nobody sooner', () => {
    const all = CALIBRE_IDS.reduce((s, id) => s + worth(id, true), 0);
    expect(all).toBe(RANKS.at(-1)!.from);
    expect(rank(all).name).toBe('Başusta'); expect(rank(all - 1).name).toBe('Usta'); expect(nextRank(all)).toBeUndefined();
    expect(rank(0).name).toBe('Çırak'); expect(rank(Math.min(...Object.values(POINTS))).name).toBe('Kalfa');
  });
  it('keep a hand bonus when lists are joined', () => {
    expect(merge({ '7001': true }, { '7001': false, '6497-1': false })).toEqual({ '7001': true, '6497-1': false });
    expect(total({ '7001': true, '6497-1': false })).toBe(300);
  });
});

it('server errors become sentences', () => {
  expect(explain({ message: 'Invalid login credentials' }).message).toBe('E-posta ya da şifre yanlış.');
  expect(explain({ code: 'P0001', message: 'too_fast' }).message).toMatch(/20 saniye/);
  expect(explain(new TypeError('Failed to fetch')).message).toMatch(/Sunucuya ulaşılamadı/);
  const p = new Problem('x'); expect(explain(p)).toBe(p);
});

describe('session', () => {
  const kept = new Map<string, string>();
  beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) }); });
  const fake = (finish: Backend['finish']) => {
    let tell!: Parameters<Backend['watch']>[0];
    const visit = vi.fn(async () => {});
    const s = new Session({ mode: 'live', watch: (cb: typeof tell) => { tell = cb; cb(null, false); }, finish, visit } as unknown as Backend);
    return { s, visit, enter: (me: Me | null) => tell(me, false) };
  };
  const flush = () => new Promise((r) => setTimeout(r));
  const ada = (builds = {}): Me => ({ id: 'a', username: 'ada', admin: false, builds });

  it('keeps a guest’s work here and hands it over once on sign-in', async () => {
    const sent: unknown[] = []; let builds = {};
    const { s, enter } = fake(async (id, hand) => { sent.push([id, hand]); builds = { ...builds, [id]: hand }; return ada(builds); });
    expect(s.finish('7001', true)).toBe(200); expect(s.finish('7001', true)).toBe(0); expect(s.points).toBe(200);
    await flush(); expect(sent).toEqual([]);
    enter(ada()); await flush();
    expect(sent).toEqual([['7001', true]]); expect(s.points).toBe(200); expect(kept.has('saat-atolyesi:bitenler')).toBe(false);
    // The next person at this browser starts from zero.
    enter(null); await flush(); expect(s.points).toBe(0);
  });
  it('counts a browser once a day, and tries again when the server was away', async () => {
    const { s, visit } = fake(async () => ada());
    visit.mockRejectedValueOnce(new Error('Failed to fetch'));
    await s.visit(); expect(visit).toHaveBeenCalledTimes(1);
    await s.visit(); await s.visit(); expect(visit).toHaveBeenCalledTimes(2);
  });
  it('does not lose a finished movement when the server is away', async () => {
    let up = false;
    const { s, enter } = fake(async (id, hand) => { if (!up) throw new Error('Failed to fetch'); return ada({ [id]: hand }); });
    enter(ada()); s.finish('6497-1', false); await flush();
    expect(s.points).toBe(100); expect(kept.get('saat-atolyesi:bitenler')).toContain('6497-1');
    up = true; enter(ada()); await flush();
    expect(s.points).toBe(100); expect(kept.has('saat-atolyesi:bitenler')).toBe(false);
  });
});
