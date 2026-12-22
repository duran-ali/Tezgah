import './admin.css';
import { el } from '../ui/dom';
import { explain, MEMBERS, PAGE, type Comment, type Member } from './backend';
import { Chart, type Point } from './chart';
import { DEMO } from './config';
import type { Session } from './session';
import { addDays, buckets, changes, headlines, startOf, step, type Bucket, type Measure, type Stats, type Unit } from './stats';

const n = (v: number, digits = 0) => v.toLocaleString('tr-TR', { maximumFractionDigits: digits });
const percent = (v: number) => `${v < 0 ? '-' : ''}%${n(Math.abs(v) * 100, Math.abs(v) < 0.1 && Math.abs(v * 100) % 1 > 0.05 ? 1 : 0)}`;
const said = (v: number) => (Math.abs(v) < 0.0005 ? 'değişmedi' : `${percent(Math.abs(v))} ${v > 0 ? 'arttı' : 'azaldı'}`);
const date = (d: string, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('tr-TR', { timeZone: 'UTC', ...o }).format(new Date(`${d}T00:00:00Z`));
const DAY = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
const SHORT = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });

const UNITS: Record<Unit, { tab: string; one: string; to: string; ranges: number[] }> = {
  day: { tab: 'Günlük', one: 'gün', to: 'güne', ranges: [14, 30, 90] },
  week: { tab: 'Haftalık', one: 'hafta', to: 'haftaya', ranges: [12, 26, 52] },
  month: { tab: 'Aylık', one: 'ay', to: 'aya', ranges: [6, 12, 24] },
};
/** More columns than this cannot be told apart, so a longer range moves to the next unit. */
const MOST = 92;
const MEASURES: Record<Measure, { tile: (u: string) => string; chart: string; unit: string }> = {
  users: { tile: (u) => `Kullanıcı, ${u} ortalama`, chart: 'kullanıcı sayısı', unit: 'kullanıcı' },
  visits: { tile: () => 'Ziyaret', chart: 'ziyaret sayısı', unit: 'ziyaret' },
  fresh: { tile: () => 'İlk kez gelen', chart: 'ilk kez gelen sayısı', unit: 'ilk kez gelen' },
  members: { tile: () => 'Yeni üye', chart: 'yeni üye sayısı', unit: 'yeni üye' },
};
function span(b: Bucket, unit: Unit, short: boolean) {
  const y = short ? {} : { year: 'numeric' } as const, month = short ? 'short' : 'long';
  if (unit === 'month') return date(b.start, { month, year: short ? '2-digit' : 'numeric' });
  if (unit === 'day' || short) return date(b.start, { day: 'numeric', month, ...y });
  return b.start.slice(0, 7) === b.end.slice(0, 7) ? `${Number(b.start.slice(8))} - ${date(b.end, { day: 'numeric', month, ...y })}` : `${date(b.start, { day: 'numeric', month, ...(b.start.slice(0, 4) === b.end.slice(0, 4) ? {} : y) })} - ${date(b.end, { day: 'numeric', month, ...y })}`;
}

type Tab = 'ozet' | 'yorumlar' | 'uyeler';
/** The admin page: visits, comments, members. */
export function panel(s: Session, leave: () => void): HTMLElement[] {
  const body = el('div.body'), tabs = el('div.tabs', { role: 'group', 'aria-label': 'Bölüm' });
  // Read once for as long as the page is open: it costs hundreds of the free daily reads.
  let once: Promise<Stats> | null = null; const stats = () => (once ??= s.backend.stats().catch((e: unknown) => { once = null; throw e; }));
  const views: Record<Tab, [string, () => HTMLElement]> = { ozet: ['Özet', () => overview(stats)], yorumlar: ['Yorumlar', () => comments(s)], uyeler: ['Üyeler', () => members(s)] };
  const go = (t: Tab) => { for (const b of tabs.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.tab === t)); body.replaceChildren(views[t][1]()); };
  tabs.append(...(Object.keys(views) as Tab[]).map((t) => el('button', { type: 'button', 'data-tab': t, onclick: () => go(t) }, views[t][0])));
  go('ozet');
  return [el('header', {}, el('h2', {}, 'Yönetici sayfası'), tabs, el('button.quiet', { type: 'button', onclick: leave }, 'Siteye dön')), body];
}

