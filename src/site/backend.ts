import type { CalibreId } from '../sim/calibre';
import { DEMO, SUPABASE_KEY, SUPABASE_URL } from './config';
import { total, type Builds } from './points';

export interface Me { id: string; username: string; admin: boolean; builds: Builds }
export interface Comment { id: number; user: string; username: string; calibre: CalibreId | null; body: string; at: Date }
export interface Master { username: string; points: number; builds: number }

/** Everything the site asks a server for. Methods throw a `Problem` whose message can be shown as it is. */
export interface Backend {
  readonly mode: 'live' | 'demo' | 'off';
  /** Calls back now and on every change of the signed-in person. `recovery`: they came from a password reset mail. */
  watch(cb: (me: Me | null, recovery: boolean) => void): void;
  signUp(username: string, email: string, password: string): Promise<'in' | 'confirm'>;
  signIn(email: string, password: string): Promise<void>;
  signOut(): Promise<void>;
  sendReset(email: string): Promise<void>;
  setPassword(password: string): Promise<void>;
  deleteAccount(): Promise<void>;
  finish(id: CalibreId, byHand: boolean): Promise<Me>;
  masters(): Promise<Master[]>;
  comments(before?: number): Promise<Comment[]>;
  addComment(body: string, calibre: CalibreId | null): Promise<void>;
  removeComment(id: number): Promise<void>;
  visit(countMe: boolean): Promise<number>;
}
export class Problem extends Error {}
export const PAGE = 12;
export const USERNAME = /^[A-Za-z0-9_ÇĞİÖŞÜçğıöşü]{3,20}$/;

const SAY: [RegExp, string][] = [
  [/invalid login credentials/i, 'E-posta ya da şifre yanlış.'],
  [/email not confirmed/i, 'Önce e-postana gelen bağlantıyla hesabını onayla.'],
  [/already registered|user_already_exists/i, 'Bu e-postayla bir hesap var. Giriş yapmayı dene.'],
  [/database error saving/i, 'Bu kullanıcı adı alınmış. Başka bir ad dene.'],
  [/password should|weak_password/i, 'Şifre çok zayıf. En az 8 karakter kullan.'],
  [/same_password|should be different/i, 'Yeni şifre eskisinden farklı olmalı.'],
  [/rate limit|too many|over_email_send/i, 'Çok fazla deneme oldu. Birkaç dakika sonra yeniden dene.'],
  [/too_fast/, 'Art arda yorum yazılamıyor. 20 saniye bekleyip yeniden gönder.'],
  [/bad_length/, 'Yorum 2 ile 500 karakter arasında olmalı.'],
  [/not_signed_in|jwt|permission denied/i, 'Oturumun kapanmış. Yeniden giriş yap.'],
  [/invalid.*email|email.*invalid/i, 'Bu e-posta adresi geçerli görünmüyor.'],
];
/** Turns a server error into a sentence the visitor can act on. */
export function explain(e: unknown): Problem {
  if (e instanceof Problem) return e;
  const o = e as { message?: string; code?: string } | null, t = `${o?.code ?? ''} ${o?.message ?? e}`;
  return new Problem(SAY.find(([r]) => r.test(t))?.[1] ?? 'Sunucuya ulaşılamadı. Bağlantını kontrol edip yeniden dene.');
}

export async function connect(): Promise<Backend> {
  if (DEMO) return demo();
  return SUPABASE_URL && SUPABASE_KEY ? live() : off();
}

function off(): Backend {
  const no = () => Promise.reject(new Problem('Üyelik henüz açılmadı.'));
  return { mode: 'off', watch: (cb) => cb(null, false), signUp: no, signIn: no, signOut: no, sendReset: no, setPassword: no, deleteAccount: no, finish: no, masters: no, comments: no, addComment: no, removeComment: no, visit: no };
}

