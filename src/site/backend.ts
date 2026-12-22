import type { CalibreId } from '../sim/calibre';
import { API_KEY, DEMO, PROJECT } from './config';
import { total, type Builds } from './points';
import { sample, type Stats, type visitFlags } from './stats';

export interface Me { id: string; username: string; admin: boolean; builds: Builds }
export interface Comment { id: string; user: string; username: string; calibre: CalibreId | null; body: string; at: Date }
export interface Master { username: string; points: number; builds: number }
export interface Member extends Master { id: string; joined: Date; blocked: boolean }

/** Everything the site asks a server for. Methods throw a `Problem` whose message can be shown as it is. */
export interface Backend {
  readonly mode: 'live' | 'demo' | 'off';
  /** Off because the server part could not be loaded, not because there is none. */
  readonly broken?: boolean;
  /** Calls back now and on every change of the signed-in person. */
  watch(cb: (me: Me | null) => void): void;
  signUp(username: string, email: string, password: string): Promise<void>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  sendReset(email: string): Promise<void>;
  deleteAccount(password: string): Promise<void>;
  finish(id: CalibreId, byHand: boolean): Promise<Me>;
  masters(): Promise<Master[]>;
  /** Newest first. `after`: the last one already shown. */
  comments(after?: Comment): Promise<Comment[]>;
  addComment(body: string, calibre: CalibreId | null): Promise<void>;
  removeComment(id: string): Promise<void>;
  /** Counts a visit. The numbers are for admins only. */
  visit(first: NonNullable<ReturnType<typeof visitFlags>>): Promise<void>;
  // For admins:
  stats(): Promise<Stats>;
  members(after?: Member): Promise<Member[]>;
  /** Stops or allows a member's comments. */
  block(id: string, on: boolean): Promise<void>;
}
export class Problem extends Error {}
export const PAGE = 12, MEMBERS = 25;
export const USERNAME = /^[A-Za-z0-9_ÇĞİÖŞÜçğıöşü]{3,20}$/;
/** Names that look the same count as one: no difference between cases or Turkish and plain letters. */
export const foldName = (n: string) => n.replace(/[Çç]/g, 'c').replace(/[Ğğ]/g, 'g').replace(/[Iıİ]/g, 'i').replace(/[Öö]/g, 'o').replace(/[Şş]/g, 's').replace(/[Üü]/g, 'u').toLowerCase();