// ---------- overview ----------
function overview(stats: () => Promise<Stats>) {
  const box = el('div.overview', {}, el('p.wait', {}, 'Sayılar yükleniyor'));
  stats().then((d) => box.replaceChildren(...report(d)), (e) => box.replaceChildren(el('p.error', { role: 'alert' }, explain(e).message)));
  return box;
}

function report(d: Stats): HTMLElement[] {
  const first = d.days.find((x) => x.visits > 0)?.day ?? d.today;
  let unit: Unit = 'week', range = 12, own: { from: string; to: string } | null = null, measure: Measure = 'users';

  const units = el('div.tabs', { role: 'group', 'aria-label': 'Dönem' }, ...(Object.keys(UNITS) as Unit[]).map((u) => el('button', { type: 'button', 'data-unit': u, onclick: () => { unit = u; if (!own) range = UNITS[u].ranges[u === 'day' ? 1 : 0]!; draw(); } }, UNITS[u].tab)));
  const pickRange = el('select', { 'aria-label': 'Zaman aralığı', onchange: () => {
    if (pickRange.value === 'own') own = { from: addDays(d.today, -89) < first ? first : addDays(d.today, -89), to: d.today }; else { own = null; range = Number(pickRange.value); }
    draw();
  } });
  const from = el('input', { type: 'date', max: d.today, onchange: () => setOwn() }), to = el('input', { type: 'date', max: d.today, onchange: () => setOwn() });
  const setOwn = () => {
    if (from.value < '2000' || to.value < '2000') return; // a year that is still being typed
    const [a, b] = [from.value, to.value].map((x) => (x > d.today ? d.today : x)).sort() as [string, string]; own = { from: a, to: b }; draw();
  };
  const dates = el('div.dates', {}, el('label', {}, el('span', {}, 'Başlangıç'), from), el('label', {}, el('span', {}, 'Bitiş'), to));
  const tiles = el('div.tiles', { role: 'group', 'aria-label': 'Grafikte gösterilecek sayı' });
  const t1 = el('h3', {}), t2 = el('h3', {}), note = el('p.small'), few = el('p.small');
  const main: Chart = new Chart((i) => diff.mark(i)), diff: Chart = new Chart((i) => main.mark(i));
  const rows = el('tbody'), head = el('tr');

  function draw() {
    if (own) while (unit !== 'month' && buckets(d, unit, own.from < first && own.to >= first ? first : own.from, own.to).length > MOST) unit = unit === 'day' ? 'week' : 'month';
    const U = UNITS[unit], M = MEASURES[measure], begin = own ? own.from : step(d.today, unit, 1 - range), end = own ? own.to : d.today;
    const list = buckets(d, unit, begin < first && end >= first ? first : begin, end), up = changes(d, unit, list, measure), h = headlines(d, unit, list), done = list.filter((b) => !b.open).length;

    for (const b of units.children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.unit === unit));
    pickRange.replaceChildren(...U.ranges.map((r) => el('option', { value: String(r) }, `Son ${r} ${U.one}`)), el('option', { value: 'own' }, 'Tarih seç'));
    pickRange.value = own ? 'own' : String(range); dates.hidden = !own; if (own) { from.value = own.from; to.value = own.to; }

    tiles.replaceChildren(...(Object.keys(MEASURES) as Measure[]).map((m) => {
      const { value, change: c } = h[m];
      return el('button', { type: 'button', 'data-measure': m, 'aria-pressed': String(m === measure), onclick: () => { measure = m; draw(); tiles.querySelector<HTMLElement>(`[data-measure=${m}]`)?.focus(); } },
        el('span', {}, MEASURES[m].tile(U.tab.toLocaleLowerCase('tr'))), el('b', {}, n(value, value < 10 && m === 'users' ? 1 : 0)),
        c === null ? el('small', {}, 'Karşılaştıracak dönem yok') : el('small', {}, el(`i.${c < 0 ? 'fall' : c > 0 ? 'rise' : 'flat'}`, { 'aria-hidden': 'true' }), `Önceki ${done} ${U.to} göre ${said(c)}`));
    }));

    t1.textContent = `${U.tab} ${M.chart}`; t2.textContent = `Bir önceki ${U.to} göre değişim`;
    const tip = (b: Bucket, c: number | null) => [span(b, unit, false), c === null ? null : `Öncekine göre ${said(c)}`, b.open ? 'Henüz bitmedi' : null].filter((x) => x !== null);
    const points = list.map((b, i): Point => ({ tick: span(b, unit, true), value: b[measure], open: b.open, tip: [`${n(b[measure])} ${M.unit}`, ...tip(b, up[i]!)] }));
    main.show(points, { label: `${t1.textContent}. Ok tuşlarıyla gezilebilir, bütün sayılar aşağıdaki tablodadır.`, height: 280, format: (v) => n(v) });
    const any = up.some((c) => c !== null);
    diff.root.hidden = !any; few.hidden = any; few.textContent = `Değişim için arka arkaya en az iki tamamlanmış ${U.one} gerekiyor.`;
    if (any) diff.show(list.map((b, i): Point => ({ tick: span(b, unit, true), value: up[i]!, tip: up[i] === null ? ['Karşılaştırma yok', span(b, unit, false)] : [said(up[i]!).replace('değişmedi', 'Değişmedi'), span(b, unit, false)] })), { label: `${t2.textContent}. Ok tuşlarıyla gezilebilir.`, height: 200, format: percent, cap: 2 });
    note.hidden = !list.some((b) => b.open); note.textContent = `Açık renkli sütun, henüz bitmemiş ${U.one}. Karşılaştırmaya girmez.`;

    head.replaceChildren(...['Dönem', 'Kullanıcı', 'Ziyaret', 'İlk kez gelen', 'Yeni üye', `Değişim (${M.unit})`].map((x) => el('th', { scope: 'col' }, x)));
    rows.replaceChildren(...list.map((b, i) => el('tr', {}, el('th', { scope: 'row' }, span(b, unit, false)), ...[b.users, b.visits, b.fresh, b.members].map((v) => el('td', {}, n(v))), el('td', {}, b.open ? 'Sürüyor' : up[i] === null ? 'Yok' : percent(up[i]!)))).reverse());
  }

  const all = d.days.reduce((t, x) => t + x.visits, 0), out = [
    ...(DEMO && d.sample ? [el('p.demo', {}, 'Örnek sayılar: gerçek ziyaretler site yayına alındığında burada birikir.')] : []),
    el('p.total', {}, el('b', {}, n(all)), el('span', {}, all ? `toplam ziyaret, ${date(first, { day: 'numeric', month: 'long', year: 'numeric' })} tarihinden bu yana` : 'toplam ziyaret. Sayım ilk ziyaretle başlar.')),
    el('div.filters', {}, units, pickRange, dates), tiles,
    el('section', {}, t1, main.root, note), el('section', {}, t2, diff.root, few),
    el('details', {}, el('summary', {}, 'Bütün sayıları tablo olarak göster'), el('div.wide', {}, el('table', {}, el('thead', {}, head), rows))),
    el('section', {}, el('h3', {}, 'Mekanizmalar'), el('div.wide', {}, el('table', {}, el('thead', {}, el('tr', {}, ...['Mekanizma', 'Tamamlayan üye', 'Hepsini elle kuran'].map((x) => el('th', { scope: 'col' }, x)))),
      el('tbody', {}, ...d.builds.map((b) => el('tr', {}, el('th', { scope: 'row' }, b.calibre), el('td', {}, n(b.n)), el('td', {}, n(b.byHand))))))), el('p.small', {}, `Toplam ${n(d.members)} üye ve ${n(d.comments)} yorum var.`)),
    el('p.small', {}, 'Kullanıcı, o dönemde siteyi en az bir kez açan tarayıcıdır. Aynı kişi telefonda ve bilgisayarda iki kez sayılır. Yarım saat içindeki yeni açılışlar tek ziyarettir. Kim olduğu ve adresi kaydedilmez.'),
  ];
  // The charts measure themselves, so they are drawn once they are on the page.
  if (startOf(first, unit) === startOf(d.today, unit)) { unit = 'day'; range = 14; }
  queueMicrotask(draw);
  return out;
}

