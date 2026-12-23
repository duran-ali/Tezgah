import { Box3, Mesh, MeshBasicMaterial, Plane, Raycaster, RingGeometry, Vector2, Vector3 } from 'three';
import { Sound } from '../audio';
import type { Hit } from '../render/explode';
import { Showcase, tellTime } from '../render/showcase';
import { Bubble, type Words } from './bubble';
import { glide } from './glide';
import { upright } from './screen';
import { createMaterials } from '../render/materials';
import { layoutOf } from '../render/layout';
import { Stage } from '../render/stage';
import { isTone, ownTone, type Tone } from '../render/tones';
import { Watch } from '../render/watch';
import { workshop } from '../render/workshop';
import { Assembly } from '../sim/assembly';
import { mod, type Calibre, type CalibreId, type CrownPosition, type Part, type PartId } from '../sim/calibre';
import { CALIBRE_IDS, calibre, spec } from '../sim/calibres';
import { TAU } from '../sim/constants';
import { ALL_CAPS, Movement } from '../sim/movement';
import { Account } from '../site/account';
import { Admin } from '../site/admin';
import { connect } from '../site/backend';
import { Home, type Host } from '../site/home';
import { HAND_BONUS, POINTS, rank } from '../site/points';
import { Session } from '../site/session';
import { el, hold } from './dom';

// The first version had one calibre and one key; that progress stays valid.
const keyOf = (id: CalibreId) => (id === '6497-1' ? 'saat-atolyesi' : `saat-atolyesi:${id}`);
/** Set once the workshop has placed a part for the visitor; a fresh start clears it. */
const helpKey = (id: CalibreId) => `${keyOf(id)}:yardim`;
const LAST = 'saat-atolyesi:son', RELOADED = 'saat-atolyesi:yenilendi';
const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  drop(k: string) { try { localStorage.removeItem(k); } catch { /* nothing kept */ } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* private mode: progress is just not kept */ } },
};
/** A movement counts as finished once it has run this long, complete and wound. */
const PROOF = 3;
const CROWN: Record<CrownPosition, string> = { wind: 'Tepe içeride', date: 'Tarih kademesi', set: 'Saat ayarı' };
const DAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
/** Monday is 0, as on the day disc. */
const weekday = (d: Date) => (d.getDay() + 6) % 7;
/** Another watch on the welcome screen than last time. */
const DIALS = 'saat-atolyesi:kadran';
const WELCOMED = 'saat-atolyesi:karsilama';
function surprise(): CalibreId {
  const last = store.get(WELCOMED), rest = CALIBRE_IDS.filter((c) => c !== last), id = rest[Math.floor(Math.random() * rest.length)]!;
  store.set(WELCOMED, id); return id;
}
const BODY: Record<'case' | 'bracelet' | 'clasp', Words> = {
  case: { name: 'Kasa', en: 'Case', text: 'Mekanizmayı tutar ve korur. Bezel önden, cam kapak arkadan bunun üzerine oturur.' },
  bracelet: { name: 'Bilezik', en: 'Bracelet', text: 'Baklaları birbirine göre döner, bu yüzden bileğin çevresine sarılır.' },
  clasp: { name: 'Toka', en: 'Folding clasp', text: 'Bileziğin iki ucunu birleştirir. Yandaki düğmelere basılınca katlanan bıçakları açılır ve saat bilekten çıkar.' },
};
const number = (n: number) => n.toLocaleString('tr-TR');

export class App implements Host {
  private session!: Session;
  private account!: Account;
  private admin!: Admin;
  private home!: Home;
  private showcase!: Showcase;
  private bubble!: Bubble;
  /** What the canvas shows on the front page: the welcome watch, the poster below it, or nothing further down. */
  private scene: 'welcome' | 'poster' | 'none' = 'poster';
  private readonly moves = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Without motion the welcome watch is drawn only when something changed. */
  private stale = true;
  /** Seconds the finished watch has run in this visit, and what that earned. */
  private proof = 0;
  private earned: { points: number; promoted: boolean } | null = null;
  private stage!: Stage;
  private watch!: Watch;
  private M!: ReturnType<typeof createMaterials>;
  private cal!: Calibre;
  private movement!: Movement;
  private demo!: Movement;
  private assembly!: Assembly;
  private switching = false;
  /** The finished watch on the bench has its bracelet on. */
  private worn = false;
  private readonly sound = new Sound();
  private inMenu = true;
  private milestone: PartId | null = null;
  private message = '';
  private stateNote = '';
  private glass = false;
  private setTarget: number | null = null;
  private setDir = 0;
  private dateTarget: Date | null = null;
  /** What the crown turns while its middle position is held: it depends on the direction. */
  private quick: 'date' | 'day' | 'gmt' = 'date';
  private drag: { id: PartId; card: HTMLElement; startX: number; startY: number; live: boolean; snapped: boolean; over: boolean; pointer: number } | null = null;
  private marker!: Mesh;
  private readonly cards = new Map<PartId, HTMLElement>();
  private readonly sizes = new Map<PartId, number>();
  private last = 0;

  // DOM
  private readonly partsBox = el('aside.parts', { 'aria-label': 'Parçalar' });
  private readonly stageBox = el('main.stage');
  private readonly guide = el('div', { style: 'display:contents' });
  private readonly count = el('span.count');
  private readonly meter = el('progress', { max: 1, value: 0, 'aria-label': 'Montaj ilerlemesi' });
  private readonly stateText = el('p.state', { role: 'status' });
  private readonly windBar = el('i');
  private readonly dd = { wind: el('dd'), beat: el('dd'), amp: el('dd'), time: el('dd'), gmt: el('dd'), date: el('dd'), chrono: el('dd') };
  private readonly dt = { gmt: el('dt', {}, '24 saat ibresi'), date: el('dt', {}, 'Tarih'), chrono: el('dt', {}, 'Kronograf') };
  private readonly title = el('span.model');
  private readonly meters = el('section.meters', { 'aria-label': 'Mekanizma durumu' });
  private b!: Record<'flip' | 'glass' | 'sound' | 'wind' | 'run' | 'release' | 'shake' | 'date' | 'day' | 'gmt' | 'today' | 'start' | 'reset' | 'back' | 'fwd' | 'now' | 'expand' | 'slide', HTMLButtonElement>;
  private tools!: HTMLElement;
  private rowRun!: HTMLElement; private rowSet!: HTMLElement; private rowSpeed!: HTMLElement; private rowDate!: HTMLElement; private rowCrown!: HTMLElement; private rowChrono!: HTMLElement;
  private crownButtons = new Map<CrownPosition, HTMLButtonElement>();
  private speedButtons: HTMLButtonElement[] = [];

  constructor(private readonly root: HTMLElement) {}

