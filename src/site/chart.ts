import { el } from '../ui/dom';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag: string, a: Record<string, string | number>, text?: string) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) e.setAttribute(k, String(v)); if (text != null) e.textContent = text; return e; };

export interface Point { /** under the axis */ tick: string; value: number | null; /** drawn lighter: not finished yet */ open?: boolean; /** lines of the tooltip, the figure first */ tip: string[] }
export interface Look { label: string; height: number; format: (v: number) => string; /** Values run up and down from zero; anything above this is cut off and written out. */ cap?: number }

/** Round steps for an axis from `min` to `max`. */
export function ticks(min: number, max: number, whole: boolean): number[] {
  const raw = (max - min || 1) / 4, p = 10 ** Math.floor(Math.log10(raw)), step = Math.max(whole ? 1 : 0, [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw && (!whole || s % 1 === 0)) ?? 10 * p);
  const out: number[] = []; for (let i = Math.floor(min / step + 1e-9); i <= Math.ceil(max / step - 1e-9); i++) out.push(+(i * step).toFixed(9));
  return out;
}

/** Columns over time, growing from zero. The pointer, a finger or the arrow keys pick one; everything it says is also in the table below. */
export class Chart {
  readonly root = el('div.chart');
  private readonly tip = el('div.tip', { hidden: true, role: 'status' });
  private points: Point[] = [];
  private look!: Look;
  private at = -1;
  private width = 0;

  /** `onPick`: the same column in the other chart should light up. */
  constructor(private readonly onPick: (i: number) => void) {
    this.root.tabIndex = 0; this.root.setAttribute('role', 'group');
    new ResizeObserver(() => { if (this.points.length && this.root.clientWidth !== this.width) this.draw(); }).observe(this.root);
    const find = (e: PointerEvent) => this.pick(Math.min(this.points.length - 1, Math.max(0, Math.floor((e.clientX - this.root.getBoundingClientRect().left - this.left) / this.band))));
    this.root.addEventListener('pointermove', find); this.root.addEventListener('pointerdown', find);
    this.root.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') this.pick(-1); }); this.root.addEventListener('blur', () => this.pick(-1));
    this.root.addEventListener('keydown', (e) => {
      const n = this.points.length, to = { ArrowLeft: this.at < 0 ? n - 1 : this.at - 1, ArrowRight: this.at + 1, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault(); this.pick(Math.min(n - 1, Math.max(0, to)));
    });
  }
  show(points: Point[], look: Look) { this.points = points; this.look = look; this.at = -1; this.draw(); }

  private left = 0; private band = 1;
  private draw() {
    const { points, look } = this, W = this.width = this.root.clientWidth, H = look.height, top = 20, foot = 24;
    if (!W) return;
    const cap = look.cap ?? Infinity, v = points.map((p) => (p.value === null ? null : Math.min(p.value, cap))), known = v.filter((x) => x !== null);
    const steps = ticks(Math.min(0, ...known), Math.max(look.cap ? 0.1 : 4, ...known), !look.cap), lo = steps[0]!, hi = steps.at(-1)!;
    const names = steps.map(look.format); this.left = Math.max(...names.map((n) => n.length)) * 7.4 + 10;
    const band = this.band = (W - this.left - 2) / points.length, y = (n: number) => top + (H - top - foot) * (1 - (n - lo) / (hi - lo)), w = Math.max(1, Math.min(24, band - Math.min(2, band * 0.3)));
    const s = svg('svg', { width: W, height: H, 'aria-hidden': 'true' });
    steps.forEach((n, i) => s.append(svg('line', { x1: this.left, x2: W, y1: y(n), y2: y(n), class: n === 0 ? 'zero' : 'grid' }), svg('text', { x: this.left - 8, y: y(n) + 4, 'text-anchor': 'end' }, names[i])));
    const every = Math.ceil((Math.max(...points.map((p) => p.tick.length)) * 7 + 14) / band); // counted from the right, so the newest always has its name
    points.forEach((p, i) => {
      const x = this.left + band * (i + 0.5), n = v[i] ?? null, g = svg('g', { class: `col${p.open ? ' open' : ''}${n !== null && n < 0 ? ' down' : ''}` });
      if (n) {
        const a = y(0), b = y(n), r = Math.min(4, w / 2, Math.abs(a - b)), d = Math.sign(a - b), l = x - w / 2, q = x + w / 2;
        g.append(svg('path', { d: `M${l} ${a}V${b + d * r}Q${l} ${b} ${l + r} ${b}H${q - r}Q${q} ${b} ${q} ${b + d * r}V${a}Z` }));
        if (p.value! > cap) g.append(svg('text', { x: Math.min(x, W - 18), y: b - 5, 'text-anchor': 'middle' }, look.format(p.value!)));
      }
      const away = points.length - 1 - i;
      if (away % every === 0) { const half = p.tick.length * 3.6; g.append(svg('text', { x: Math.min(Math.max(x, half), W - half), y: H - 6, 'text-anchor': 'middle' }, p.tick)); }
      s.append(g);
    });
    this.root.setAttribute('aria-label', look.label);
    this.root.replaceChildren(s, this.tip); this.mark(this.at);
  }

  private pick(i: number) { if (i === this.at) return; this.mark(i); this.onPick(i); }
  mark(i: number) {
    this.at = i; const cols = this.root.querySelectorAll('.col');
    cols.forEach((c, k) => c.classList.toggle('on', k === i)); this.root.classList.toggle('picking', i >= 0);
    const p = this.points[i]; this.tip.hidden = !p; if (!p) return;
    this.tip.replaceChildren(...p.tip.map((t, k) => el(k ? 'span' : 'b', {}, t)));
    const x = this.left + this.band * (i + 0.5), w = this.tip.offsetWidth;
    this.tip.style.left = `${x + 14 + w > this.width ? Math.max(0, x - 14 - w) : x + 14}px`;
  }
}