// ---------- comments and members ----------
/** A button that asks once more before it acts. */
function sure(label: string, ask: string, act: () => Promise<void>) {
  const b = el('button.link', { type: 'button', onclick: async () => {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = ask; return; }
    b.disabled = true; try { await act(); } catch (e) { b.disabled = false; b.dataset.sure = ''; b.textContent = explain(e).message; }
  }, onblur: () => { if (!b.disabled && b.dataset.sure === '1') { b.dataset.sure = ''; b.textContent = label; } } }, label);
  return b;
}
/** A list that grows page by page. */
function pages<T>(list: HTMLElement, size: number, none: string, load: (after?: T) => Promise<T[]>, row: (x: T) => HTMLElement) {
  let last: T | undefined;
  const say = el('p', { role: 'status' }, 'Yükleniyor'), more = el('button.quiet', { type: 'button', hidden: true, onclick: () => void next() }, 'Devamını göster');
  const next = async () => {
    more.disabled = true;
    try { const got = await load(last); last = got.at(-1) ?? last; list.append(...got.map(row)); more.hidden = got.length < size; say.textContent = last ? '' : none; } catch (e) { say.textContent = explain(e).message; more.hidden = false; }
    more.disabled = false;
  };
  void next();
  return [say, more];
}
function comments(s: Session) {
  const list = el('ol.talk');
  const parts = pages<Comment>(list, PAGE, 'Henüz yorum yok.', (after) => s.backend.comments(after), (c) => {
    const li = el('li', {}, el('p.by', {}, el('b', {}, c.username), el('span', {}, `${c.calibre ? `${c.calibre}, ` : ''}${DAY.format(c.at)}`)), el('p', {}, c.body), el('div.acts', {}, sure('Yorumu sil', 'Silmeyi onayla', async () => { await s.backend.removeComment(c.id); const near = (li.nextElementSibling ?? li.previousElementSibling)?.querySelector('button'); li.remove(); near?.focus(); })));
    return li;
  });
  return el('div', {}, el('h3', {}, 'Son yorumlar'), el('p.small', {}, 'Bir üyenin yeni yorum yazması Üyeler bölümünden engellenebilir.'), list, ...parts);
}
function members(s: Session) {
  const list = el('tbody');
  const parts = pages<Member>(list, MEMBERS, 'Henüz üye yok.', (after) => s.backend.members(after), (m) => {
    const act = el('td'), draw = () => act.replaceChildren(sure(m.blocked ? 'İzin ver' : 'Engelle', m.blocked ? 'İzni onayla' : 'Engeli onayla', async () => { await s.backend.block(m.id, !m.blocked); m.blocked = !m.blocked; draw(); act.querySelector('button')?.focus(); }));
    draw(); return el('tr', {}, el('th', { scope: 'row' }, m.username), el('td', {}, n(m.points)), el('td', {}, n(m.builds)), el('td', {}, SHORT.format(m.joined)), act);
  });
  return el('div', {}, el('h3', {}, 'Üyeler, en yeniden eskiye'), el('p.small', {}, 'Engellenen üye yeni yorum yazamaz, puanları ve eski yorumları korunur.'), el('div.wide', {}, el('table.people', {}, el('thead', {}, el('tr', {}, ...['Ad', 'Puan', 'Mekanizma', 'Katılma', 'Yorum'].map((x) => el('th', { scope: 'col' }, x)))), list)), ...parts);
}