  async start() {
    const bar = el('i'), load = el('div.load', {}, el('p', {}, 'Tezgâh hazırlanıyor'), bar);
    this.root.append(load);
    const fonts = Promise.all(['600', '400'].map((w) => document.fonts.load(`${w} 20px "Archivo Variable"`, 'SŞİÖĞ'))).catch(() => { /* system font is fine */ });
    this.session = new Session(await connect());
    this.account = new Account(this.root, this.session);
    this.admin = new Admin(this.root, this.session, this.account);
    this.home = new Home(this, this.session, this.account);
    this.layout();
    const pause = () => new Promise((r) => setTimeout(r));
    await fonts;
    await pause();
    try { this.stage = new Stage(this.stageBox); } catch {
      load.replaceChildren(el('p', {}, 'Tarayıcı 3D görüntüyü (WebGL) açamadı. Donanım hızlandırmayı açıp sayfayı yenileyin ya da başka bir tarayıcı deneyin.'));
      return;
    }
    this.M = createMaterials();
    this.stage.scene.add(this.stage.bench = workshop(this.M));
    this.marker = new Mesh(new RingGeometry(1, 1.3), new MeshBasicMaterial({ color: 0x2fb6ea, transparent: true, depthTest: false, side: 2 }));
    this.marker.renderOrder = 10; this.marker.visible = false;
    const last = store.get(LAST) as CalibreId;
    await this.open(CALIBRE_IDS.includes(last) ? last : CALIBRE_IDS[0]!, (k) => { bar.style.transform = `scaleX(${k * 0.8})`; });
    await pause();
    this.showcase = ((id) => new Showcase(this.M, id, this.tone(id)))(surprise()); this.home.shows(this.showcase.watch.cal.id); this.showcase.watch.root.visible = false; this.stage.scene.add(this.showcase.watch.root);
    this.bubble = new Bubble(this.stageBox, () => this.ask(null)); this.gestures();
    this.expandWelcome(true, !this.moves);
    bar.style.transform = 'scaleX(1)'; await pause();
    await Promise.all([this.showcase.watch.root, this.watch.root].map((o) => this.stage.compile(o))).catch(() => { /* then the first picture does it */ });
    this.showMenu(); this.watch.snap(); this.stage.settle();
    load.remove();
    this.session.onChange(() => { if (!this.inMenu) this.refresh(); });
    this.home.load(); this.admin.start();
    addEventListener('resize', () => { this.stale = true; if (this.inMenu) { if (!this.switching) this.fitPoster(); } else this.stage.covered = this.tools.offsetHeight; });
    this.stage.onResize = () => { this.stale = true; };
    requestAnimationFrame((t) => { this.last = t; this.frame(t); });
    this.stage.renderer.domElement.addEventListener('webglcontextlost', () => this.recover());
    for (const e of ['pointerdown', 'pointerup', 'wheel', 'keydown', 'click'] as const) addEventListener(e, () => this.stage.wake(), { capture: true, passive: true });
    void this.prepare();
    if (this.moves) glide(() => this.inMenu && !this.switching && !this.admin.open, () => this.home.welcome.offsetHeight);
    addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (this.drag) this.endDrag(false); else this.ask(null); });
  }

  /** Phones may take the graphics memory back while the page is in the background. Everything is saved, so start again. */
  private recover() {
    const again = () => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', again);
      if (Date.now() - Number(store.get(RELOADED) ?? 0) > 60_000) { store.set(RELOADED, String(Date.now())); location.reload(); return; }
      this.root.append(el('div.load', {}, el('p', {}, 'Cihaz 3D görüntüyü kapattı. Takılan parçalar kayıtlıdır. Diğer sekmeleri kapatıp sayfayı yenileyin.')));
    };
    document.addEventListener('visibilitychange', again); again();
  }

  /** Puts another calibre on the bench and builds its parts and tray pictures. */
  private async open(id: CalibreId, tick: (k: number) => void = () => {}) {
    this.cal = calibre(id);
    this.movement = new Movement(this.cal); this.demo = new Movement(this.cal); this.assembly = new Assembly(this.movement);
    this.cards.clear(); this.sizes.clear(); this.unseen = new Set(this.cal.parts.map((p) => p.id));
    this.proof = 0; this.earned = null;
    this.milestone = this.focusPart = null; this.message = this.stateNote = ''; this.setTarget = this.dateTarget = null; this.setDir = 0;
    const old = this.watch, watch = new Watch(this.M, this.cal, this.tone(id)), { parts } = this.cal;
    for (const [i, p] of parts.entries()) {
      const model = watch.build(p.id);
      const c = el('canvas', { width: 184, height: 184, 'aria-hidden': 'true' });
      const size = new Box3().setFromObject(model.object).getSize(new Vector3());
      this.sizes.set(p.id, Math.max(size.x, size.y));
      this.cards.set(p.id, this.card(p, c));
      tick((i + 1) / parts.length);
      if (i % 3 === 0) await new Promise((r) => setTimeout(r));
    }
    watch.attach(); watch.frame.add(this.marker);
    old?.dispose();
    this.watch = watch; this.stage.scene.add(watch.root);
    watch.onSeat = () => this.sound.seat(); watch.onScrew = () => this.sound.screw();
    this.movement.onTick = () => { if (this.movement.speed <= 1) this.sound.tick(); };
    this.movement.onClick = () => this.sound.click();
    this.assembly.load(store.get(keyOf(id)));
    this.demo.caps = ALL_CAPS(this.cal); this.demo.worn = !!this.cal.spec.automatic;
    this.title.textContent = this.cal.id; this.meter.max = parts.length;
    const { crown, automatic, gmt, chronograph } = this.cal.spec, day = !!this.cal.spec.day;
    for (const [c, b] of this.crownButtons) b.hidden = !crown.includes(c);
    this.crownButtons.get('date')!.textContent = gmt ? 'Tarih ve 24 saat' : day ? 'Gün ve tarih' : CROWN.date;
    this.b.shake.hidden = !automatic; this.b.day.hidden = !day; this.b.gmt.hidden = !gmt;
    this.b.date.textContent = day || gmt ? 'Tarih (basılı tutun)' : 'Tarihi ilerlet (basılı tutun)';
    this.dt.date.hidden = this.dd.date.hidden = !crown.includes('date'); this.dt.gmt.hidden = this.dd.gmt.hidden = !gmt; this.dt.chrono.hidden = this.dd.chrono.hidden = !chronograph;
    document.documentElement.dataset.calibre = id;
    store.set(LAST, id);
  }

  /** Parts without a tray picture, or with one in the old colour. They are drawn in a quiet moment, at the latest on the way into the workshop. */
  private unseen = new Set<PartId>();
  private portray() {
    const parts = [...this.unseen].map((id) => this.cal.info(id)); this.unseen.clear(); if (!parts.length) return;
    const list = parts.map((p) => ({ object: this.watch.parts.get(p.id)!.object, dir: p.id === 'stem' ? new Vector3(1, 0.25, -1.1) : new Vector3(-0.55, 0.12, p.side === 'back' ? 1 : -1) }));
    // As they come out of the box: hands at twelve, screws in their holes.
    const rest = new Movement(this.cal), a = rest.angles(), screws = parts.flatMap((p) => this.watch.parts.get(p.id)!.screws).map((s) => ({ o: s.object, z: s.object.position.z, on: s.object.visible }));
    for (const { id } of parts) this.watch.parts.get(id)!.update?.(a, rest, 0);
    for (const { o } of screws) { o.position.z = 0; o.visible = true; }
    this.stage.pictures(list, new Vector3(1, 0, 0), 184, (i, sheet, x, y) => { const g = this.cards.get(parts[i]!.id)!.querySelector('canvas')!.getContext('2d')!; g.clearRect(0, 0, 184, 184); g.drawImage(sheet, x, y, 184, 184, 0, 0, 184, 184); });
    for (const { o, z, on } of screws) { o.position.z = z; o.visible = on; }
    this.stale = true;
  }
  /** Gets the workshop ready behind the front page. */
  private async prepare() {
    const { watch } = this; await new Promise((r) => setTimeout(r, 700)); if (watch !== this.watch || !this.inMenu || this.switching) return;
    try { await this.stage.prepare([...watch.parts.values()].map((p) => p.object)); } catch { return; } // then it happens on the way in
    if (watch === this.watch && this.inMenu && !this.switching) this.portray();
  }
  /** The dial colour chosen for a movement, or the one it comes with. */
  tone(id: CalibreId): Tone {
    try { const t = (JSON.parse(store.get(DIALS) ?? '{}') as Record<string, unknown>)[id]; if (isTone(t)) return t; } catch { /* unreadable: as built */ }
    return ownTone(layoutOf(calibre(id)).dial);
  }
  paint(tone: Tone) {
    const { id } = this.cal; if (this.switching || tone === this.tone(id)) return;
    let all: Record<string, unknown> = {}; try { all = { ...(JSON.parse(store.get(DIALS) ?? '{}') as object) }; } catch { /* start again */ }
    store.set(DIALS, JSON.stringify({ ...all, [id]: tone }));
    this.ask(null);
    for (const id of this.watch.repaint(tone)) this.unseen.add(id);
    const w = this.showcase.watch; if (w.cal.id === id) w.repaint(tone);
    if (!this.apart && this.watch.side === 'back') this.watch.turnTo('dial'); // so that the change can be seen
    this.home.turned(this.watch.side);
  }

  // ---------- layout ----------
  private layout() {
    const btn = (label: string, onclick?: () => void, cls = '') => el(`button${cls}` as 'button', { type: 'button', ...(onclick ? { onclick } : {}) }, label);
    this.b = {
      flip: btn('Saati çevir', () => this.flip()),
      glass: btn('Köprüleri saydamlaştır', () => { this.glass = !this.glass; this.watch.setGlass(this.glass); this.refresh(); }),
      expand: btn('Genişlet', () => this.expandBench(!this.watch.expanded)),
      slide: btn('Kaydır', () => this.slideMode(!this.sliding)),
      sound: btn('Ses', () => { this.sound.enabled = !this.sound.enabled; this.sound.wake(); this.refresh(); }),
      wind: btn('Kur (basılı tutun)', undefined, '.main'), run: btn('Çalıştır', () => this.toggleRun(), '.main'),
      release: btn('Boşalt', () => { this.movement.stop(); this.movement.releasing = true; this.stateNote = 'Tırnak geri çekildi, zemberek kontrollü biçimde boşalıyor.'; this.refresh(); }),
      shake: btn('Salla (basılı tutun)', undefined, '.main'),
      date: btn('Tarihi ilerlet (basılı tutun)'), day: btn('Gün (basılı tutun)'), gmt: btn('24 saat ibresi (basılı tutun)'), today: btn('Bugüne getir', () => { this.dateTarget = new Date(); }),
      start: btn('Kronografı başlat', () => this.push('start'), '.main'), reset: btn('Sıfırla', () => this.push('reset')),
      back: btn('Geri (basılı tutun)'), fwd: btn('İleri (basılı tutun)'), now: btn('Şimdiki saate getir', () => this.setNow()),
    };
    hold(this.b.wind, () => { this.sound.wake(); this.movement.winding = true; this.stateNote = ''; }, () => { this.movement.winding = false; this.refresh(); });
    hold(this.b.shake, () => { this.sound.wake(); this.movement.shaking = true; this.stateNote = ''; }, () => { this.movement.shaking = false; this.refresh(); });
    for (const q of ['date', 'day', 'gmt'] as const) hold(this.b[q], () => { this.dateTarget = null; this.quick = q; this.setDir = 1; }, () => { this.setDir = 0; this.movement.settleDate(); });
    hold(this.b.back, () => { this.setTarget = null; this.setDir = -1; }, () => { this.setDir = 0; });
    hold(this.b.fwd, () => { this.setTarget = null; this.setDir = 1; }, () => { this.setDir = 0; });
    this.speedButtons = ([['Ağır çekim', 0.04], ['1×', 1], ['60×', 60], ['600×', 600]] as const).map(([l, v]) =>
      btn(l, () => { this.setSpeed(v); }));
    this.rowSpeed = el('div.row', { role: 'group', 'aria-label': 'Hız' }, ...this.speedButtons);
    this.rowRun = el('div.row', {}, this.b.wind, this.b.shake, this.b.run, this.b.release);
    for (const c of ['wind', 'date', 'set'] as const) this.crownButtons.set(c, btn(CROWN[c], () => this.pullCrown(c)));
    this.rowCrown = el('div.row', { role: 'group', 'aria-label': 'Tepenin konumu' }, ...this.crownButtons.values());
    this.rowDate = el('div.row', {}, this.b.date, this.b.day, this.b.gmt, this.b.today);
    this.rowChrono = el('div.row', { role: 'group', 'aria-label': 'Kronograf' }, this.b.start, this.b.reset);
    this.rowSet = el('div.row', {}, this.b.back, this.b.fwd, this.b.now);
    this.stageBox.append(this.tools = el('div.tools', {}, this.rowSpeed, this.rowSet, this.rowDate, this.rowCrown, this.rowChrono, this.rowRun, el('div.row', {}, this.b.flip, this.b.expand, this.b.slide, this.b.glass, this.b.sound)));

    this.meters.append(this.stateText,
      el('div.wind', { role: 'img', 'aria-label': 'Zemberek gerginliği' }, this.windBar),
      el('dl', {}, el('dt', {}, 'Zemberek'), this.dd.wind, el('dt', {}, 'Vuruş'), this.dd.beat, el('dt', {}, 'Balans genliği'), this.dd.amp, el('dt', {}, 'Gösterdiği saat'), this.dd.time, this.dt.gmt, this.dd.gmt, this.dt.date, this.dd.date, this.dt.chrono, this.dd.chrono));
    const head = el('header.bar', {}, el('strong', {}, 'Tezgâh'), this.title, btn('Ana sayfa', () => this.showMenu(), '.link'), this.count, this.meter);
    this.root.append(this.home.welcome, el('div.shell', {}, el('div.behind', {}, this.home.numeral, this.home.stills.poster), head, this.partsBox, this.stageBox, el('aside.guide', { 'aria-label': 'Talimatlar' }, this.guide, this.meters), this.home.poster), this.home.page);
  }

  private card(p: Part, c: HTMLCanvasElement) {
    const card = el('button.card', { type: 'button', title: 'Parçayı sürükleyip kasaya bırakın. Klavyede seçmek ve yerleştirmek için Enter tuşunu kullanın.' }, c, p.name);
    card.addEventListener('pointerdown', (e) => {
      if (e.button || this.drag || this.watch.busy) return;
      this.drag = { id: p.id, card, startX: e.clientX, startY: e.clientY, live: false, snapped: false, over: false, pointer: e.pointerId };
      card.setPointerCapture(e.pointerId);
    });
    card.addEventListener('pointermove', (e) => this.moveDrag(e));
    card.addEventListener('pointerup', (e) => { if (e.pointerId === this.drag?.pointer) this.endDrag(true); });
    card.addEventListener('pointercancel', (e) => { if (e.pointerId === this.drag?.pointer) this.endDrag(false); });
    // Keyboard and plain tap: show this part's instructions.
    card.addEventListener('click', (e) => {
      if (this.suppressClick) { this.suppressClick = false; return; }
      // Without a mouse: Enter picks the part, Enter again places it.
      if (e.detail === 0 && this.focusPart === p.id && !this.milestone) { if (!this.watch.busy) this.tryPlace(p.id, true); return; }
      this.focusPart = p.id; this.milestone = null; this.message = ''; this.refresh(); this.view(p.id);
    });
    return card;
  }
  private suppressClick = false;
  private focusPart: PartId | null = null;
  private get part(): Part | undefined { return this.focusPart && !this.assembly.installed.has(this.focusPart) ? this.cal.info(this.focusPart) : this.assembly.next; }

  // ---------- front page ----------
  get current() { return this.cal.id; }
  progress(id: CalibreId) {
    if (id === this.cal.id) return this.assembly.installed.size;
    try { return Math.min(spec(id).parts.length, (JSON.parse(store.get(keyOf(id)) ?? '{}') as { parts?: string[] }).parts?.length ?? 0); } catch { return 0; }
  }
  private showMenu(choose = false) {
    if (this.drag) this.endDrag(false);
    this.ask(null);
    this.inMenu = true; this.movement.winding = this.movement.shaking = false; this.setDir = 0;
    document.documentElement.classList.add('home');
    this.home.welcome.hidden = this.home.poster.hidden = this.home.page.hidden = false;
    this.watch.setGlass(false);
    this.watch.clear(); for (const p of this.cal.parts) this.watch.show(p.id);
    this.slideMode(false); this.leaveApart(); this.shutPoster();
    // The poster watch runs and shows the visitor's own time and date.
    tellTime(this.demo);
    this.watch.turnTo('dial'); this.home.reset(); this.home.refresh();
    this.setScene('poster'); this.stage.poster = true; this.stage.controls.enabled = false;
    this.watch.wear('poster'); this.worn = false;
    this.framing(); this.fitPoster();
    if (choose) this.home.poster.scrollIntoView({ behavior: 'instant' }); else scrollTo({ top: 0, behavior: 'instant' });
  }
  /** Leaves room for the number and the text. */
  private fitPoster() {
    const { textHeight, numeral } = this.home, s = document.documentElement.style;
    // On an upright screen the watch sits between the number and the text, and the bracelet ends there.
    const above = this.apart ? -40 : numeral.offsetTop + numeral.offsetHeight + 6, below = textHeight + 4;
    s.setProperty('--above', `${above}px`); s.setProperty('--below', `${below}px`);
    if (this.scene !== 'poster') return;
    if (this.apart) {
      const [a, b] = this.watch.span, v = this.stage.column(b - a - 6, this.home.room(upright()));
      this.whole = v.dist; this.stage.look(v.pos, v.target, v.aside); return;
    }
    const [pos, target] = this.heroView();
    if (upright()) {
      this.stage.resize(); // the new shape decides the scale
      this.stage.covered = below - above;
      // Step back until the case and its lugs, 50 mm, fit between the two.
      const room = Math.max(120, this.stageBox.clientHeight - above - below - 76);
      pos.sub(target).multiplyScalar(Math.max(1, (50 * this.stage.scale(pos.distanceTo(target))) / room)).add(target);
    } else this.stage.covered = 0;
    this.stage.look(pos, target);
  }
  /** Moves the one canvas between the two screens of the front page and leaves a picture where it was. */
  private setScene(to: 'welcome' | 'poster' | 'none') {
    const { stage, home } = this, was = this.scene;
    if (to === was) return;
    this.ask(null);
    if (was !== 'none') {
      if (was === 'poster') this.stage.settle();
      stage.render(0);
      const c = stage.renderer.domElement, s = home.stills[was]; s.width = c.width; s.height = c.height; s.getContext('2d')!.drawImage(c, 0, 0);
    }
    this.scene = to; this.stale = true; if (this.sliding) this.slideMode(false);
    this.stage.controls.enabled = to === 'poster' && this.apart;
    if (to === 'none') return;
    const up = to === 'welcome'; if (up) this.showcase.tell();
    document.documentElement.classList.toggle('welcoming', up);
    this.showcase.watch.root.visible = up; this.watch.root.visible = !up;
    stage.floating = up;
    if (!up) { stage.poster = true; stage.tall = this.apart; this.fitPoster(); stage.settle(); }
  }
  async pick(id: CalibreId) {
    if (this.switching || id === this.cal.id) return;
    this.setScene('poster');
    this.switching = true; this.home.poster.classList.add('busy');
    await this.open(id);
    this.switching = false; this.home.poster.classList.remove('busy');
    this.showMenu(true); this.watch.snap(); this.stage.settle(); void this.prepare();
  }
  private heroView(): [Vector3, Vector3] {
    if (upright()) return [new Vector3(-6, 140, 42), new Vector3(-1, 0, 1)];
    // Keep the watch in the right-hand part of the poster at any width.
    const x = -11.5 * Math.min(1.35, innerWidth / innerHeight);
    return [new Vector3(x - 8, 130, 38), new Vector3(x, 0, -2)];
  }
  private framing() { requestAnimationFrame(() => this.stage.resize()); }

  enter(fresh: boolean) {
    if (this.switching) return; // the next watch is still being built, its saved parts are not read yet
    this.ask(null);
    this.sound.wake();
    this.setScene('poster');
    this.inMenu = false; document.documentElement.classList.remove('home'); scrollTo(0, 0);
    this.home.welcome.hidden = this.home.poster.hidden = this.home.page.hidden = true;
    this.stage.poster = false; this.stage.controls.enabled = true;
    if (fresh) { this.assembly.reset(); this.movement.reset(); store.set(keyOf(this.cal.id), this.assembly.save()); store.drop(helpKey(this.cal.id)); this.milestone = null; }
    this.portray();
    this.proof = 0; this.earned = null;
    this.watch.clear(); for (const id of this.assembly.installed) this.watch.show(id);
    this.watch.setGlass(this.glass);
    this.worn = !this.assembly.next; this.watch.wear(this.worn ? 'bench' : null);
    this.message = ''; this.stateNote = ''; this.focusPart = null;
    this.slideMode(false); this.leaveApart(); this.shutPoster(); this.stage.controls.enabled = true; this.framing(); this.rebuildTray(); this.toStep();
    if (this.milestone) this.view(this.milestone); // back to what its text talks about
  }

  // ---------- taken apart ----------
  private expandWelcome(on: boolean, atOnce = !this.moves) { this.ask(null); this.showcase.watch.expand(on, atOnce); if (on) this.showcase.whole(); else { this.showcase.rest(atOnce); this.slideMode(false); } this.home.expanded(on); this.stale = true; }
  /** The buttons of the welcome screen. */
  expandHero() { this.expandWelcome(!this.showcase.watch.expanded); }
  zoomHero(f: number) {
    const spot = this.bubble.spot;
    if (f > 1 && spot) this.showcase.focus(spot); // closer to the part that was asked about
    this.showcase.closer(f); this.stale = true;
  }
  /** The chosen movement on the poster is apart; it then turns slowly until somebody takes it in hand. */
  private apart = false; private whole = 0; private idle = 0; private pace = 0; private taken = false;
  expandPoster() {
    if (this.switching) return;
    const on = !this.apart; this.ask(null); this.apart = on; this.slideMode(false);
    this.watch.expand(on, !this.moves, true); this.stage.tall = this.stage.dark = on; this.stage.controls.enabled = on; this.idle = this.pace = 0; this.taken = false; this.stage.orbit = 0;
    document.documentElement.classList.toggle('apart', on); this.home.opened(on); this.home.turned(this.watch.side);
    this.fitPoster(); if (!this.moves) this.stage.settle();
  }
  private shutPoster() {
    this.apart = false; this.stage.tall = this.stage.dark = false; this.stage.orbit = 0; this.stage.controls.enabled = false;
    document.documentElement.classList.remove('apart'); this.home.opened(false);
  }
  zoomPoster(f: number) {
    this.idle = this.pace = 0; this.taken = true;
    if (f < 1 && this.stage.distance / f > this.whole * 0.98) this.fitPoster(); // the whole watch fits again
    else this.stage.closer(f, f > 1 ? this.bubble.spot : null);
  }
  private wander(dt: number) {
    const free = this.moves && this.apart && !this.watch.moving && !this.bubble.id && !this.held && !this.sliding && !this.stage.gliding && this.stage.distance > this.whole * 0.95;
    this.idle = free ? this.idle + dt : 0;
    this.pace = this.idle > (this.taken ? 5 : 0.6) ? this.pace + (1 / 50 - this.pace) * (1 - Math.exp(-dt / 0.8)) : 0;
    this.stage.orbit = this.pace;
  }
  private held = false;
  private sliding = false;
  /** Dragging slides the picture instead of turning the watch. */
  slideMode(on: boolean) {
    this.sliding = on; this.stage.sliding = on; this.home.sliding(on); this.b.slide.setAttribute('aria-pressed', String(on));
    document.documentElement.classList.toggle('sliding', on);
  }
  slideHero() { this.slideMode(!this.sliding); }
  private expandBench(on: boolean) {
    this.ask(null); this.watch.expand(on, !this.moves, true); this.stage.tall = on; if (!on) this.slideMode(false);
    this.refresh(); // the controls make room first
    if (on) {
      // Seen from 30 degrees above, the whole column between the case and the last part.
      const [a, b] = this.watch.span, high = b - a - 6, d = (high * 0.87 + 40) / (2 * Math.tan((this.stage.camera.fov * Math.PI) / 360) * 0.8), up = Math.PI / 6;
      this.stage.look(new Vector3(d * Math.cos(up) * 0.5, high * 0.5 + d * Math.sin(up), d * Math.cos(up) * 0.866), new Vector3(0, high * 0.5, 0));
    } else if (!this.inMenu) this.stage.look(new Vector3(0, 112, 70));
  }
  private leaveApart() {
    if (!this.watch.expanded) return;
    this.ask(null); this.watch.expand(false, !this.moves); this.stage.tall = false; this.slideMode(false); this.refresh();
  }
  /** Names a part in a bubble and lights it up; null closes the bubble. */
  private ask(hit: Hit | null) {
    if (!this.bubble || (!hit && !this.bubble.id)) return;
    const w = this.scene === 'welcome' && this.inMenu ? this.showcase.watch : this.watch;
    this.showcase.watch.mark(null); this.watch.mark(null); this.stale = true; this.showcase.asked = !!hit;
    if (!hit) { this.bubble.hide(); return; }
    const { id } = hit, p = id === 'case' || id === 'bracelet' || id === 'clasp' ? null : w.cal.info(id);
    w.mark(hit.object); this.home.hinted();
    this.bubble.show(hit, p ? { name: p.name, en: p.en, text: p.brief ?? p.why } : BODY[id as keyof typeof BODY], w !== this.watch ? this.home.welcome : this.inMenu ? this.home.poster : this.stageBox);
    if (w !== this.watch && this.showcase.near) this.showcase.focus(this.bubble.spot!);
  }
  /** Fingers and mouse on the picture: turning and zooming the welcome watch, and asking about a part. */
  private gestures() {
    const c = this.stage.renderer.domElement, down = new Map<number, { x: number; y: number }>();
    let moved = 0, gap = 0, last = 0;
    const hero = () => this.inMenu && this.scene === 'welcome', poster = () => this.inMenu && this.scene === 'poster' && this.apart;
    const { controls } = this.stage;
    controls.addEventListener('start', () => { this.held = this.taken = true; }); controls.addEventListener('end', () => { this.held = false; });
    // On the front page the wheel belongs to the page, unless it stands for two fingers on a touchpad.
    this.stageBox.addEventListener('wheel', (e) => { controls.enableZoom = !this.inMenu || e.ctrlKey; }, { capture: true, passive: true });
    this.stageBox.addEventListener('pointerdown', () => { controls.enableZoom = true; }, { capture: true });
    const spread = () => { const [a, b] = [...down.values()]; return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0; };
    let slid = false, button = 0;
    c.addEventListener('pointerdown', (e) => {
      if (e.button && !(hero() && e.button === 2)) return;
      if (!down.size) { moved = 0; button = e.button; }
      down.set(e.pointerId, { x: e.clientX, y: e.clientY }); gap = spread(); last = e.timeStamp;
      if (hero()) { c.setPointerCapture(e.pointerId); this.showcase.hold(); }
    });
    c.addEventListener('pointermove', (e) => {
      const at = down.get(e.pointerId); if (!at) return;
      const dx = e.clientX - at.x, dy = e.clientY - at.y; moved += Math.hypot(dx, dy); at.x = e.clientX; at.y = e.clientY;
      if (!hero() || moved < 5) return;
      this.stale = true;
      if (down.size > 1) {
        const g = spread(), [a, b] = [...down.values()], box = c.getBoundingClientRect();
        this.showcase.pinch(dx / 2, dy / 2, gap ? g / gap : 1, (a!.x + b!.x) / 2 - box.left - box.width / 2, (a!.y + b!.y) / 2 - box.top - box.height / 2);
        gap = g; moved = 99; slid = true;
      } else if (this.sliding || button === 2 || e.shiftKey) { this.showcase.slide(dx, dy); slid = true; } else this.showcase.drag(dx, dy, (e.timeStamp - last) / 1000);
      last = e.timeStamp;
    });
    const end = (tap: boolean) => (e: PointerEvent) => {
      if (!down.delete(e.pointerId)) return;
      if (down.size) { gap = 0; return; }
      if (slid) { slid = false; this.showcase.settle(); }
      if (hero() && e.timeStamp - last > 80) this.showcase.hold(); // held still before letting go
      if (tap && moved < 8 && !button) this.touch(e);
    };
    c.addEventListener('pointerup', end(true)); c.addEventListener('pointercancel', end(false));
    c.addEventListener('contextmenu', (e) => { if (hero()) e.preventDefault(); });
    // Two fingers belong to the watch; without this the browser may take them for scrolling.
    for (const t of ['touchstart', 'touchmove'] as const) c.addEventListener(t, (e) => { if ((hero() || poster()) && e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
    c.addEventListener('wheel', (e) => { if (hero() && e.ctrlKey) { e.preventDefault(); this.zoomHero(Math.exp(-e.deltaY * 0.01)); } }, { passive: false });
  }
  /** Finds the part under a tap. A finger is thicker than a balance staff, so the surroundings count as well. */
  private touch(e: PointerEvent) {
    const hero = this.inMenu && this.scene === 'welcome', watch = hero ? this.showcase.watch : this.watch;
    if (!hero && ((this.inMenu && !this.apart) || !watch.expanded)) return;
    const box = this.stage.renderer.domElement.getBoundingClientRect();
    const at = (dx: number, dy: number) => watch.hit(new Vector2(((e.clientX + dx - box.left) / box.width) * 2 - 1, -((e.clientY + dy - box.top) / box.height) * 2 + 1), this.stage.camera);
    let hit = at(0, 0);
    for (const r of e.pointerType === 'mouse' ? [4] : [7, 14]) for (let i = 0; i < 8 && !hit; i++) hit = at(r * Math.cos((i * TAU) / 8), r * Math.sin((i * TAU) / 8));
    this.ask(hit && hit.id === this.bubble.id ? null : hit);
  }

  // ---------- steps ----------
  private rebuildTray() {
    if (this.partsBox.contains(document.activeElement)) this.refocus = true;
    this.b.expand.hidden = !this.assembly.installed.size;
    this.partsBox.replaceChildren();
    let group = '', grid: HTMLElement | null = null;
    for (const p of this.cal.parts) {
      if (this.assembly.installed.has(p.id)) continue;
      if (p.group !== group || !grid) { group = p.group; grid = el('div.grid'); this.partsBox.append(el('h2', {}, group), grid); }
      grid.append(this.cards.get(p.id)!);
    }
    if (!group) this.partsBox.append(el('p.empty', {}, 'Tepsi boş. Bütün parçalar saatin içinde.'));
  }

  /** Turns the watch and moves the camera to where the current part goes. */
  private toStep() {
    this.refresh();
    if (this.milestone) return;
    const p = this.part;
    if (p) { this.view(p.id); this.cards.get(p.id)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    else { this.watch.turnTo('dial'); this.stage.look(new Vector3(0, 108, 68)); }
  }
  private view(id: PartId) {
    this.leaveApart();
    const p = this.cal.info(id), m = this.watch.parts.get(id)!;
    this.watch.turnTo(p.side);
    // Movement (x, y) lies on the bench as (z, x); turning the watch over mirrors z.
    const s = p.side === 'back' ? 1 : -1;
    const at = new Vector3(m.anchor.y, 0, s * m.anchor.x).multiplyScalar(0.55);
    const d = Math.min(1, Math.max(0.62, (this.sizes.get(id)! + 12) / 40));
    this.stage.look(new Vector3(at.x, 112 * d, at.z + 70 * d), at);
  }
  flip() {
    if (!this.watch.turning) { this.ask(null); this.watch.turnTo(this.watch.side === 'back' ? 'dial' : 'back'); if (!this.inMenu && !this.watch.expanded) this.stage.look(new Vector3(0, 112, 70)); }
    return this.watch.side;
  }

  private tryPlace(id: PartId, byHand: boolean) {
    const r = this.assembly.check(id);
    if (!r.ok) { this.message = r.reason; this.sound.refuse(); this.watch.hide(id); this.focusPart = id; this.milestone = null; this.refresh(); return; }
    this.sound.wake(); this.leaveApart();
    this.message = ''; this.stateNote = '';
    this.watch.turnTo(this.cal.info(id).side);
    this.assembly.install(id);
    if (!byHand) store.set(helpKey(this.cal.id), '1');
    store.set(keyOf(this.cal.id), this.assembly.save());
    this.focusPart = null;
    this.cards.get(id)!.classList.remove('held');
    this.rebuildTray(); this.refresh(true);
    this.watch.place(id, () => {
      if (this.glass) this.watch.setGlass(true);
      if (!this.assembly.next && !this.worn && !this.inMenu) { this.worn = true; this.watch.wear('bench', true); this.sound.seat(); }
      this.milestone = this.cal.spec.milestones[id] ? id : null;
      if (!this.inMenu) this.toStep();
    });
  }

  // ---------- dragging ----------
  private readonly ray = new Raycaster();
  private moveDrag(e: PointerEvent) {
    const d = this.drag;
    if (!d || e.pointerId !== d.pointer) return;
    if (!d.live) {
      if (Math.hypot(e.clientX - d.startX, e.clientY - d.startY) < 7) return;
      d.live = true; this.leaveApart(); d.card.classList.add('held'); document.body.style.cursor = 'grabbing';
      this.message = ''; this.milestone = null; this.focusPart = d.id; this.refresh(); this.watch.turnTo(this.cal.info(d.id).side);
      const m = this.watch.parts.get(d.id)!;
      const s = Math.min(19, Math.max(2.2, this.sizes.get(d.id)! / 2 + 0.6));
      const r = d.id === 'stem' ? 3.6 : s;
      this.marker.geometry.dispose(); this.marker.geometry = new RingGeometry(r - 0.3, r, 96);
      this.marker.position.copy(m.anchor); this.marker.visible = true;
    }
    const box = this.stage.renderer.domElement.getBoundingClientRect();
    d.over = e.clientX > box.left && e.clientX < box.right && e.clientY > box.top && e.clientY < box.bottom;
    if (!d.over) { this.watch.hide(d.id); d.snapped = false; return; }
    const m = this.watch.parts.get(d.id)!;
    this.ray.setFromCamera(new Vector2(((e.clientX - box.left) / box.width) * 2 - 1, -((e.clientY - box.top) / box.height) * 2 + 1), this.stage.camera);
    this.watch.root.updateMatrixWorld(true);
    // Hover a little above the seat, on the side the part comes from.
    const lift = m.from.clone().multiplyScalar(d.id === 'stem' ? 0 : 7);
    const world = this.watch.frame.localToWorld(m.anchor.clone().add(lift));
    const hit = this.ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), -world.y), new Vector3());
    if (!hit) return;
    const off = this.watch.frame.worldToLocal(hit).sub(m.anchor);
    const near = Math.hypot(off.x, off.y);
    d.snapped = near < (d.id === 'stem' ? 11 : 5.5);
    if (d.snapped) off.multiply(new Vector3(0.25, 0.25, 1));
    if (d.id === 'stem' && off.y < 6) off.y = 6; // cannot pass through the case wall
    this.watch.hover(d.id, off);
  }
  private endDrag(drop: boolean) {
    const d = this.drag; this.drag = null;
    if (!d) return;
    document.body.style.cursor = ''; d.card.classList.remove('held'); this.marker.visible = false;
    if (!d.live) return;
    this.suppressClick = true; setTimeout(() => { this.suppressClick = false; });
    if (drop && d.snapped) this.tryPlace(d.id, true);
    else { this.watch.hide(d.id); if (drop && d.over) { this.message = 'Parçayı biraz daha yaklaştırıp mavi halkanın üzerinde bırakın.'; this.refresh(); } }
  }

  // ---------- running ----------
  private toggleRun() {
    this.sound.wake();
    const m = this.movement;
    if (m.running) { m.stop(); this.stateNote = m.caps.mode === 'freewheel' ? 'Çarklar durduruldu.' : 'Balans durduruldu.'; }
    else if (!m.start()) this.stateNote = 'Zemberek boş. Önce “Kur” düğmesine basılı tutun.';
    else this.stateNote = m.caps.mode === 'locked' ? 'Palet taşı kaçış çarkını yakaladı. Zemberek itiyor ancak çarklar dönemiyor. Bunun için balans gereklidir.' : '';
    this.refresh();
  }
  private setSpeed(v: number) {
    const slow = v < 1, wasSlow = this.movement.speed < 1;
    this.movement.speed = v;
    // Slow motion is for watching the pallet fork, so go and look at it.
    const [x, y] = this.cal.spec.axes.pallet!;
    if (this.watch.side === 'back' && slow) this.stage.look(new Vector3(y - 1, 44, x + 18), new Vector3(y, 0, x));
    else if (wasSlow && !slow) this.stage.look(new Vector3(0, 112, 70));
    this.refresh();
  }
  private pullCrown(to: CrownPosition) {
    const m = this.movement;
    if (to === m.crown) return;
    m.settleDate(); m.setCrown(to); this.setTarget = this.dateTarget = null; this.setDir = 0; this.sound.wake(); this.sound.click();
    this.stateNote = to === 'wind' ? '' : to === 'date' ? `Tepe bir kademe dışarıda. ${this.cal.spec.gmt ? 'Bir yöne çevirince tarih, diğer yöne çevirince 24 saat ibresi ilerler.' : this.cal.spec.day ? 'Bir yöne çevirince tarih, diğer yöne çevirince gün ilerler.' : 'Ayar çarkı tarih düzelticisine yanaştı.'}`
      : this.cal.spec.hacking ? `Tepe sonuna kadar dışarıda. Durdurma kolu ${this.cal.spec.hacking === 'wheel' ? 'saniye çarkını' : 'balansı'} tuttu, saat bekliyor.` : 'Tepe dışarıda. Kayar pinyon ayar çarkına geçti, artık ibreleri çeviriyor.';
    this.refresh();
  }
  /** The two pushers in the case wall. */
  private push(which: 'start' | 'reset') {
    const m = this.movement; this.sound.wake();
    if (!(which === 'start' ? m.pushStart() : m.pushReset())) return;
    this.sound.click();
    this.stateNote = which === 'reset' ? 'Çekiç üç kalbe birden vurdu, kronograf ibreleri en kısa yoldan sıfıra döndü.'
      : m.chrono === 'stop' ? 'Salınan pinyon ayrıldı, fren kronograf çarkını tuttu. Saat çalışmaya devam ediyor.'
      : m.running ? 'Salınan pinyon kronograf çarkına yaslandı. Çalışırken sıfırlama kilitlidir.' : 'Kronograf bağlandı ama saat durduğu için ilerlemiyor.';
    this.refresh();
  }
  private setNow() {
    const n = new Date(), day = this.cal.spec.crown.includes('date') ? 86400 : 43200; // with a date, midnight must fall at night
    const want = n.getHours() * 3600 + n.getMinutes() * 60 + n.getSeconds();
    const diff = mod(want - this.movement.displayTime + day / 2, day) - day / 2;
    this.setTarget = this.movement.displayTime + diff;
  }
  private stepSetting(dt: number) {
    const m = this.movement;
    if (m.crown === 'date') {
      if (this.setDir) { if (this.quick === 'day') m.turnDay(dt * 2.4); else if (this.quick === 'gmt') m.turnGmt(dt * 4); else m.turnDate(dt * 2.4); }
      else if (this.dateTarget) {
        // First the date, then the crown turns the other way for the day.
        if (m.date !== this.dateTarget.getDate()) m.turnDate(dt * 4);
        else if (m.caps.day && m.day !== weekday(this.dateTarget)) m.turnDay(dt * 4);
        else { m.settleDate(); this.dateTarget = null; }
      }
      return;
    }
    if (!m.stemOut) return;
    if (this.setDir) m.turnHands(this.setDir * dt * TAU * 0.35);
    else if (this.setTarget != null) {
      const left = this.setTarget - m.displayTime;
      const max = dt * 3600 * 1.6, s = Math.sign(left) * Math.min(Math.abs(left), Math.max(max * Math.min(1, Math.abs(left) / 900), dt * 60));
      m.turnHands((s / 3600) * TAU);
      if (Math.abs(left) < 0.5) this.setTarget = null;
    }
  }

  // ---------- drawing ----------
  private refocus = false;
  private refresh(placing = false) {
    const { b, movement: m, assembly: a } = this;
    const n = a.installed.size;
    this.count.textContent = `${n} / ${this.cal.parts.length} parça`; this.meter.value = n;
    const p = this.part, ms = this.milestone ? this.cal.spec.milestones[this.milestone] : null;
    for (const [id, c] of this.cards) c.classList.toggle('next', id === a.next?.id);
    this.stage.wake();
    const kids: Node[] = [];
    if (ms) kids.push(el('h1', {}, ms.title), el('p', {}, ms.how), el('p.why', {}, ms.why),
      el('button.primary', { type: 'button', onclick: () => { this.milestone = null; this.toStep(); } }, 'Sonraki parçaya geç'));
    else if (p) {
      kids.push(el('p.ref', {}, `${this.cal.parts.indexOf(p) + 1}. adım${p.ref ? `, ETA parça no. ${p.ref}` : ''}`), el('div', {}, el('h1', {}, p.name), el('p.en', { lang: 'en' }, p.en)), el('p', {}, p.how));
      if (this.message) kids.push(el('p.note', { role: 'alert' }, this.message));
      kids.push(el('button.primary', { type: 'button', disabled: placing, onclick: () => { if (!this.watch.busy) this.tryPlace(p.id, false); } }, 'Otomatik yerleştir'));
      if (this.focusPart && a.next && a.next.id !== p.id) kids.push(el('button.link', { type: 'button', onclick: () => { this.focusPart = null; this.message = ''; this.toStep(); } }, `Sıradaki parçaya dön: ${a.next.name}`));
      kids.push(el('p.why', {}, p.why));
    } else kids.push(...this.finale());
    if (this.guide.contains(document.activeElement)) this.refocus = true;
    this.guide.replaceChildren(...kids);
    // The button that had the focus is gone; without a mouse one goes on from the new one.
    if (this.refocus && !placing && !this.inMenu) { this.refocus = false; if (document.activeElement === document.body) this.guide.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }); }

    b.glass.setAttribute('aria-pressed', String(this.glass)); b.sound.setAttribute('aria-pressed', String(this.sound.enabled));
    b.expand.textContent = this.watch.expanded ? 'Topla' : 'Genişlet'; b.expand.setAttribute('aria-pressed', String(this.watch.expanded));
    b.sound.textContent = this.sound.enabled ? 'Ses açık' : 'Ses kapalı';
    this.rowRun.hidden = !m.caps.canWind;
    b.wind.hidden = b.run.hidden = b.release.hidden = !m.caps.canWind;
    b.shake.hidden = !m.caps.automatic;
    this.rowCrown.hidden = !m.caps.canSet && !m.caps.date;
    for (const [c, x] of this.crownButtons) { x.setAttribute('aria-pressed', String(m.crown === c)); x.disabled = (c === 'set' && !m.caps.canSet) || (c === 'date' && !m.caps.date); }
    this.rowDate.hidden = m.crown !== 'date'; b.day.disabled = !m.caps.day; b.gmt.disabled = !m.caps.gmt;
    this.rowChrono.hidden = !m.caps.chronograph; b.start.textContent = m.chrono === 'run' ? 'Kronografı durdur' : 'Kronografı başlat'; b.reset.disabled = m.chrono !== 'stop';
    this.rowSet.hidden = !m.stemOut;
    this.rowSpeed.hidden = m.caps.mode !== 'ticking';
    this.speedButtons.forEach((s, i) => s.setAttribute('aria-pressed', String(m.speed === [0.04, 1, 60, 600][i])));
    if (this.watch.expanded) for (const r of [this.rowRun, this.rowCrown, this.rowDate, this.rowSet, this.rowSpeed, this.rowChrono]) r.hidden = true;
    b.glass.hidden = this.watch.expanded; b.slide.hidden = !this.watch.expanded;
    this.meters.hidden = !m.caps.canWind;
    if (!this.inMenu) this.stage.covered = this.tools.offsetHeight;
    this.readouts();
  }

  /** What the guide says once every part is in. */
  private finale(): Node[] {
    const id = this.cal.id, had = this.session.builds[id], e = this.earned, helped = !!store.get(helpKey(id));
    const kids: Node[] = [el('h1', {}, 'Montaj tamamlandı'), el('p', {}, 'Bütün parçalar yerinde. Saati kurun, ayarlayın ve çalıştırın. Arka camdan mekanizmayı izlemek için saati çevirin.')];
    if (e) {
      kids.push(el('div.reward', { role: 'status' }, el('b', {}, `${e.points} puan kazanıldı`), el('span', {}, `${e.promoted ? `Yeni seviye: ${rank(this.session.points).name}. ` : ''}Toplam puan: ${this.session.points}.`)));
      if (!this.session.me) kids.push(el('button.primary', { type: 'button', onclick: () => this.account.open('up') }, 'Puanı hesaba aktar'));
      else kids.push(el('button.primary', { type: 'button', onclick: () => { this.showMenu(true); } }, 'Başka bir mekanizma seç'));
    } else if (had === undefined) kids.push(el('p.why', {}, `Saat çalışmaya başladığında ${POINTS[id] + (helped ? 0 : HAND_BONUS)} puan kazanılır.`));
    if (helped && had !== true) kids.push(el('p.why', {}, `Montaja baştan başlanıp her parça elle yerleştirilirse ${HAND_BONUS} puan daha kazanılır.`));
    return kids;
  }
  /** Rewards the visitor once the complete watch has really run for a few seconds. */
  private watchProof(dt: number) {
    const m = this.movement;
    if (this.proof >= PROOF || this.assembly.next || !m.running || m.hacked || m.caps.mode !== 'ticking') return;
    if ((this.proof += dt) < PROOF) return;
    const was = rank(this.session.points), points = this.session.finish(this.cal.id, !store.get(helpKey(this.cal.id)));
    if (points) this.earned = { points, promoted: rank(this.session.points) !== was };
    this.refresh();
  }

  private barAt = '';
  private readouts() {
    const { movement: m, b, dd } = this;
    if (!m.caps.canWind) return;
    b.wind.disabled = m.crown !== 'wind' || (m.full && !this.cal.spec.automatic && !m.winding); b.release.disabled = m.wind === 0;
    const set = (e: HTMLElement, t: string) => { if (e.textContent !== t) e.textContent = t; };
    set(b.run, m.running ? 'Durdur' : 'Çalıştır');
    const full = `scaleX(${m.windFraction.toFixed(4)})`; if (full !== this.barAt) this.windBar.style.transform = this.barAt = full;
    set(dd.wind, m.full ? `Tam kurulu, ${this.cal.spec.reserveHours} saat` : `${m.hoursLeft.toFixed(1).replace('.', ',')} saat`);
    set(dd.beat, m.running && !m.hacked && m.caps.mode === 'ticking' ? `${number(this.cal.spec.beatsPerHour)} / saat` : 'Yok');
    set(dd.amp, `${Math.round((m.amplitude * 180) / Math.PI)}°`);
    const s = mod(m.displayTime, 43200), two = (v: number) => String(Math.floor(v)).padStart(2, '0');
    set(dd.time, m.caps.motionWorks ? `${two(Math.floor(s / 3600) || 12)}:${two((s % 3600) / 60)}` : 'Henüz yok');
    set(dd.date, m.caps.date ? `${m.caps.day ? `${DAYS[m.day]}, ayın` : 'Ayın'} ${m.date}. günü` : 'Henüz yok');
    const g = mod(m.gmtTime, 86400); set(dd.gmt, m.caps.gmt ? `${two(g / 3600)}:${two((g % 3600) / 60)}` : 'Henüz yok');
    const c = m.chronoTime; set(dd.chrono, m.caps.chronograph ? `${two(c / 3600)}:${two((c % 3600) / 60)}:${two(c % 60)}` : 'Henüz yok');
    set(this.stateText, m.shaking ? (this.cal.spec.windsOneWay ? 'Rotor savruluyor. Bu mekanizmada yalnızca bir yöne dönerken kuruyor, diğer yönde boşa dönüyor.' : 'Rotor savruluyor. Hangi yöne dönerse dönsün zembereği aynı yönde kuruyor.')
      : m.winding && m.full ? (this.cal.spec.automatic ? 'Zemberek tam kurulu. Dış ucu kovan duvarında kayıyor, zorlanmıyor.' : 'Zemberek tam kurulu. Tepe bu noktadan sonra zorlanmamalıdır.')
      : m.winding ? 'Tepe döndükçe tırnak dişlerin üzerinden atlıyor, zemberek mile sarılıyor.'
      : m.freewheeling ? 'Eşapman yok. Çarklar boşa dönüyor ve zemberek hızla boşalıyor.'
      : this.stateNote || (m.hacked ? 'Tepe dışarıda, durdurma kolu saati bekletiyor.' : m.running ? 'Saat çalışıyor.' : m.wind > 0 ? 'Zemberek gergin, çalıştırmaya hazır.' : 'Zemberek boş.'));
  }

  private frame = (t: number) => {
    // About thirty pictures a second are enough while only the hands of the poster watch move, or a watch goes round slowly by itself.
    // Otherwise it is every picture of the screen, or every other one of a very fast screen.
    const calm = this.inMenu && !this.stale && (this.scene === 'welcome' ? this.showcase.drifting
      : this.scene === 'poster' && !this.watch.turning && !this.watch.moving && !this.stage.gliding && (this.apart ? this.pace > 0 : this.watch.side === 'dial'));
    if (t - this.last < (calm ? 28 : 9.5)) { requestAnimationFrame(this.frame); return; }
    const real = (t - this.last) / 1000; this.last = t;
    const dt = Math.min(real, 0.1);
    // Both watches of the front page show the visitor's time, also after the page was in the background.
    if (real > 1 && this.inMenu && !this.switching) { tellTime(this.demo); this.showcase.tell(); this.stale = true; }
    const m = this.inMenu ? this.demo : this.movement;
    const was = m.running, letting = m.releasing;
    if (this.inMenu && !this.switching) {
      const y = scrollY, h = this.stageBox.clientHeight;
      this.setScene(y < h / 2 ? 'welcome' : y < h * 2 ? 'poster' : 'none');
    }
    // The welcome watch runs while it fills the screen. Scrolling on stops it, scrolling back lets it go on.
    const rolling = this.moves && scrollY < 4;
    if (this.admin.open || this.switching || (this.inMenu && (this.scene === 'none' || (this.scene === 'welcome' && !rolling && !this.stale)))) { requestAnimationFrame(this.frame); return; }
    if (this.inMenu && this.scene === 'welcome') {
      this.stale = false;
      this.showcase.step(rolling ? dt : 0, this.stage, !upright());
      this.home.welcome.classList.toggle('near', this.showcase.near);
      this.stage.render(real, true, calm); this.bubble.follow(this.stage.camera, 60); requestAnimationFrame(this.frame);
      return;
    }
    if (this.inMenu) this.demo.wind = this.cal.windTurns * 0.9; else this.stepSetting(dt);
    m.step(dt);
    const moved = this.watch.update(dt, m) || this.marker.visible || this.drag !== null || this.stale; this.stale = false;
    if (this.inMenu) this.wander(dt);
    else {
      if (was && !m.running && m.wind === 0) { this.stateNote = m.caps.mode === 'freewheel' ? 'Bütün güç birkaç saniyede boşaldı. Eşapman olmadan saat çalışmaz.' : 'Zemberek boşaldı, saat durdu. Yeniden kurulabilir.'; }
      if (letting && !m.releasing) this.stateNote = '';
      this.watchProof(dt); this.readouts();
    }
    if (this.marker.visible) (this.marker.material as MeshBasicMaterial).opacity = this.drag?.snapped ? 1 : 0.55 + 0.3 * Math.sin(t / 180);
    this.stage.render(real, moved, calm); this.bubble.follow(this.stage.camera);
    requestAnimationFrame(this.frame);
  };
}
