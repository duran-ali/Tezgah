import { el } from '../ui/dom';
import type { Account } from './account';
import type { Session } from './session';

const HASH = '#yonetici';

/** The door to the admin page. The page itself is loaded only for admins; the server rules guard the numbers in any case. */
export class Admin {
  private readonly box = el('dialog.admin', { 'aria-label': 'Yönetici sayfası' });
  /** Who has been told already that they cannot get in; '' is a guest. */
  private asked: string | null = null;

  constructor(root: HTMLElement, private readonly s: Session, private readonly account: Account) {
    root.append(this.box);
    this.box.addEventListener('close', () => { this.box.replaceChildren(); if (location.hash === HASH) history.replaceState(null, '', location.pathname + location.search); });
  }
  get open() { return this.box.open; }

  /** Listens once the page is ready. */
  start() {
    addEventListener('hashchange', () => { this.asked = null; void this.check(); });
    this.s.onChange(() => void this.check()); void this.check();
  }
  private async check() {
    const { me } = this.s;
    if (location.hash !== HASH || (this.box.open && !me?.admin)) { this.box.close(); return; }
    if (this.box.open || !this.s.known) return;
    if (!me?.admin) {
      const who = me?.id ?? ''; if (this.asked === who) return;
      this.asked = who; this.account.open(me ? 'closed' : 'in'); return;
    }
    this.box.showModal(); this.box.replaceChildren(el('p.wait', {}, 'Yönetici sayfası açılıyor'));
    try { const { panel } = await import('./panel'); if (this.box.open) this.box.replaceChildren(...panel(this.s, () => this.box.close())); }
    catch { this.box.replaceChildren(el('p.wait', {}, 'Sayfa yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin.')); }
  }
}
