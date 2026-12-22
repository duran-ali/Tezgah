import { Vector3, type Camera } from 'three';
import type { Hit } from '../render/explode';
import { el } from './dom';

export interface Words { name: string; en: string; text: string }
type Seat = 'right' | 'left' | 'above' | 'below';
/** Distance between the touched spot and the bubble. */
const AWAY = 46, EDGE = 10;

/** A speech bubble whose tail stays on the part while the watch turns. */
export class Bubble {
  private readonly box = el('div.bubble', { role: 'status', hidden: true });
  private readonly tail: SVGPathElement;
  private readonly svg: SVGSVGElement;
  private hit: Hit | null = null;
  private seat: Seat = 'right';
  private size = { w: 0, h: 0 };
  /** `onClose` runs when the visitor closes it. */
  constructor(private host: HTMLElement, private readonly onClose: () => void) {
    const NS = 'http://www.w3.org/2000/svg';
    this.svg = document.createElementNS(NS, 'svg'); this.svg.setAttribute('class', 'tail'); this.svg.setAttribute('aria-hidden', 'true');
    this.tail = document.createElementNS(NS, 'path'); this.svg.append(this.tail); this.svg.style.display = 'none';
    host.append(this.svg, this.box);
  }
  /** The spot in the world the bubble points at. */
  get spot() { return this.hit && this.hit.object.localToWorld(this.hit.at.clone()); }
  get id() { return this.hit?.id ?? null; }

  /** `host` is the box whose size the picture has. */
  show(hit: Hit, w: Words, host = this.host) {
    if (host !== this.host) { this.host = host; host.append(this.svg, this.box); }
    this.hit = hit;
    this.box.replaceChildren(el('b', {}, w.name), el('span.en', { lang: 'en' }, w.en), el('p', {}, w.text), el('button.close', { type: 'button', 'aria-label': 'Kapat', onclick: () => this.onClose() }, '×'));
    this.box.hidden = false; this.svg.style.display = '';
    this.size = { w: this.box.offsetWidth, h: this.box.offsetHeight }; this.seat = 'right'; this.fresh = true;
  }
  private fresh = false;
  hide() { this.hit = null; this.box.hidden = true; this.svg.style.display = 'none'; }

  /** Follows the part. `top` is the height taken by the page header. */
  follow(camera: Camera, top = 0) {
    if (!this.hit) return;
    const W = this.host.clientWidth, H = this.host.clientHeight, { w, h } = this.size;
    this.hit.object.updateWorldMatrix(true, false);
    const p = this.hit.object.localToWorld(this.hit.at.clone()).project(camera) as Vector3;
    const ax = ((p.x + 1) / 2) * W, ay = ((1 - p.y) / 2) * H;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(Math.max(a, b), v));
    const at = (s: Seat): [number, number] => [
      clamp(s === 'right' ? ax + AWAY : s === 'left' ? ax - AWAY - w : ax - w * 0.35, EDGE, W - w - EDGE),
      clamp(s === 'above' ? ay - AWAY - h : s === 'below' ? ay + AWAY : ay - h * 0.7, top + EDGE, H - h - EDGE)];
    // How far the bubble keeps off the spot in this seat; it changes seats only when it would cover it.
    const free = (s: Seat) => { const [x, y] = at(s); return Math.max(x - ax, ax - x - w, y - ay, ay - y - h); };
    if (this.fresh || free(this.seat) < AWAY * 0.4) this.seat = (['right', 'left', 'above', 'below'] as Seat[]).reduce((a, b) => (free(b) > free(a) + 1 ? b : a));
    this.fresh = false;
    const [x, y] = at(this.seat);
    this.box.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    // The tail starts wide inside the box and ends on the part.
    const bx = clamp(ax, x + 22, x + w - 22), by = clamp(ay, y + 22, y + h - 22), d = Math.hypot(ax - bx, ay - by) || 1, nx = (-(ay - by) / d) * 11, ny = ((ax - bx) / d) * 11;
    this.tail.setAttribute('d', `M${bx + nx} ${by + ny}L${ax} ${ay}L${bx - nx} ${by - ny}Z`);
  }
}
