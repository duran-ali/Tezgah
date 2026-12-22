import { initializeApp } from 'firebase/app';
import {
  browserLocalPersistence, connectAuthEmulator, createUserWithEmailAndPassword, deleteUser, EmailAuthProvider, indexedDBLocalPersistence, initializeAuth, onAuthStateChanged,
  reauthenticateWithCredential, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, type User,
} from 'firebase/auth';
import {
  collection, connectFirestoreEmulator, deleteDoc, doc, documentId, FieldPath, getCount, getDoc, getDocs, getFirestore, increment, limit, orderBy, query, runTransaction,
  serverTimestamp, setDoc, startAfter, Timestamp, where, writeBatch, type DocumentData, type QueryConstraint,
} from 'firebase/firestore/lite';
import type { CalibreId } from '../sim/calibre';
import { CALIBRE_IDS } from '../sim/calibres';
import { explain, foldName, MEMBERS, PAGE, Problem, type Backend, type Me } from './backend';
import { API_KEY, LOCAL, PROJECT } from './config';
import { merge, total, type Builds } from './points';
import { addDays, dayOf, type Day } from './stats';

/** The admin page looks back this far. Every day read costs one of the free daily reads. */
const DAYS = 760;
const TAKEN = 'Bu kullanıcı adı alınmış. Başka bir ad deneyin.';

