import escapement from '../assets/escapement.webp';
import p2824 from '../assets/2824-2.webp';
import p2893 from '../assets/2893-2.webp';
import p6497 from '../assets/6497-1.webp';
import p6498 from '../assets/6498-1.webp';
import p7001 from '../assets/7001.webp';
import p7750 from '../assets/7750.webp';
import type { CalibreId } from '../sim/calibre';
import { CALIBRE_IDS, spec } from '../sim/calibres';
import { el } from '../ui/dom';
import { TONES, TONE_IDS, type Tone } from '../render/tones';
import type { Account } from './account';
import { DEMO } from './config';
import { explain, PAGE, type Comment } from './backend';
import { HAND_BONUS, nextRank, POINTS, rank, RANKS, total, worth } from './points';
import type { Session } from './session';

const PHOTO: Record<CalibreId, string> = { '6497-1': p6497, '6498-1': p6498, '7001': p7001, '2824-2': p2824, '2893-2': p2893, '7750': p7750 };
const number = (n: number) => n.toLocaleString('tr-TR');
const day = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });

/** What the poster and the lists need from the simulator. */
export interface Host {
  readonly current: CalibreId;
  progress(id: CalibreId): number;
  pick(id: CalibreId): Promise<void>;
  enter(fresh: boolean): void;
  flip(): 'back' | 'dial';
  /** Takes the watch on the welcome screen apart, or puts it together. */
  expandHero(): void;
  zoomHero(f: number): void;
  /** The same for the chosen movement on the poster. */
  expandPoster(): void;
  zoomPoster(f: number): void;
  tone(id: CalibreId): Tone;
  paint(tone: Tone): void;
  /** Dragging slides the picture, or turns the watch again. */
  slideHero(): void;
}

