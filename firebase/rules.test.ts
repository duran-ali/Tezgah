import rules from './firestore.rules?raw';
import { assertFails as no, assertSucceeds as yes, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, deleteDoc, doc, getDoc, getDocs, increment, limit, query, serverTimestamp as now, setDoc, Timestamp, updateDoc, writeBatch, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { dayOf } from '../src/site/stats';

let env: RulesTestEnvironment;
beforeAll(async () => { env = await initializeTestEnvironment({ projectId: 'demo-rules', firestore: { rules } }); });
afterAll(() => env.cleanup());
beforeEach(() => env.clearFirestore());
const as = (id: string) => env.authenticatedContext(id).firestore() as unknown as Firestore;
const guest = () => env.unauthenticatedContext().firestore() as unknown as Firestore;
const force = (f: (db: Firestore) => Promise<unknown>) => env.withSecurityRulesDisabled(async (c) => { await f(c.firestore() as unknown as Firestore); });
const ago = (s: number) => Timestamp.fromMillis(Date.now() - s * 1000);
const fresh = (name: string) => ({ name, builds: {}, points: 0, count: 0, at: now(), joined: now() });
const join = (id: string, name: string, key: string, more = {}) => { const db = as(id), b = writeBatch(db); b.set(doc(db, 'names', key), { id }); b.set(doc(db, 'users', id), { ...fresh(name), ...more }); return b.commit(); };

describe('names', () => {
  it('are taken together with the profile, whatever the case or the dots', async () => {
    await yes(join('a', 'Şöför_Ç', 'sofor_c')); await no(join('b', 'SOFOR_c', 'sofor_c')); await yes(join('b', 'İĞÜIı', 'iguii'));
  });
  it('cannot be faked', async () => {
    await no(join('a', 'Ada', 'baska')); await no(join('a', '<b>', '<b>')); await no(join('a', 'ab', 'ab')); await no(join('a', 'Ada', 'ada', { points: 800 })); await no(join('a', 'Ada', 'ada', { admin: true }));
    await no(join('a', 'Ada', 'ada', { joined: ago(9e6) })); await no(setDoc(doc(as('a'), 'users', 'a'), fresh('Ada'))); await no(setDoc(doc(as('a'), 'names', 'ada'), { id: 'a' }));
    await yes(join('a', 'Ada', 'ada')); await no(updateDoc(doc(as('a'), 'users', 'a'), { name: 'Usta' })); await no(updateDoc(doc(as('a'), 'names', 'ada'), { id: 'b' })); await no(join('a', 'Iki', 'iki'));
    const db = as('c'), b = writeBatch(db); b.set(doc(db, 'names', 'ali'), { id: 'x' }); b.set(doc(db, 'users', 'x'), fresh('Ali')); await no(b.commit()); // for somebody else
  });
  it('are free again when the account goes, and only then', async () => {
    await join('a', 'Ada', 'ada'); const db = as('a');
    await no(deleteDoc(doc(db, 'names', 'ada'))); await no(deleteDoc(doc(db, 'users', 'a'))); await no(deleteDoc(doc(as('b'), 'users', 'a')));
    const b = writeBatch(db); b.delete(doc(db, 'users', 'a')); b.delete(doc(db, 'names', 'ada')); await yes(b.commit()); await yes(join('b', 'ada', 'ada'));
  });
});

describe('points', () => {
  const done = (id: string, builds: object, points: number, count = Object.keys(builds).length, more = {}) => updateDoc(doc(as(id), 'users', 'a'), { builds, points, count, at: now(), ...more });
  it('follow the finished movements', async () => {
    await join('a', 'Ada', 'ada');
    await no(done('a', { 7001: true }, 201)); await no(done('a', { 7001: true }, 800)); await no(done('a', { 7001: true }, 200, 4)); await no(done('a', { 9999: true }, 0)); await no(done('a', { 7001: 'x' }, 200)); await no(done('b', { 7001: true }, 200));
    await yes(done('a', { 7001: false }, 150)); await yes(done('a', { 7001: true }, 200)); await yes(done('a', { 7001: true, '6497-1': false }, 300));
    await no(done('a', { 7001: false, '6497-1': false }, 250)); await no(done('a', { 7001: true }, 200)); await no(done('a', { 7001: true, '6497-1': true }, 350, 2, { at: ago(9e6) }));
    await yes(done('a', { '6497-1': true, '6498-1': true, 7001: true, '2824-2': true }, 800)); await no(updateDoc(doc(as('a'), 'users', 'a'), { points: 900 }));
    await yes(done('a', { '6497-1': true, '6498-1': true, 7001: true, '2824-2': true, '2893-2': true, 7750: true }, 1700));
  });
});

describe('comments', () => {
  const say = (id: string, c: object = {}, last: object = {}, key = `c${Math.random()}`) => {
    const db = as(id), b = writeBatch(db); b.update(doc(db, 'users', id), { last: { id: key, at: now(), n: 1, since: now(), ...last } });
    b.set(doc(db, 'comments', key), { user: id, name: 'Ada', calibre: null, body: 'Çok güzel <script>', at: now(), ...c }); return b.commit();
  };
  beforeEach(() => join('a', 'Ada', 'ada'));
  it('need an account, the right name and a decent length', async () => {
    await no(setDoc(doc(guest(), 'comments', 'x'), { user: 'a', name: 'Ada', calibre: null, body: 'selam', at: now() })); await no(setDoc(doc(as('a'), 'comments', 'x'), { user: 'a', name: 'Ada', calibre: null, body: 'selam', at: now() }));
    for (const bad of [{ body: 'a' }, { body: ' a ' }, { body: 'x'.repeat(501) }, { body: 5 }, { name: 'Usta' }, { user: 'b' }, { calibre: '9999' }, { at: ago(60) }, { extra: 1 }]) await no(say('a', bad));
    await yes(say('a', { calibre: '7750', body: 'x'.repeat(500) }));
  });
  it('cannot come in a flood', async () => {
    await yes(say('a')); await no(say('a', {}, { n: 2 })); await no(say('a'));
    const was = (sec: number, n: number, since: number) => force((db) => updateDoc(doc(db, 'users', 'a'), { last: { id: 'x', at: ago(sec), n, since: ago(since) } }));
    const kept = async () => { let t!: Timestamp; await force(async (db) => { t = (await getDoc(doc(db, 'users', 'a'))).data()!.last.since; }); return t; };
    await was(25, 1, 25); await no(say('a', {}, { n: 1, since: now() })); await no(say('a', {}, { n: 5, since: await kept() })); await yes(say('a', {}, { n: 2, since: await kept() }));
    await was(25, 30, 3600); await no(say('a', {}, { n: 31, since: await kept() })); await no(say('a')); await was(25, 30, 90000); await yes(say('a'));
    // Two comments cannot share one note.
    await was(25, 1, 25); const db = as('a'), b = writeBatch(db), c = { user: 'a', name: 'Ada', calibre: null, body: 'selam', at: now() };
    b.update(doc(db, 'users', 'a'), { last: { id: 'p', at: now(), n: 2, since: await kept() } }); b.set(doc(db, 'comments', 'p'), c); b.set(doc(db, 'comments', 'q'), c); await no(b.commit());
    await no(updateDoc(doc(db, 'users', 'a'), { last: { id: 'yok', at: now(), n: 2, since: await kept() } }));
  });
  it('cannot be hurried by leaving and joining again', async () => {
    const leave = () => { const db = as('a'), b = writeBatch(db); b.delete(doc(db, 'users', 'a')); b.delete(doc(db, 'names', 'ada')); return b.commit(); };
    await yes(say('a')); await no(leave()); await force((db) => updateDoc(doc(db, 'users', 'a'), { last: { id: 'x', at: ago(25), n: 1, since: ago(25) } })); await yes(leave());
  });
  it('are removed by their writer or an admin, never changed', async () => {
    await say('a', {}, {}, 'k'); await no(updateDoc(doc(as('a'), 'comments', 'k'), { body: 'baska' })); await no(deleteDoc(doc(as('b'), 'comments', 'k'))); await no(deleteDoc(doc(guest(), 'comments', 'k'))); await yes(deleteDoc(doc(as('a'), 'comments', 'k')));
    await force(async (db) => { await setDoc(doc(db, 'comments', 'z'), { user: 'a' }); await setDoc(doc(db, 'admins', 'boss'), {}); }); await yes(deleteDoc(doc(as('boss'), 'comments', 'z')));
  });
  it('stop for a blocked member', async () => {
    await force((db) => setDoc(doc(db, 'admins', 'boss'), {})); await no(setDoc(doc(as('a'), 'blocked', 'boss'), { at: now() }));
    await yes(setDoc(doc(as('boss'), 'blocked', 'a'), { at: now() })); await no(say('a')); await no(deleteDoc(doc(as('a'), 'blocked', 'a'))); await yes(getDoc(doc(as('a'), 'blocked', 'a'))); await no(getDocs(collection(as('a'), 'blocked')));
    await yes(deleteDoc(doc(as('boss'), 'blocked', 'a'))); await yes(say('a'));
  });
});

describe('visits', () => {
  const today = dayOf(new Date());
  const count = (db: Firestore, add: object, day = today) => setDoc(doc(db, 'days', day), Object.fromEntries(Object.entries({ visits: 0, users: 0, week: 0, month: 0, fresh: 0, members: 0, ...add }).map(([k, v]) => [k, increment(v as number)])), { merge: true });
  it('are counted one at a time, only for today', async () => {
    await yes(count(guest(), { visits: 1, users: 1, week: 1, month: 1, fresh: 1 })); await yes(count(guest(), { visits: 1 })); await yes(count(guest(), { visits: 1, users: 1, month: 1 }));
    for (const bad of [{ visits: 2 }, { visits: -1 }, {}, { users: 1 }, { visits: 1, week: 1 }, { visits: 1, users: 2 }, { visits: 1, users: 1, fresh: 1 }, { visits: 1, more: 1 }, { visits: 1.5 }, { members: 1 }]) await no(count(guest(), bad));
    await no(count(guest(), { visits: 1 }, '2020-01-01')); await no(count(guest(), { visits: 1 }, 'x')); await no(setDoc(doc(guest(), 'days', today), { visits: 0 })); await no(deleteDoc(doc(guest(), 'days', today)));
  });
  it('count a new member only right after joining', async () => {
    await join('a', 'Ada', 'ada'); await yes(count(as('a'), { members: 1 })); await no(count(as('a'), { members: 2 })); await no(count(as('b'), { members: 1 }));
    await force((db) => updateDoc(doc(db, 'users', 'a'), { joined: ago(600) })); await no(count(as('a'), { members: 1 }));
  });
  it('are read by admins only', async () => {
    await count(guest(), { visits: 1 }); await force((db) => setDoc(doc(db, 'admins', 'boss'), {}));
    await no(getDoc(doc(guest(), 'days', today))); await no(getDocs(collection(as('a'), 'days'))); await yes(getDocs(collection(as('boss'), 'days')));
    await no(setDoc(doc(as('a'), 'admins', 'a'), {})); await no(setDoc(doc(as('boss'), 'admins', 'a'), {})); await no(getDoc(doc(as('a'), 'admins', 'boss')));
  });
});

it('lists are read in small pages, and unknown places are closed', async () => {
  await yes(getDocs(query(collection(guest(), 'comments'), limit(12)))); await no(getDocs(collection(guest(), 'comments'))); await no(getDocs(query(collection(guest(), 'users'), limit(51)))); await no(getDocs(query(collection(guest(), 'names'), limit(1)))); await no(getDoc(doc(guest(), 'x', 'y')));
});
