import { describe, expect, it } from 'vitest';
import { addDays, buckets, changes, dayOf, headlines, sample, startOf, step, visitFlags, type Day, type Stats } from '../src/site/stats';

const day = (d: string, users: number, more: Partial<Day> = {}): Day => ({ day: d, users, visits: users * 2, week: 0, month: 0, fresh: 0, members: 0, ...more });
const stats = (today: string, days: Day[]): Stats => ({ today, days, members: 0, comments: 0, builds: [] });

describe('calendar', () => {
  it('starts weeks on Monday and handles month and year ends', () => {
    expect(startOf('2026-12-22', 'week')).toBe('2026-12-21'); expect(startOf('2026-12-27', 'week')).toBe('2026-12-21'); expect(startOf('2027-01-02', 'week')).toBe('2026-12-28');
    expect(step('2026-12-22', 'month', 1)).toBe('2027-01-01'); expect(step('2026-03-31', 'month', -1)).toBe('2026-02-01'); expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(dayOf(new Date('2026-12-22T21:30:00Z'))).toBe('2026-12-23'); // already the next day in Istanbul
  });
});

describe('visits', () => {
  const at = (s: string) => new Date(s);
  it('tells the first visit of a day, week and month apart', () => {
    expect(visitFlags(null, at('2026-12-22T10:00:00Z'))).toEqual({ today: true, week: true, month: true, ever: true });
    expect(visitFlags(at('2026-12-22T10:00:00Z'), at('2026-12-22T10:20:00Z'))).toBeNull();
    expect(visitFlags(at('2026-12-22T10:00:00Z'), at('2026-12-22T12:00:00Z'))).toEqual({ today: false, week: false, month: false, ever: false });
    expect(visitFlags(at('2026-12-22T20:55:00Z'), at('2026-12-22T21:05:00Z'))).toEqual({ today: true, week: false, month: false, ever: false }); // midnight passed
    expect(visitFlags(at('2026-12-27T10:00:00Z'), at('2026-12-28T10:00:00Z'))).toEqual({ today: true, week: true, month: false, ever: false });
    expect(visitFlags(at('2026-12-31T10:00:00Z'), at('2027-01-01T10:00:00Z'))).toEqual({ today: true, week: false, month: true, ever: false });
    expect(visitFlags(at('nonsense'), at('2026-12-22T10:00:00Z'))?.ever).toBe(true);
  });
  it('counts one person once a week and once a month, however often they come', () => {
    // The same browser every day from 1 October to 31 December.
    const days: Day[] = []; let last: Date | null = null;
    for (let t = at('2026-10-01T09:00:00Z'); t <= at('2026-12-31T09:00:00Z'); t = new Date(t.getTime() + 86_400_000)) { const f = visitFlags(last, t)!; days.push(day(dayOf(t), Number(f.today), { week: Number(f.week), month: Number(f.month), fresh: Number(f.ever) })); last = t; }
    const s = stats('2027-01-15', days);
    expect(buckets(s, 'month', '2026-10-01', '2026-12-31').map((b) => b.users)).toEqual([1, 1, 1]);
    expect(new Set(buckets(s, 'week', '2026-10-01', '2026-12-31').map((b) => b.users))).toEqual(new Set([1]));
    expect(buckets(s, 'month', '2026-10-01', '2026-12-31').reduce((n, b) => n + b.fresh, 0)).toBe(1);
  });
});

describe('ups and downs', () => {
  const days = [10, 10, 10, 10, 20, 20, 0, 40, 5].map((n, i) => day(addDays('2026-12-01', i), n)), s = stats('2026-12-09', days);
  it('fills empty days and marks the unfinished one', () => {
    const gap = buckets(stats('2026-12-09', [days[0]!, days[3]!]), 'day', '2026-12-01', '2026-12-05'); expect(gap.map((b) => b.users)).toEqual([10, 0, 0, 10, 0]);
    expect(buckets(s, 'day', '2026-12-08', '2026-12-09').map((b) => b.open)).toEqual([false, true]);
    expect(buckets(s, 'week', '2026-12-09', '2026-12-09')).toMatchObject([{ start: '2026-12-07', end: '2026-12-13', open: true }]);
  });
  it('compares each day with the one before, but never an unfinished one, a zero or the time before counting', () => {
    expect(changes(s, 'day', buckets(s, 'day', '2026-12-01', '2026-12-09'), 'users')).toEqual([null, 0, 0, 0, 1, 0, -1, null, null]);
    expect(changes(s, 'day', buckets(s, 'day', '2026-12-05', '2026-12-05'), 'users')).toEqual([1]);
  });
  it('compares the finished part of a range with as many days before it', () => {
    const h = headlines(s, 'day', buckets(s, 'day', '2026-12-05', '2026-12-09')); // four finished days, four before them
    expect(h.users).toEqual({ value: 20, change: 1 }); expect(h.visits).toEqual({ value: 170, change: 1 });
    expect(headlines(s, 'day', buckets(s, 'day', '2026-12-03', '2026-12-09')).users.change).toBeNull(); // not enough history
    expect(headlines(stats('2026-12-09', []), 'day', buckets(stats('2026-12-09', []), 'day', '2026-12-09', '2026-12-09')).users).toEqual({ value: 0, change: null });
  });
  it('has a believable sample', () => {
    const t = sample(new Date('2026-12-22T10:00:00Z')); expect(t.sample).toBe(true); expect(t.days.at(-1)!.day).toBe('2026-12-22');
    for (const d of t.days) { expect(d.users).toBeGreaterThanOrEqual(d.week); expect(d.week).toBeGreaterThanOrEqual(d.month); expect(d.month).toBeGreaterThanOrEqual(d.fresh); expect(d.visits).toBeGreaterThanOrEqual(d.users); }
  });
});