const SAY: [RegExp, string][] = [
  [/invalid-credential|wrong-password|user-not-found/, 'E-posta ya da şifre yanlış.'],
  [/email-already-in-use/, 'Bu e-posta adresiyle kayıtlı bir hesap var. Giriş yapmayı deneyin.'],
  [/weak-password/, 'Şifre çok zayıf. En az 8 karakter kullanın.'],
  [/invalid-email|missing-email/, 'Bu e-posta adresi geçerli görünmüyor.'],
  [/user-disabled/, 'Bu hesap kapatılmış.'],
  [/too-many-requests/, 'Çok fazla deneme yapıldı. Birkaç dakika sonra yeniden deneyin.'],
  [/resource-exhausted|quota-exceeded/, 'Site günlük kullanım sınırına ulaştı. Yarın yeniden deneyin.'],
  [/too_fast/, 'Art arda yorum yazılamıyor. Biraz bekleyip yeniden gönderin.'],
  [/bad_length/, 'Yorum 2 ile 500 karakter arasında olmalıdır.'],
  [/blocked/, 'Bu hesabın yorum yazması engellenmiştir.'],
  [/not_signed_in|token-expired|unauthenticated/, 'Oturum kapanmış. Yeniden giriş yapın.'],
  [/permission-denied/, 'Bu işlem için yetkiniz bulunmuyor.'],
];
/** Turns a server error into a sentence the visitor can act on. */
export function explain(e: unknown): Problem {
  if (e instanceof Problem) return e;
  const o = e as { message?: string; code?: string } | null, t = `${o?.code ?? ''} ${o?.message ?? e}`;
  return new Problem(SAY.find(([r]) => r.test(t))?.[1] ?? 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edip yeniden deneyin.');
}

export async function connect(): Promise<Backend> {
  if (DEMO) return demo();
  if (!API_KEY || !PROJECT) return off();
  // The workshop needs no server, so it opens even when this part cannot be loaded.
  try { return (await import('./live')).live(); } catch (e) { console.error(e); return off(true); }
}

function off(broken = false): Backend {
  const no = () => Promise.reject(new Problem(broken ? 'Sunucuya ulaşılamadı. Bağlantınızı kontrol edip sayfayı yenileyin.' : 'Üyelik henüz açılmadı.'));
  return { mode: 'off', broken, watch: (cb) => cb(null), signUp: no, signIn: no, signOut: no, sendReset: no, deleteAccount: no, finish: no, masters: no, comments: no, addComment: no, removeComment: no, visit: no, stats: no, members: no, block: no };
}

/** The same behaviour, kept in this browser. No password is stored: any password signs in. Everyone may see the admin page, which shows sample numbers. */
function demo(): Backend {
  type Db = { me: string | null; users: { id: string; username: string; email: string; builds: Builds }[]; comments: { id: string; user: string; calibre: CalibreId | null; body: string; at: number }[]; blocked?: string[] };
  const KEY = 'saat-atolyesi:deneme';
  let memory: string | null = null; // some previews forbid storage
  const load = () => { try { return localStorage.getItem(KEY); } catch { return memory; } };
  const keep = (v: string) => { memory = v; try { localStorage.setItem(KEY, v); } catch { /* memory only */ } };
  const read = (): Db => JSON.parse(load() ?? 'null') ?? { me: null, users: [], comments: [] };
  let tell: (me: Me | null) => void = () => {};
  const mine = (d: Db): Me | null => { const u = d.users.find((x) => x.id === d.me); return u ? { id: u.id, username: u.username, admin: true, builds: u.builds } : null; };
  const change = <T>(f: (d: Db) => T): T => { const d = read(), was = d.me, r = f(d); keep(JSON.stringify(d)); if (d.me !== was) tell(mine(d)); return r; };
  const who = (d: Db) => { const u = d.users.find((x) => x.id === d.me); if (!u) throw explain('not_signed_in'); return u; };
  return {
    mode: 'demo',
    watch(cb) { tell = cb; cb(mine(read())); },
    async signUp(username, email) {
      change((d) => {
        if (d.users.some((u) => foldName(u.username) === foldName(username))) throw new Problem('Bu kullanıcı adı alınmış. Başka bir ad deneyin.');
        if (d.users.some((u) => u.email === email)) throw explain('auth/email-already-in-use');
        const id = `u${Date.now()}`; d.users.push({ id, username, email, builds: {} }); d.me = id;
      });
    },
    async signIn(email) { change((d) => { const u = d.users.find((x) => x.email === email); if (!u) throw explain('auth/invalid-credential'); d.me = u.id; }); },
    async signOut() { change((d) => { d.me = null; }); },
    async sendReset() {},
    async deleteAccount() { change((d) => { const u = who(d); d.users = d.users.filter((x) => x !== u); d.comments = d.comments.filter((c) => c.user !== u.id); d.me = null; }); },
    async finish(id, byHand) { return change((d) => { const u = who(d); u.builds[id] = !!u.builds[id] || byHand; return mine(d)!; }); },
    async masters() {
      return read().users.map((u) => ({ username: u.username, points: total(u.builds), builds: Object.keys(u.builds).length })).filter((m) => m.builds).sort((a, b) => b.points - a.points).slice(0, 10);
    },
    async comments(after) {
      const d = read();
      return d.comments.filter((c) => !after || c.at < after.at.getTime()).sort((a, b) => b.at - a.at).slice(0, PAGE).map((c) => ({ ...c, username: d.users.find((u) => u.id === c.user)?.username ?? '', at: new Date(c.at) }));
    },
    async addComment(body, calibre) {
      change((d) => {
        const u = who(d), t = body.trim();
        if (t.length < 2 || t.length > 500) throw explain('bad_length');
        if (d.blocked?.includes(u.id)) throw explain('blocked');
        if (d.comments.some((c) => c.user === u.id && Date.now() - c.at < 20000)) throw explain('too_fast');
        d.comments.push({ id: `c${Date.now()}`, user: u.id, calibre, body: t, at: Date.now() });
      });
    },
    async removeComment(id) { change((d) => { who(d); d.comments = d.comments.filter((c) => c.id !== id); }); },
    async visit() {},
    async stats() { return sample(new Date()); },
    async members() {
      const d = read();
      return d.users.map((u) => ({ id: u.id, username: u.username, points: total(u.builds), builds: Object.keys(u.builds).length, joined: new Date(Number(u.id.slice(1))), blocked: !!d.blocked?.includes(u.id) })).reverse();
    },
    async block(id, on) { change((d) => { d.blocked = [...(d.blocked ?? []).filter((x) => x !== id), ...(on ? [id] : [])]; }); },
  };
}