async function live(): Promise<Backend> {
  const { createClient } = await import('@supabase/supabase-js');
  const db = createClient(SUPABASE_URL, SUPABASE_KEY);
  /** Unwraps { data, error } and explains failures, network ones included. */
  const ask = async <R extends { data: unknown; error: unknown }>(q: PromiseLike<R>): Promise<R['data']> => {
    try { const { data, error } = await q; if (error) throw error; return data; } catch (e) { throw explain(e); }
  };
  type RawMe = { id: string; username: string; is_admin: boolean; builds: Builds } | null;
  const shape = (r: RawMe): Me | null => r && { id: r.id, username: r.username, admin: r.is_admin, builds: r.builds };
  const home = () => location.origin + location.pathname;
  return {
    mode: 'live',
    watch(cb) {
      let turn = 0;
      db.auth.onAuthStateChange((event, session) => {
        if (event === 'TOKEN_REFRESHED') return;
        const mine = ++turn;
        // The client holds a lock during this callback, so the profile is read after it returns.
        setTimeout(async () => {
          const me = session ? await ask(db.rpc('me')).then((r) => shape(r as RawMe)).catch(() => null) : null;
          if (mine === turn) cb(me, event === 'PASSWORD_RECOVERY');
        });
      });
    },
    async signUp(username, email, password) {
      if (!(await ask(db.rpc('username_free', { name: username })))) throw new Problem('Bu kullanıcı adı alınmış. Başka bir ad dene.');
      const { session } = await ask(db.auth.signUp({ email, password, options: { data: { username }, emailRedirectTo: home() } }));
      return session ? 'in' : 'confirm';
    },
    async signIn(email, password) { await ask(db.auth.signInWithPassword({ email, password })); },
    async signOut() { await db.auth.signOut({ scope: 'local' }); },
    async sendReset(email) { await ask(db.auth.resetPasswordForEmail(email, { redirectTo: home() })); },
    async setPassword(password) { await ask(db.auth.updateUser({ password })); },
    async deleteAccount() { await ask(db.rpc('delete_account')); await db.auth.signOut({ scope: 'local' }); },
    async finish(id, byHand) { return shape((await ask(db.rpc('finish_build', { calibre_id: id, hand: byHand }))) as RawMe)!; },
    async masters() { return (await ask(db.from('masters').select('username, points, builds').order('points', { ascending: false }).order('reached_at').limit(10))) as Master[]; },
    async comments(before) {
      let q = db.from('comment_feed').select('*').order('id', { ascending: false }).limit(PAGE);
      if (before != null) q = q.lt('id', before);
      const rows = (await ask(q)) as { id: number; user_id: string; username: string; calibre: CalibreId | null; body: string; created_at: string }[];
      return rows.map((r) => ({ id: r.id, user: r.user_id, username: r.username, calibre: r.calibre, body: r.body, at: new Date(r.created_at) }));
    },
    async addComment(body, calibre) { await ask(db.rpc('add_comment', { comment_body: body, calibre_id: calibre })); },
    async removeComment(id) { await ask(db.rpc('remove_comment', { comment_id: id })); },
    async visit(countMe) { return Number(await ask(db.rpc('visit', { count_me: countMe }))); },
  };
}

/** Same rules, kept in this browser. No password is stored: any password signs in. */
function demo(): Backend {
  type Db = { me: string | null; users: { id: string; username: string; email: string; builds: Builds }[]; comments: { id: number; user: string; calibre: CalibreId | null; body: string; at: number }[]; visits: number };
  const KEY = 'saat-atolyesi:deneme';
  let memory: string | null = null; // some previews forbid storage
  const load = () => { try { return localStorage.getItem(KEY); } catch { return memory; } };
  const keep = (v: string) => { memory = v; try { localStorage.setItem(KEY, v); } catch { /* memory only */ } };
  const read = (): Db => JSON.parse(load() ?? 'null') ?? { me: null, users: [], comments: [], visits: 0 };
  let tell: (me: Me | null, r: boolean) => void = () => {};
  const mine = (d: Db): Me | null => { const u = d.users.find((x) => x.id === d.me); return u ? { id: u.id, username: u.username, admin: false, builds: u.builds } : null; };
  const change = <T>(f: (d: Db) => T): T => { const d = read(), was = d.me, r = f(d); keep(JSON.stringify(d)); if (d.me !== was) tell(mine(d), false); return r; };
  const who = (d: Db) => { const u = d.users.find((x) => x.id === d.me); if (!u) throw explain('not_signed_in'); return u; };
  return {
    mode: 'demo',
    watch(cb) { tell = cb; cb(mine(read()), false); },
    async signUp(username, email) {
      return change((d) => {
        if (d.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) throw explain('database error saving');
        if (d.users.some((u) => u.email === email)) throw explain('already registered');
        const id = `u${Date.now()}`; d.users.push({ id, username, email, builds: {} }); d.me = id; return 'in' as const;
      });
    },
    async signIn(email) { change((d) => { const u = d.users.find((x) => x.email === email); if (!u) throw explain('invalid login credentials'); d.me = u.id; }); },
    async signOut() { change((d) => { d.me = null; }); },
    async sendReset() {}, async setPassword() {},
    async deleteAccount() { change((d) => { const u = who(d); d.users = d.users.filter((x) => x !== u); d.comments = d.comments.filter((c) => c.user !== u.id); d.me = null; }); },
    async finish(id, byHand) { return change((d) => { const u = who(d); u.builds[id] = !!u.builds[id] || byHand; return mine(d)!; }); },
    async masters() {
      return read().users.map((u) => ({ username: u.username, points: total(u.builds), builds: Object.keys(u.builds).length })).filter((m) => m.builds).sort((a, b) => b.points - a.points).slice(0, 10);
    },
    async comments(before = Infinity) {
      const d = read();
      return d.comments.filter((c) => c.id < before).sort((a, b) => b.id - a.id).slice(0, PAGE).map((c) => ({ ...c, username: d.users.find((u) => u.id === c.user)?.username ?? '', at: new Date(c.at) }));
    },
    async addComment(body, calibre) {
      change((d) => {
        const u = who(d), t = body.trim();
        if (t.length < 2 || t.length > 500) throw explain('bad_length');
        if (d.comments.some((c) => c.user === u.id && Date.now() - c.at < 20000)) throw explain('too_fast');
        d.comments.push({ id: Math.max(0, ...d.comments.map((c) => c.id)) + 1, user: u.id, calibre, body: t, at: Date.now() });
      });
    },
    async removeComment(id) { change((d) => { const u = who(d); d.comments = d.comments.filter((c) => c.id !== id || c.user !== u.id); }); },
    async visit(countMe) { return change((d) => (d.visits += countMe ? 1 : 0)); },
  };
}
