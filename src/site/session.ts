import type { CalibreId } from '../sim/calibre';
import type { Backend, Me } from './backend';
import { merge, total, type Builds } from './points';
import { visitFlags } from './stats';

const DONE = 'saat-atolyesi:bitenler', SEEN = 'saat-atolyesi:son-ziyaret';
const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const set = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* private mode */ } };

/** Who is here and what they have finished. Without an account, finished movements wait in this browser and move to the account on sign-in. */
export class Session {
  me: Me | null = null;
  /** False until the server has said for the first time who is here. */
  known = false;
  private readonly listeners = new Set<() => void>();
  private syncing = false;

  constructor(readonly backend: Backend) {
    backend.watch((me) => { this.me = me; this.known = true; this.tell(); void this.sync(); });
  }
  onChange(f: () => void) { this.listeners.add(f); }
  private tell() { for (const f of this.listeners) f(); }

  private get waiting(): Builds { try { return JSON.parse(get(DONE) ?? '{}') as Builds; } catch { return {}; } }
  private set waiting(b: Builds) { set(DONE, Object.keys(b).length ? JSON.stringify(b) : null); }
  get builds(): Builds { return merge(this.me?.builds ?? {}, this.waiting); }
  get points() { return total(this.builds); }

  /** Notes a finished movement. Returns the points it added. */
  finish(id: CalibreId, byHand: boolean) {
    const before = this.points;
    this.waiting = merge(this.waiting, { [id]: byHand });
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
        const next = (Object.entries(this.waiting) as [CalibreId, boolean][])[0], who = this.me?.id;
        if (!next || !who) break;
        const [id, hand] = next, me = await this.backend.finish(id, hand);
        if (this.me?.id !== who) break; // signed out meanwhile
        this.me = me;
        const rest = this.waiting; if (rest[id] === hand) { delete rest[id]; this.waiting = rest; }
        this.tell();
      }
    } catch { /* offline */ } finally { this.syncing = false; }
  }

  /** Counts this visit. Nothing of it is shown on the page. */
  async visit() {
    const last = get(SEEN), now = new Date(), first = visitFlags(last ? new Date(last) : null, now);
    try { if (first) await this.backend.visit(first); set(SEEN, now.toISOString()); } catch { /* the next page view tries again */ }
  }
}
