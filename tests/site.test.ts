import rules from '../firebase/firestore.rules?raw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CALIBRE_IDS } from '../src/sim/calibres';
import { explain, foldName, Problem, USERNAME, type Backend, type Me } from '../src/site/backend';
import { HAND_BONUS, merge, nextRank, POINTS, rank, RANKS, total, worth } from '../src/site/points';
import { Session } from '../src/site/session';

describe('points', () => {
  it('match the server rules, which are the ones that count', () => {
    expect([...rules.matchAll(/worth\(b, '([\d-]+)', (\d+)\)/g)].map((m) => [m[1], +m[2]!])).toEqual(CALIBRE_IDS.map((id) => [id, POINTS[id]]));
    expect(rules).toContain(`b[id] ? ${HAND_BONUS} : 0`); expect(rules).toContain(`matches('${USERNAME.source}')`);
    for (const [, list] of rules.matchAll(/\[('\d{4}[^\]]*)\]/g)) expect(list!.replace(/'/g, '').split(', ')).toEqual(CALIBRE_IDS);
  });
  it('make a master of whoever builds them all by hand, and nobody sooner', () => {
    const all = CALIBRE_IDS.reduce((s, id) => s + worth(id, true), 0);
    expect(all).toBe(RANKS.at(-1)!.from);
    expect(rank(all).name).toBe('Başusta'); expect(rank(all - 1).name).toBe('Kıdemli usta'); expect(nextRank(all)).toBeUndefined();
    expect(rank(0).name).toBe('Çırak'); expect(rank(Math.min(...Object.values(POINTS))).name).toBe('Kalfa');
  });
  it('keep a hand bonus when lists are joined', () => {
    expect(merge({ '7001': true }, { '7001': false, '6497-1': false })).toEqual({ '7001': true, '6497-1': false });
    expect(total({ '7001': true, '6497-1': false })).toBe(300);
  });
});

it('server errors become sentences', () => {
  expect(explain({ code: 'auth/invalid-credential', message: 'Firebase: Error (auth/invalid-credential).' }).message).toBe('E-posta ya da şifre yanlış.');
  expect(explain('too_fast').message).toMatch(/Biraz bekleyip/); expect(explain({ code: 'resource-exhausted' }).message).toMatch(/Yarın/);
  expect(foldName('ÇIĞLIK_Şöförü')).toBe('ciglik_soforu'); expect(foldName('İstanbul')).toBe(foldName('ISTANBUL'));
  expect(explain(new TypeError('Failed to fetch')).message).toMatch(/Sunucuya ulaşılamadı/);
  const p = new Problem('x'); expect(explain(p)).toBe(p);
});

describe('session', () => {
  const kept = new Map<string, string>();
  beforeEach(() => { kept.clear(); vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v), removeItem: (k: string) => kept.delete(k) }); });
  const fake = (finish: Backend['finish']) => {
    let tell!: Parameters<Backend['watch']>[0];
    const visit = vi.fn(async (_: unknown) => {});
    const s = new Session({ mode: 'live', watch: (cb: typeof tell) => { tell = cb; cb(null); }, finish, visit } as unknown as Backend);
    return { s, visit, enter: (me: Me | null) => tell(me) };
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
  it('counts a visit, and tries again when the server was away', async () => {
    const { s, visit } = fake(async () => ada());
    visit.mockRejectedValueOnce(new Error('Failed to fetch'));
    await s.visit(); await s.visit(); await s.visit();
    expect(visit.mock.calls).toEqual([[{ today: true, week: true, month: true, ever: true }], [{ today: true, week: true, month: true, ever: true }]]);
  });
  it('does not lose a finished movement when the server is away', async () => {
    let up = false;
    const { s, enter } = fake(async (id, hand) => { if (!up) throw new Error('Failed to fetch'); return ada({ [id]: hand }); });
    enter(ada()); s.finish('6497-1', false); await flush();
    expect(s.points).toBe(100); expect(kept.get('saat-atolyesi:bitenler:a')).toContain('6497-1');
    up = true; enter(ada()); await flush();
    expect(s.points).toBe(100); expect(kept.size).toBe(0);
  });
  it('never hands one member’s work to the next', async () => {
    const sent: string[] = [], done: (() => void)[] = []; let who = 'a';
    const { s, enter } = fake((id, hand) => { const me = { ...ada({ [id]: hand }), id: who }; sent.push(`${who} ${id}`); return new Promise((go) => done.push(() => go(me))); });
    const come = (id: string) => { who = id; enter({ ...ada(), id }); };
    // Signs out while the server is still writing it down; the next one is here before the answer.
    come('a'); s.finish('7750', true); await flush(); enter(null); expect(s.points).toBe(0); come('b'); expect(s.points).toBe(0); s.finish('7001', false);
    done[0]!(); await flush(); expect(s.me?.id).toBe('b'); expect(sent).toEqual(['a 7750', 'b 7001']);
    done[1]!(); await flush(); expect(s.points).toBe(150); expect(kept.size).toBe(0);
  });
});