/** Accounts and data at Firebase. What may be written is checked again by firebase/firestore.rules. */
export function live(): Backend {
  const app = initializeApp({ apiKey: API_KEY, projectId: PROJECT });
  const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] }), db = getFirestore(app);
  auth.languageCode = 'tr'; // the mails
  if (LOCAL) { connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true }); connectFirestoreEmulator(db, '127.0.0.1', 8080); }

  const ask = async <T>(f: () => Promise<T>): Promise<T> => { try { return await f(); } catch (e) { throw explain(e); } };
  const denied = (e: unknown) => (e as { code?: string } | null)?.code === 'permission-denied';
  const user = () => { if (!auth.currentUser) throw explain('not_signed_in'); return auth.currentUser; };
  const at = (v: unknown) => (v instanceof Timestamp ? v.toDate() : new Date(0));
  const shape = (id: string, d: DocumentData, admin: boolean): Me => ({ id, username: d.name as string, admin, builds: d.builds as Builds });
  const profile = async (u: User): Promise<Me | null> => {
    const [me, admin] = await Promise.all([getDoc(doc(db, 'users', u.uid)), getDoc(doc(db, 'admins', u.uid))]);
    return me.exists() ? shape(u.uid, me.data(), admin.exists()) : null;
  };
  /** Takes the name and opens the profile together, or neither. */
  const settle = (id: string, name: string) => {
    const b = writeBatch(db);
    b.set(doc(db, 'names', foldName(name)), { id });
    b.set(doc(db, 'users', id), { name, builds: {}, points: 0, count: 0, at: serverTimestamp(), joined: serverTimestamp() });
    return b.commit();
  };
  const count = (add: Partial<Omit<Day, 'day'>>) => setDoc(doc(db, 'days', dayOf(new Date())), Object.fromEntries((['visits', 'users', 'week', 'month', 'fresh', 'members'] as const).map((k) => [k, increment(add[k] ?? 0)])), { merge: true });

  let say: (me: Me | null) => void = () => {}, turn = 0, busy = false, admin = false;
  const tell = (me: Me | null) => { turn++; admin = !!me?.admin; say(me); };
  /** Reads who is signed in. Without an answer the page goes on as for a guest and asks again later. */
  const refresh = async (u: User | null, tries = 0) => {
    const mine = ++turn;
    try { const me = u ? await profile(u) : null; if (mine === turn) tell(me); } catch {
      if (mine !== turn) return;
      if (!tries) { tell(null); return void again(u, turn, 1); }
      void again(u, turn, tries + 1);
    }
  };
  const again = async (u: User | null, mine: number, tries: number) => {
    if (tries > 5) return;
    await new Promise<void>((go) => { const t = setTimeout(done, 5000 * 3 ** (tries - 1)); function done() { clearTimeout(t); removeEventListener('online', done); go(); } addEventListener('online', done); });
    if (mine === turn && auth.currentUser === u && !busy) void refresh(u, tries);
  };
  let out = new Set<string>(); // members who may not comment, read with the first page
  return {
    mode: 'live',
    watch(cb) { say = cb; onAuthStateChanged(auth, (u) => { if (!busy) void refresh(u); }); },
    signUp: (username, email, password) => ask(async () => {
      if ((await getDoc(doc(db, 'names', foldName(username)))).exists()) throw new Problem(TAKEN);
      busy = true; // the account is there a moment before its profile
      try {
        const { user: u } = await createUserWithEmailAndPassword(auth, email, password);
        try { await settle(u.uid, username); } catch (e) { await deleteUser(u).catch(() => {}); throw denied(e) ? new Problem(TAKEN) : e; }
        tell({ id: u.uid, username, admin: false, builds: {} });
      } finally { busy = false; }
      void count({ members: 1 }).catch(() => {});
    }),
    signIn: (email, password) => ask(async () => {
      busy = true;
      try {
        const { user: u } = await signInWithEmailAndPassword(auth, email, password);
        try {
          // The page was closed in the middle of signing up: give the account a name so that it works.
          let me = await profile(u); if (!me) { await settle(u.uid, `usta_${u.uid.replace(/[^A-Za-z0-9]/g, '').slice(0, 8)}`); me = await profile(u); }
          tell(me);
        } catch (e) { await signOut(auth).catch(() => {}); throw e; } // half signed in would only confuse
      } finally { busy = false; }
    }),
    signOut: () => signOut(auth),
    sendReset: (email) => ask(() => sendPasswordResetEmail(auth, email)),
    deleteAccount: (password) => ask(async () => {
      const u = user(), id = u.uid;
      await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email!, password));
      const me = await getDoc(doc(db, 'users', id)), last = me.data()?.last as { at: Timestamp } | undefined;
      if (last && Date.now() - at(last.at).getTime() < 25000) throw new Problem('Kısa süre önce yorum yazıldı. Yarım dakika sonra yeniden deneyin.'); // the rules ask for this pause
      for (;;) {
        const mine = await getDocs(query(collection(db, 'comments'), where('user', '==', id), limit(50)));
        if (mine.empty) break;
        const b = writeBatch(db); mine.forEach((c) => b.delete(c.ref)); await b.commit();
      }
      if (me.exists()) { const b = writeBatch(db); b.delete(me.ref); b.delete(doc(db, 'names', foldName(me.data().name as string))); await b.commit(); }
      await deleteUser(u);
    }),
    finish: (id, byHand) => ask(async () => {
      const ref = doc(db, 'users', user().uid), was = await runTransaction(db, async (t) => {
        const d = (await t.get(ref)).data(); if (!d) throw explain('not_signed_in');
        const builds = merge(d.builds as Builds, { [id]: byHand });
        if (total(builds) !== d.points) t.update(ref, { builds, points: total(builds), count: Object.keys(builds).length, at: serverTimestamp() });
        return { ...d, builds };
      });
      return shape(ref.id, was, admin);
    }),
    masters: () => ask(async () => {
      const all = await getDocs(query(collection(db, 'users'), where('points', '>', 0), orderBy('points', 'desc'), limit(10)));
      return all.docs.map((d) => d.data()).sort((a, b) => b.points - a.points || at(a.at).getTime() - at(b.at).getTime()).map((d) => ({ username: d.name as string, points: d.points as number, builds: d.count as number }));
    }),
    comments: (after) => ask(async () => {
      const more: QueryConstraint[] = after ? [startAfter(Timestamp.fromDate(after.at))] : [];
      return (await getDocs(query(collection(db, 'comments'), orderBy('at', 'desc'), ...more, limit(PAGE)))).docs.map((c) => { const d = c.data(); return { id: c.id, user: d.user as string, username: d.name as string, calibre: d.calibre as CalibreId | null, body: d.body as string, at: at(d.at) }; });
    }),
    addComment: (text, calibre) => ask(async () => {
      const body = text.trim(), id = user().uid, ref = doc(db, 'users', id), c = doc(collection(db, 'comments'));
      if ([...body].length < 2 || body.length > 500) throw explain('bad_length');
      try {
        await runTransaction(db, async (t) => {
          const d = (await t.get(ref)).data(); if (!d) throw explain('not_signed_in');
          const l = d.last as { n: number; since: Timestamp } | undefined, again = !l || l.n >= 30;
          t.update(ref, { last: { id: c.id, at: serverTimestamp(), n: again ? 1 : l.n + 1, since: again ? serverTimestamp() : l.since } });
          t.set(c, { user: id, name: d.name, calibre, body, at: serverTimestamp() });
        });
      } catch (e) { throw denied(e) ? explain((await getDoc(doc(db, 'blocked', id))).exists() ? 'blocked' : 'too_fast') : e; }
    }),
    removeComment: (id) => ask(() => deleteDoc(doc(db, 'comments', id))),
    visit: (first) => ask(() => count({ visits: 1, users: +first.today, week: +(first.today && first.week), month: +(first.today && first.month), fresh: +first.ever })),

    // ---------- admins ----------
    stats: () => ask(async () => {
      const users = collection(db, 'users'), today = dayOf(new Date()), size = async (...q: QueryConstraint[]) => (await getCount(query(users, ...q))).data().count;
      const [days, members, comments, ...builds] = await Promise.all([
        getDocs(query(collection(db, 'days'), where(documentId(), '>=', addDays(today, -DAYS)), orderBy(documentId()))), size(), getCount(collection(db, 'comments')),
        ...CALIBRE_IDS.map(async (calibre) => { const [hand, helped] = await Promise.all([true, false].map((v) => size(where(new FieldPath('builds', calibre), '==', v)))); return { calibre, n: hand! + helped!, byHand: hand! }; }),
      ]);
      return { today, days: days.docs.map((d) => ({ ...(d.data() as Omit<Day, 'day'>), day: d.id })), members, comments: comments.data().count, builds };
    }),
    members: (after) => ask(async () => {
      const [list] = await Promise.all([getDocs(query(collection(db, 'users'), orderBy('joined', 'desc'), ...(after ? [startAfter(Timestamp.fromDate(after.joined))] : []), limit(MEMBERS))), after ? null : getDocs(collection(db, 'blocked')).then((b) => { out = new Set(b.docs.map((d) => d.id)); })]);
      return list.docs.map((u) => { const d = u.data(); return { id: u.id, username: d.name as string, points: d.points as number, builds: d.count as number, joined: at(d.joined), blocked: out.has(u.id) }; });
    }),
    block: (id, on) => ask(() => { const ref = doc(db, 'blocked', id); return on ? setDoc(ref, { at: serverTimestamp() }) : deleteDoc(ref); }),
  };
}
