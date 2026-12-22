import type { CalibreId } from '../sim/calibre';
import type { Backend, Me } from './backend';
import { merge, total, type Builds } from './points';
import { visitFlags } from './stats';

const DONE = 'saat-atolyesi:bitenler', SEEN = 'saat-atolyesi:son-ziyaret';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } };

/** Who is here and what they have finished. Without an account, finished movements wait in this browser and move to the account on sign-in.
 * What a member finished waits under their own id, so that it never ends up with the next person at this browser. */
export class Session {
  me: Me | null = null;
  /** False until the server has said for the first time who is here. */
  known = false;
  private readonly listeners = new Set<() => void>();
  private syncing = false;

  constructor(readonly backend: Backend) {
    backend.watch((me) => {
      this.me = me; this.known = true;
      if (me) { const guest = this.read(DONE); this.wait(merge(this.waiting(), guest)); set(DONE, null); } // what a guest finished belongs to whoever signs in first
      this.tell(); void this.sync();
    });
  }
  onChange(f: () => void) { this.listeners.add(f); }
  private tell() { for (const f of this.listeners) f(); }

  private read(key: string): Builds { try { return (JSON.parse(get(key) ?? 'null') ?? {}) as Builds; } catch { return {}; } }
  private waiting(id = this.me?.id): Builds { return this.read(id ? `${DONE}:${id}` : DONE); }
  private wait(b: Builds, id = this.me?.id) { set(id ? `${DONE}:${id}` : DONE, Object.keys(b).length ? JSON.stringify(b) : null); }
  get builds(): Builds { return merge(this.me?.builds ?? {}, this.waiting()); }
  get points() { return total(this.builds); }

  /** Notes a finished movement. Returns the points it added. */
  finish(id: CalibreId, byHand: boolean) {
    const before = this.points;
    this.wait(merge(this.waiting(), { [id]: byHand }));
    const gained = this.points - before;
    this.tell(); void this.sync();
    return gained;
  }
  /** Sends waiting movements to the account, one at a time. What fails stays here for the next change or visit. */
  private async sync() {
    if (this.syncing) return; // the running pass picks up whatever was added
    this.syncing = true;
    try {
      for (;;) {
        const who = this.me?.id, next = who && (Object.entries(this.waiting(who)) as [CalibreId, boolean][])[0];
        if (!next) break;
        const [id, hand] = next, me = await this.backend.finish(id, hand), rest = this.waiting(who);
        if (rest[id] === hand) { delete rest[id]; this.wait(rest, who); }
        if (this.me?.id === who) { this.me = me; this.tell(); } // else signed out meanwhile; go on with whoever is here now
      }
    } catch { /* offline */ } finally { this.syncing = false; }
  }

  /** Counts this visit. Nothing of it is shown on the page. */
  async visit() {
    const last = get(SEEN), now = new Date(), first = visitFlags(last ? new Date(last) : null, now);
    try { if (first) await this.backend.visit(first); set(SEEN, now.toISOString()); } catch { /* the next page view tries again */ }
  }
}
