/** What the admin page shows, worked out from daily totals. Days are ISO strings in Istanbul time; none of this knows who anyone is. */
export type Unit = 'day' | 'week' | 'month';
/** `week` and `month`: visitors for whom this day was the first of that week or month, so adding them up gives people, not days. */
export interface Day { day: string; visits: number; users: number; week: number; month: number; fresh: number; members: number }
export interface Stats { today: string; days: Day[]; members: number; comments: number; builds: { calibre: string; n: number; byHand: number }[]; sample?: boolean }
export interface Bucket { start: string; end: string; users: number; visits: number; fresh: number; members: number; /** still running */ open: boolean }
export type Measure = 'users' | 'visits' | 'fresh' | 'members';

const MS = 86_400_000;
const parse = (d: string) => new Date(`${d}T00:00:00Z`), iso = (d: Date) => d.toISOString().slice(0, 10);
const istanbul = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul', year: 'numeric', month: '2-digit', day: '2-digit' });
export const dayOf = (t: Date) => istanbul.format(t);
export const addDays = (d: string, n: number) => iso(new Date(parse(d).getTime() + n * MS));
/** Weeks start on Monday. */
export function startOf(d: string, unit: Unit) {
  if (unit === 'month') return `${d.slice(0, 7)}-01`;
  return unit === 'week' ? addDays(d, -((parse(d).getUTCDay() + 6) % 7)) : d;
}
/** Start of the unit `n` units later. */
export function step(d: string, unit: Unit, n: number) {
  const s = startOf(d, unit);
  if (unit !== 'month') return addDays(s, n * (unit === 'week' ? 7 : 1));
  const t = parse(s); t.setUTCMonth(t.getUTCMonth() + n); return iso(t);
}

/** Whole days, weeks or months from the one holding `from` to the one holding `to`, empty ones included. */
export function buckets(s: Stats, unit: Unit, from: string, to: string): Bucket[] {
  const at = new Map<string, Bucket>(), out: Bucket[] = [], people = ({ day: 'users', week: 'week', month: 'month' } as const)[unit];
  for (let a = startOf(from, unit); a <= to; a = step(a, unit, 1)) { const end = addDays(step(a, unit, 1), -1), b = { start: a, end, users: 0, visits: 0, fresh: 0, members: 0, open: end >= s.today }; at.set(a, b); out.push(b); }
  for (const d of s.days) { const b = at.get(startOf(d.day, unit)); if (!b) continue; b.users += d[people]; b.visits += d.visits; b.fresh += d.fresh; b.members += d.members; }
  return out;
}

/** 0.25 = a quarter more. Null when there is nothing to compare with. */
export const change = (now: number, before: number) => (before > 0 ? now / before - 1 : null);
/** Change of each bucket against the one before it. Unfinished ones and those before the count began have none. */
export function changes(s: Stats, unit: Unit, list: Bucket[], m: Measure): (number | null)[] {
  const first = s.days[0]?.day, prev = list[0] && buckets(s, unit, step(list[0].start, unit, -1), addDays(list[0].start, -1))[0];
  return list.map((b, i) => { const p = i ? list[i - 1]! : prev; return b.open || !p || !first || p.start < first ? null : change(b[m], p[m]); });
}

export interface Headline { value: number; change: number | null }
/**
 * The figures over the charts. People are an average per unit, because the same person may come in several of them;
 * the others are sums. The change compares the finished units with as many units right before them.
 */
export function headlines(s: Stats, unit: Unit, list: Bucket[]): Record<Measure, Headline> {
  const done = list.filter((b) => !b.open), n = done.length, first = s.days[0]?.day;
  const start = n ? step(done[0]!.start, unit, -n) : '', before = n && first && start >= first ? buckets(s, unit, start, addDays(done[0]!.start, -1)) : [];
  const sum = (l: Bucket[], m: Measure) => l.reduce((t, b) => t + b[m], 0);
  const one = (m: Measure): Headline => ({ value: m === 'users' ? sum(n ? done : list, m) / Math.max(1, n || list.length) : sum(list, m), change: before.length ? change(sum(done, m), sum(before, m)) : null });
  return { users: one('users'), visits: one('visits'), fresh: one('fresh'), members: one('members') };
}

/** What a browser reports when the page opens; null when it was here less than half an hour ago. */
export function visitFlags(last: Date | null, now: Date) {
  const a = last && !Number.isNaN(last.getTime()) ? dayOf(last) : null, b = dayOf(now);
  if (a === b && now.getTime() - last!.getTime() < 30 * 60_000) return null;
  const isNew = (u: Unit) => !a || startOf(a, u) !== startOf(b, u);
  return { today: isNew('day'), week: isNew('week'), month: isNew('month'), ever: !a };
}

/** Made-up numbers for the demo, always the same shape and always ending today. The page says so. */
export function sample(now: Date): Stats {
  const today = dayOf(now), N = 430, days: Day[] = [], noise = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  for (let i = 0; i <= N; i++) {
    const day = addDays(today, i - N), wd = (parse(day).getUTCDay() + 6) % 7, grown = 24 + 95 * (i / N) ** 1.4, dip = i > N - 150 && i < N - 105 ? 0.68 : 1;
    const users = Math.round(grown * dip * (wd > 4 ? 1.3 : 1) * (0.84 + 0.32 * noise(i, 1)) * (i === N ? 0.45 : 1));
    const week = Math.round(users * Math.max(0.5, 1 - 0.085 * wd)), dom = Number(day.slice(8)), month = Math.round(Math.min(week, users * Math.max(0.4, 1 - 0.022 * dom)));
    days.push({ day, users, week, month, fresh: Math.round(month * 0.72), visits: Math.round(users * (1.25 + 0.25 * noise(i, 2))), members: Math.round(users * 0.05 * noise(i, 3) * 2) });
  }
  const members = days.reduce((t, d) => t + d.members, 0);
  return { today, days, members, comments: Math.round(members * 0.31), sample: true, builds: [['6497-1', 0.62, 0.41], ['6498-1', 0.27, 0.12], ['7001', 0.19, 0.08], ['2824-2', 0.11, 0.05], ['2893-2', 0.06, 0.03], ['7750', 0.04, 0.02]].map(([calibre, n, h]) => ({ calibre: String(calibre), n: Math.round(members * Number(n)), byHand: Math.round(members * Number(h)) })) };
}