/** The front page: the welcome watch, a poster for the chosen movement, then the catalogue, points, comments and the counter. */
export class Home {
  readonly numeral = el('p.numeral', { 'aria-hidden': 'true' });
  /** Pictures left behind while the one live canvas is on the other screen. */
  readonly stills = { welcome: el('canvas.still', { 'aria-hidden': 'true' }), poster: el('canvas.still', { 'aria-hidden': 'true' }) };
  readonly welcome = el('section.welcome', { 'aria-label': 'Karşılama' });
  private readonly hint = el('p.hint.on');
  private readonly told = el('p.sr');
  private readonly slide = el('button.quiet.slide', { type: 'button', 'aria-pressed': 'false', onclick: () => this.host.slideHero() }, 'Kaydır');
  private readonly expand = el('button.quiet', { type: 'button', onclick: () => this.host.expandHero() }, 'Genişlet');
  readonly poster = el('section.poster', { id: 'sec', 'aria-label': 'Seçili mekanizma' });
  readonly page = el('div.page');
  private readonly who = el('button.who', { type: 'button', onclick: () => this.account.open() });
  private readonly catalogue = el('ul.catalogue');
  private readonly standing = el('div.standing');
  private readonly masters = el('div.masters');
  private readonly list = el('ol.comments');
  private readonly more = el('button.quiet', { type: 'button', hidden: true, onclick: () => void this.loadComments(false) }, 'Eski yorumları göster');
  private readonly write = el('div.write');
  /** The poster's own buttons for the exploded view. */
  private open = false;
  private readonly apart = el('button.quiet', { type: 'button', onclick: () => this.host.expandPoster() });
  private readonly turn = el('button.quiet', { type: 'button', onclick: () => { this.turned(this.host.flip()); } }, 'Çevir');
  private readonly slidePoster = el('button.quiet.slide', { type: 'button', 'aria-pressed': 'false', onclick: () => this.host.slideHero() }, 'Kaydır');
  private readonly views = el('div.look', { role: 'group', 'aria-label': 'Görünüm' }, this.slidePoster,
    ...([['Uzaklaş', '−', 1 / 1.45], ['Yaklaş', '+', 1.45]] as const).map(([label, sign, f]) => el('button.quiet', { type: 'button', 'aria-label': label, onclick: () => this.host.zoomPoster(f) }, sign)));
  private readonly line = el('p');
  private readonly tones = el('div.tones', { role: 'group', 'aria-label': 'Kadran rengi' }, el('span', { 'aria-hidden': 'true' }, 'Kadran'),
    ...TONE_IDS.map((t) => el('button', { type: 'button', 'data-tone': t, title: TONES[t].name, 'aria-label': `${TONES[t].name} kadran`, style: `--tone: ${TONES[t].css}`, onclick: () => { this.host.paint(t); this.painted(); } })));
  private painted() { const now = this.host.tone(this.host.current); for (const b of this.tones.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.tone === now)); }
  private oldest: Comment | undefined;
  private signedAs: { who: string | null; sum: number } | undefined;

  constructor(private readonly host: Host, private readonly s: Session, private readonly account: Account) {
    const at = (id: string, label: string) => el('a', { href: `#${id}` }, label);
    const zoom = (label: string, sign: string, f: number) => el('button.quiet', { type: 'button', 'aria-label': label, onclick: () => host.zoomHero(f) }, sign);
    const head = el('header.top', {}, el('strong', {}, 'Tezgâh'),
      el('nav', { 'aria-label': 'Sayfa' }, at('mekanizmalar', 'Mekanizmalar'), at('ustalar', 'Puanlar'), at('yorumlar', 'Yorumlar')), this.who);
    this.welcome.append(this.stills.welcome, el('div.shade'), el('div.front', {}, head,
      el('div.say', {}, el('h1', {}, el('span.sr', {}, 'Tezgâh. '), 'Saatin içini görün, sonra kendiniz kurun'),
        this.told,
        el('div.actions', {}, el('a.primary', { href: '#sec' }, 'Saat seç'), this.expand,
          el('div.zoom', { role: 'group', 'aria-label': 'Görünüm' }, this.slide, zoom('Uzaklaş', '−', 1 / 1.45), zoom('Yaklaş', '+', 1.45)))), this.hint));
    this.poster.append(el('div.pitch'), el('div.picker', { role: 'group', 'aria-label': 'Mekanizma seç' }));
    this.page.append(
      DEMO ? el('p.demo', {}, 'Deneme sürümü: hesaplar ve yorumlar yalnızca bu tarayıcıda durur. Gerçek bir şifre kullanılmamalıdır.') : '',
      el('section', { id: 'mekanizmalar' }, el('h2', {}, 'Altı gerçek mekanizma'), this.catalogue),
      el('section.film', {}, el('img', { src: escapement, alt: 'Palet çatalı ve kaçış çarkı, yakından', loading: 'lazy', width: 1600, height: 900 }),
        el('div', {}, el('h2', {}, 'Zemberek iter, eşapman sayar'), el('p', {}, 'Çarklar gerçek diş sayılarıyla döner. Bir parça eksikse ardındakiler durur, eşapman takılmamışsa zemberek birkaç saniyede boşalır.'))),
      el('section', { id: 'ustalar' }, el('h2', {}, 'Puanlar ve seviyeler'), el('div.two', {}, this.standing, this.masters)),
      el('section', { id: 'yorumlar' }, el('h2', {}, 'Yorumlar'), el('div.two', {}, this.write, el('div', {}, this.list, this.trouble, this.more))),
      el('footer', {}, el('p', {}, 'ETA ve Peseux adları sahiplerinindir. Bu site onlarla bağlantılı değildir. Ölçüler teknik belgelerden alınmış, 3D modeller bu site için hazırlanmıştır.')));
  }

  /** Reads everything that comes from the server. The page is usable before it answers. */
  load() {
    this.refresh(); this.s.onChange(() => this.refresh()); // from here on there is a watch to describe
    if (this.s.backend.mode === 'off') return;
    void this.s.visit();
    // The free server allows a number of reads a day, so the lists wait until somebody comes near them.
    const near = new IntersectionObserver((seen) => { if (!seen.some((e) => e.isIntersecting)) return; near.disconnect(); this.near = true; void this.loadMasters(); void this.loadComments(true); }, { rootMargin: '80% 0px' });
    for (const id of ['ustalar', 'yorumlar']) near.observe(this.page.querySelector(`#${id}`)!);
  }

  refresh() {
    const { host, s } = this, id = host.current, S = spec(id), done = s.builds;
    this.numeral.replaceChildren(id.slice(0, 4), el('span', {}, id.slice(4)));
    this.who.replaceChildren(s.me ? el('b', {}, s.me.username) : 'Giriş yap', s.me ? ` ${s.points} puan` : '');
    const n = host.progress(id), all = S.parts.length;
    const facts: [string, string][] = [['Çap', `${number(S.diameter)} mm`], ['Kurma', S.automatic ? 'Otomatik' : 'Elle'], ['Vuruş', `${number(S.beatsPerHour)} / saat`], ['Güç', `${S.reserveHours} saat`], ['Taş', String(S.jewels)]];
    this.poster.querySelector('.pitch')!.replaceChildren(
      el('h2', {}, el('span.sr', {}, `${id}. `), 'Montaja hazır'),
      this.line,
      el('dl.facts', {}, ...facts.map(([k, v]) => el('div', {}, el('dt', {}, k), el('dd', {}, v)))),
      this.tones,
      el('div.actions', {}, el('button.primary', { type: 'button', onclick: () => host.enter(false) }, n ? `Devam et (${n}/${all})` : 'Atölyeye gir'),
        n ? el('button.quiet', { type: 'button', onclick: () => host.enter(true) }, 'Baştan başla') : null,
        this.apart, this.turn, this.views));
    this.opened(this.open); this.painted();
    this.poster.querySelector('.picker')!.replaceChildren(...CALIBRE_IDS.map((c) => el('button', { type: 'button', 'data-calibre': c, 'aria-pressed': String(c === id), onclick: () => void this.choose(c, true) }, c)));
    this.catalogue.replaceChildren(...CALIBRE_IDS.map((c) => {
      const o = spec(c), got = done[c], part = host.progress(c);
      const state = got ? `Tamamlandı, ${worth(c, true) === worth(c, got) ? 'bütün parçalar elle' : 'yardımla'}` : part ? `${part} / ${o.parts.length} parça yerinde` : `${POINTS[c]} puan`;
      return el('li', { 'data-calibre': c }, el('button', { type: 'button', 'aria-label': `${c} mekanizmasını seç`, onclick: () => void this.choose(c, false) },
        el('img', { src: PHOTO[c], alt: '', loading: 'lazy', width: 560, height: 640 }), el('b', {}, c), el('span', {}, `${o.automatic ? 'Otomatik' : 'Elle kurmalı'}, ${o.parts.length} adım`), el('span.state', {}, state)));
    }));
    this.drawStanding(); this.drawWrite();
    const who = s.me?.id ?? null, sum = s.me ? total(s.me.builds) : 0, was = this.signedAs; // what the server knows, not what still waits here
    if (this.near && was && (was.who !== who || was.sum !== sum)) { void this.loadMasters(); if (was.who !== who) void this.loadComments(true); }
    this.signedAs = { who, sum };
  }
  private part(q: string) { return this.poster.querySelector<HTMLElement>(q)!; }
  get textHeight() { return this.part('.pitch').offsetHeight + this.part('.picker').offsetHeight; }
  /** The part of the poster, in pixels, that belongs to the watch once it is taken apart. */
  room(tall: boolean) {
    const W = this.poster.clientWidth, H = this.poster.clientHeight, text = this.part('.pitch');
    return tall ? { l: 24, r: W - 24, t: 22, b: H - this.textHeight - 14 } : { l: text.offsetLeft + text.offsetWidth + 20, r: W - 20, t: H * 0.05, b: H - this.part('.picker').offsetHeight - H * 0.05 };
  }
  /** Shows on the poster whether the watch is apart. */
  opened(on: boolean) {
    this.open = on; this.apart.textContent = on ? 'Topla' : 'Genişlet'; this.views.hidden = !on;
    this.line.textContent = on ? 'Adını ve görevini görmek için bir parçaya dokunun.' : spec(this.host.current).tagline;
  }
  turned(side: 'back' | 'dial') { this.turn.title = side === 'dial' ? 'Mekanizmayı göster' : 'Kadranı göster'; }
  /** Which watch the welcome screen shows this time. */
  shows(id: CalibreId) {
    this.hint.replaceChildren(el('b', {}, `Kalibre ${id}.`), ' Adını ve görevini görmek için bir parçaya dokunun.');
    this.told.textContent = `Arka planda ${id} kalibresi, parçalarına ayrılmış hâlde çalışıyor.`;
  }
  expanded(on: boolean) { this.expand.textContent = on ? 'Topla' : 'Genişlet'; }
  sliding(on: boolean) { for (const b of [this.slide, this.slidePoster]) b.setAttribute('aria-pressed', String(on)); }
  /** Once a part has been asked about, the hint has done its work. */
  hinted() { this.hint.classList.remove('on'); }
  /** The poster always opens on the dial. */
  reset() { this.turned('dial'); }
  private async choose(id: CalibreId, keep: boolean) {
    if (!keep) this.poster.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    await this.host.pick(id);
    this.poster.querySelector<HTMLElement>('.picker [aria-pressed="true"]')?.focus({ preventScroll: true });
  }

  // ---------- points ----------
  private drawStanding() {
    const p = this.s.points, mine = rank(p), up = nextRank(p);
    this.standing.replaceChildren(
      el('p.score', {}, el('b', {}, number(p)), ' puan'),
      el('p', {}, up ? `Mevcut seviye: ${mine.name}. ${up.name} seviyesi için ${up.from - p} puan daha gerekiyor.` : 'En üst seviyeye ulaşıldı. Bütün mekanizmalar tamamlandı.'),
      el('ol.ranks', {}, ...RANKS.map((r) => el('li', { 'aria-current': String(r === mine) }, el('b', {}, r.name), el('span', {}, r.text), el('i', {}, number(r.from))))),
      el('p.small', {}, `Bir mekanizma, bütün parçaları yerindeyken kurulup çalıştırıldığında tamamlanmış sayılır. Her parça elle yerleştirilmişse ${HAND_BONUS} puan daha verilir.`),
      this.s.me || !p ? '' : el('button.quiet', { type: 'button', onclick: () => this.account.open('up') }, 'Puanı hesaba aktar'));
  }
  private near = false;
  private ranked = 0;
  private async loadMasters() {
    if (this.s.backend.mode === 'off') return;
    const turn = ++this.ranked;
    try {
      const m = await this.s.backend.masters(), me = this.s.me?.username;
      if (turn !== this.ranked) return; // a newer request is on its way
      this.masters.replaceChildren(el('h3', {}, 'En çok puan toplayanlar'), m.length ? el('table', {}, el('thead', {}, el('tr', {}, el('th', { scope: 'col' }, 'Sıra'), el('th', { scope: 'col' }, 'Usta'), el('th', { scope: 'col' }, 'Mekanizma'), el('th', { scope: 'col' }, 'Puan'))),
        el('tbody', {}, ...m.map((x, i) => el('tr', { class: x.username === me ? 'me' : '' }, el('td', {}, String(i + 1)), el('td', {}, x.username), el('td', {}, String(x.builds)), el('td', {}, number(x.points)))))) : el('p', {}, 'Liste boş. İlk mekanizmayı tamamlayan üye en üstte yer alır.'));
    } catch (e) { if (turn === this.ranked) this.masters.replaceChildren(el('p', {}, explain(e).message)); }
  }

  // ---------- comments ----------
  private drawWrite() {
    const { s } = this;
    if (s.backend.mode === 'off') { this.write.replaceChildren(el('p', {}, s.backend.broken ? 'Yorumlara ulaşılamıyor. Bağlantınızı kontrol edip sayfayı yenileyin.' : 'Yorumlar üyelikle birlikte açılacaktır.')); return; }
    if (!s.me) {
      this.write.replaceChildren(el('p', {}, 'Mekanizmalar ve montajla ilgili görüş ve sorularınızı paylaşın.'),
        el('div.actions', {}, el('button.primary', { type: 'button', onclick: () => this.account.open('up') }, 'Kayıt ol ve yorum yaz'), el('button.quiet', { type: 'button', onclick: () => this.account.open('in') }, 'Giriş yap')));
      return;
    }
    if (this.write.querySelector('form')) return; // never wipe a half-written comment
    const text = el('textarea', { name: 'body', required: true, minLength: 2, maxLength: 500, rows: 5 }), left = el('small', {}, '500 karakter kaldı');
    const about = el('select', { name: 'calibre' }, el('option', { value: '' }, 'Site geneli'), ...CALIBRE_IDS.map((c) => el('option', { value: c }, c)));
    const err = el('p.error', { role: 'alert', hidden: true }), send = el('button.primary', { type: 'submit' }, 'Yorumu gönder');
    text.addEventListener('input', () => { left.textContent = `${500 - text.value.length} karakter kaldı`; });
    this.write.replaceChildren(el('form', { onsubmit: async (e: SubmitEvent) => {
      e.preventDefault(); err.hidden = true; send.disabled = true;
      try { await s.backend.addComment(text.value, (about.value || null) as CalibreId | null); text.value = ''; text.dispatchEvent(new Event('input')); await this.loadComments(true); } catch (x) { err.textContent = explain(x).message; err.hidden = false; }
      send.disabled = false;
    } }, el('label', {}, el('span', {}, 'Konu'), about), el('label', {}, el('span', {}, 'Yorum'), text, left), err, send));
  }
  private asked = 0;
  private readonly trouble = el('p', { role: 'status' });
  private async loadComments(fresh: boolean) {
    if (this.s.backend.mode === 'off') return;
    const mine = ++this.asked; this.more.disabled = true; this.trouble.textContent = '';
    try {
      const c = await this.s.backend.comments(fresh ? undefined : this.oldest);
      if (mine !== this.asked) return; // a newer request is on its way
      if (fresh) this.list.replaceChildren();
      this.list.append(...c.map((x) => this.comment(x)));
      this.oldest = c.at(-1) ?? this.oldest; this.more.hidden = c.length < PAGE;
      if (!this.list.childElementCount) this.list.append(el('li.none', {}, 'Henüz yorum yok. İlk yorumu siz yazın.'));
    } catch (e) { if (mine !== this.asked) return; if (fresh) this.list.replaceChildren(el('li.none', {}, explain(e).message)); else this.trouble.textContent = explain(e).message; }
    this.more.disabled = false;
  }
  private comment(c: Comment) {
    const { me, backend } = this.s, li = el('li', {}, el('p.by', {}, el('b', {}, c.username), el('span', {}, `${c.calibre ? `${c.calibre}, ` : ''}${day.format(c.at)}`)), el('p', {}, c.body));
    if (me && (me.admin || me.id === c.user)) {
      const b = el('button.link', { type: 'button', onclick: async () => {
        if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = 'Silmeyi onayla'; return; }
        b.disabled = true;
        try { await backend.removeComment(c.id); await this.loadComments(true); this.write.querySelector('textarea')?.focus({ preventScroll: true }); } catch (e) { b.disabled = false; b.textContent = explain(e).message; }
      } }, 'Sil');
      li.append(b);
    }
    return li;
  }
}
