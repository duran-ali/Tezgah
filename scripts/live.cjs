/** The real Firebase client against the local test server: accounts, points, comments, visits and the admin page. Run with `npm run test:live`. */
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
const PROJECT = 'demo-saat', FS = `http://127.0.0.1:8080/v1/projects/${PROJECT}/databases/(default)/documents`, AUTH = 'http://127.0.0.1:9099', OWNER = { headers: { authorization: 'Bearer owner' } };
const read = async (p) => (await fetch(`${FS}/${p}`, OWNER)).json(), write = (p, fields) => fetch(`${FS}/${p}`, { ...OWNER, method: 'PATCH', body: JSON.stringify({ fields }) });
(async () => {
  const root = path.resolve(process.argv[2]), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  const srv = http.createServer((q, r) => { const f = root + (q.url.split('?')[0] === '/' ? '/index.html' : decodeURI(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || '' }); fs.createReadStream(f).pipe(r); }).listen(5190);
  await fetch(`http://127.0.0.1:8080/emulator/v1/projects/${PROJECT}/databases/(default)/documents`, { method: 'DELETE' }); await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/accounts`, { ...OWNER, method: 'DELETE' });
  await write('names/dolu', { id: { stringValue: 'x' } });
  await write('users/x', { name: { stringValue: 'Dolu' }, points: { integerValue: 500 }, count: { integerValue: 3 }, builds: { mapValue: { fields: { 7001: { booleanValue: true }, '6497-1': { booleanValue: false } } } }, at: { timestampValue: '2026-01-01T00:00:00Z' }, joined: { timestampValue: '2026-01-01T00:00:00Z' } });
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ reducedMotion: 'reduce' /* the opening watch would only slow this down */, viewport: { width: 420, height: 560 } });
  const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.setDefaultTimeout(15000);
  const who = (t) => p.locator('.who', { hasText: t }).waitFor({ timeout: 40000 }), submit = () => p.locator('dialog button[type=submit]').click(), fill = (n, v) => p.locator(`dialog [name=${n}]`).fill(v);
  await p.addInitScript(() => { if (!sessionStorage.x) { sessionStorage.x = 1; localStorage['saat-atolyesi:bitenler'] = '{"7001":true}'; } });
  await p.goto('http://localhost:5190/'); await p.getByRole('button', { name: /Atölyeye gir/ }).waitFor({ timeout: 40000 });
  await p.locator('#ustalar').scrollIntoViewIfNeeded(); await p.locator('.masters td', { hasText: 'Dolu' }).waitFor(); await p.getByText('Henüz yorum yok').waitFor();

  // Signing up brings the points along. A taken name is refused in any case.
  await p.locator('.who').click(); await p.getByRole('button', { name: 'Yeni hesap oluştur' }).click();
  await fill('username', 'DOLU'); await fill('email', 'x@example.com'); await fill('password', 'uzun-sifre'); await submit(); await p.getByText('Bu kullanıcı adı alınmış').waitFor();
  await fill('username', 'Şöför'); await submit(); await who('Şöför 200 puan');
  const { users: [u] } = await (await fetch(`${AUTH}/identitytoolkit.googleapis.com/v1/projects/${PROJECT}/accounts:query`, { ...OWNER, method: 'POST', body: '{}', headers: { ...OWNER.headers, 'content-type': 'application/json' } })).json().then((r) => ({ users: r.userInfo })), id = u.localId;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Istanbul' }).format(new Date()), num = (d, k) => Number(d.fields[k].integerValue);
  for (let i = 0; i < 40 && num(await read(`days/${day}`), 'members') !== 1; i++) await p.waitForTimeout(100);
  const d = await read(`days/${day}`); assert.deepEqual(['visits', 'users', 'week', 'month', 'fresh', 'members'].map((k) => num(d, k)), [1, 1, 1, 1, 1, 1]);
  assert.equal(num(await read(`users/${id}`), 'points'), 200); assert.equal((await read('names/sofor')).fields.id.stringValue, id);

  // Comments.
  const say = async (t) => { await p.locator('.write textarea').fill(t); await p.getByRole('button', { name: 'Yorumu gönder' }).click(); };
  await p.locator('.write select').selectOption('7001'); await say('Merhaba <b>usta</b>'); await p.locator('.comments li', { hasText: 'Merhaba <b>usta</b>' }).waitFor(); assert.match(await p.locator('.comments .by').textContent(), /^Şöför7001, /);
  await say('hemen bir daha'); await p.getByText('Art arda yorum yazılamıyor').waitFor();

  // Coming back: still signed in, not counted again. Then out and in.
  await p.reload(); await who('Şöför 200 puan'); assert.equal(num(await read(`days/${day}`), 'visits'), 1);
  await p.locator('.who').click(); assert.equal(await p.getByRole('button', { name: 'Yönetici sayfası' }).count(), 0); await p.getByRole('button', { name: 'Çıkış yap' }).click(); await who('Giriş yap');
  await p.locator('.who').click(); await p.getByRole('button', { name: 'Şifreyi yenile' }).click(); await fill('email', 'x@example.com'); await submit(); await p.getByText('E-postanızı kontrol edin').waitFor();
  assert.equal((await (await fetch(`${AUTH}/emulator/v1/projects/${PROJECT}/oobCodes`, OWNER)).json()).oobCodes.at(-1).requestType, 'PASSWORD_RESET');
  await p.getByRole('button', { name: 'Girişe dön' }).click(); await fill('email', 'x@example.com'); await fill('password', 'yanlis-sifre'); await submit(); await p.getByText('E-posta ya da şifre yanlış').waitFor(); await fill('password', 'uzun-sifre'); await submit(); await who('Şöför 200 puan');

  // The admin page: closed to a member, open once the owner has written the id down.
  await p.evaluate(() => { location.hash = 'yonetici'; }); await p.getByText('Yöneticilere özel').waitFor(); assert.equal(await p.locator('dialog code').textContent(), id);
  await write(`admins/${id}`, {}); await p.reload(); await p.locator('.admin .tiles').waitFor({ timeout: 40000 });
  assert.match(await p.locator('.admin .total').textContent(), /^1toplam ziyaret/); assert.match(await p.locator('.admin [data-measure=members]').textContent(), /Yeni üye1/); assert.equal(await p.locator('.admin .demo').count(), 0);
  assert.match(await p.locator('.admin tbody tr', { hasText: '7001' }).last().textContent(), /^700122$/); assert.match(await p.locator('.admin tbody tr', { hasText: '6497-1' }).textContent(), /^6497-110$/);
  await p.getByText('Toplam 2 üye ve 1 yorum var').waitFor(); if (process.argv[3]) await p.screenshot({ path: `${process.argv[3]}/live-admin.png` });
  await p.locator('[data-tab=uyeler]').click(); const row = p.locator('.people tr', { hasText: 'Dolu' }); await row.getByRole('button', { name: 'Engelle' }).click(); await row.getByRole('button', { name: 'Engeli onayla' }).click(); await row.getByRole('button', { name: 'İzin ver' }).waitFor(); assert.ok((await read('blocked/x')).fields.at);
  await row.getByRole('button', { name: 'İzin ver' }).click(); await row.getByRole('button', { name: 'İzni onayla' }).click(); await row.getByRole('button', { name: 'Engelle' }).waitFor(); assert.ok((await read('blocked/x')).error);
  await p.locator('[data-tab=yorumlar]').click(); await p.getByRole('button', { name: 'Yorumu sil' }).click(); await p.getByRole('button', { name: 'Silmeyi onayla' }).click(); await p.locator('.talk li').waitFor({ state: 'detached' }); assert.deepEqual(await read('comments'), {});
  await p.getByRole('button', { name: 'Siteye dön' }).click(); await p.waitForFunction(() => location.hash === '');

  // Deleting the account needs the password and leaves nothing behind.
  const spoke = (ago) => write(`users/${id}?updateMask.fieldPaths=last`, { last: { mapValue: { fields: { id: { stringValue: 'x' }, n: { integerValue: 1 }, at: { timestampValue: new Date(Date.now() - ago * 1000).toISOString() }, since: { timestampValue: new Date(Date.now() - ago * 1000).toISOString() } } } } });
  await spoke(0);
  await p.locator('.who').click(); await p.getByRole('button', { name: 'Hesabı sil' }).click(); await fill('password', 'yanlis-sifre'); await submit(); await p.getByText('E-posta ya da şifre yanlış').waitFor(); await fill('password', 'uzun-sifre'); await submit(); await p.getByText('Kısa süre önce yorum yazıldı').waitFor(); assert.ok((await read(`users/${id}`)).fields);
  await spoke(60); await submit(); await who('Giriş yap');
  assert.ok((await read(`users/${id}`)).error); assert.ok((await read('names/sofor')).error);
  assert.deepEqual(errs, []); console.log('LIVE OK'); await b.close(); srv.close();
})().catch((e) => { console.error('LIVE FAILED', e.message.slice(0, 900)); process.exit(1); });
