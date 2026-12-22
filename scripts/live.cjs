/** The real Supabase client against canned answers. Build first, then run:
 * VITE_SUPABASE_URL=https://demo.supabase.co VITE_SUPABASE_KEY=sb_publishable_x npx vite build --outDir <dir> && node scripts/live.cjs <dir> */
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert/strict');
(async () => {
  const root = path.resolve(process.argv[2]), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
  const srv = http.createServer((q, r) => { const f = root + (q.url.split('?')[0] === '/' ? '/index.html' : decodeURI(q.url.split('?')[0])); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[path.extname(f)] || '' }); fs.createReadStream(f).pipe(r); }).listen(5190);
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 420, height: 360 } });
  const errs = [], calls = []; p.on('pageerror', (e) => errs.push(e.message));
  const user = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'x@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url'), exp = Math.floor(Date.now() / 1000) + 3600, session = { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: 'u1', exp })}.c2ln`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'r', user };
  let builds = {}, comments = [];
  await p.route('https://demo.supabase.co/**', async (r) => {
    const q = r.request(), u = new URL(q.url()), k = u.pathname.replace(/^\/(rest|auth)\/v1\//, ''), body = q.postDataJSON?.() ?? null; if (q.method() !== 'OPTIONS') calls.push([k, body]);
    const send = (o, status = 200) => r.fulfill({ status, headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }, contentType: 'application/json', body: o === undefined ? '' : JSON.stringify(o) });
    if (q.method() === 'OPTIONS') return send({});
    if (k === 'rpc/username_free') return send(body.name !== 'dolu'); if (k === 'signup') return send(session); if (k === 'token') return body.password === 'dogru-sifre' ? send(session) : send({ code: 400, error_code: 'invalid_credentials', msg: 'Invalid login credentials' }, 400);
    if (k === 'logout') return send(undefined, 204); if (k === 'rpc/visit') return send(1234); if (k === 'masters') return send([{ username: 'usta', points: 500, builds: 3 }]);
    const me = () => ({ id: 'u1', username: 'yeni', is_admin: false, builds });
    if (k === 'rpc/me') return send(me()); if (k === 'rpc/finish_build') { builds[body.calibre_id] = body.hand; return send(me()); }
    if (k === 'comment_feed') return send(comments); if (k === 'rpc/add_comment') { comments = [{ id: 1, user_id: 'u1', username: 'yeni', calibre: body.calibre_id, body: body.comment_body, created_at: '2026-12-22T10:00:00Z' }]; return send(1); }
    return send({ message: 'unexpected ' + k }, 500);
  });
  await p.addInitScript(() => { if (!localStorage['saat-atolyesi:bitenler'] && !sessionStorage.x) { sessionStorage.x = 1; localStorage['saat-atolyesi:bitenler'] = '{"7001":true}'; } });
  await p.goto('http://localhost:5190/'); await p.getByRole('button', { name: /Atölyeye gir/ }).waitFor({ timeout: 40000 }); await p.getByText('1.234').waitFor(); await p.locator('.masters td', { hasText: 'usta' }).waitFor();
  await p.locator('.who').click(); await p.getByRole('button', { name: 'Hesabım yok, kayıt ol' }).click();
  const go = async (n) => { await p.locator('dialog [name=username]').fill(n); await p.locator('dialog [name=email]').fill('x@example.com'); await p.locator('dialog [name=password]').fill('uzun-sifre'); await p.locator('dialog button[type=submit]').click(); };
  await go('dolu'); await p.getByText('Bu kullanıcı adı alınmış').waitFor(); await go('yeni'); await p.locator('.who', { hasText: 'yeni 200 puan' }).waitFor();
  assert.deepEqual(calls.filter((c) => c[0] === 'rpc/finish_build').map((c) => c[1]), [{ calibre_id: '7001', hand: true }]); assert.equal(calls.find((c) => c[0] === 'signup')[1].data.username, 'yeni');
  await p.locator('.write textarea').fill('Merhaba'); await p.locator('.write select').selectOption('7001'); await p.getByRole('button', { name: 'Yorumu gönder' }).click(); await p.locator('.comments li', { hasText: '7001, 22 Aralık 2026' }).waitFor();
  await p.reload(); await p.locator('.who', { hasText: 'yeni 200 puan' }).waitFor({ timeout: 40000 }); await p.getByText('1.234').waitFor(); assert.equal(calls.filter((c) => c[0] === 'rpc/visit').map((c) => c[1].count_me).join(), 'true,false');
  await p.locator('.who').click(); await p.getByRole('button', { name: 'Çıkış yap' }).click(); await p.locator('.who', { hasText: 'Giriş yap' }).waitFor();
  await p.locator('.who').click(); await p.locator('dialog [name=email]').fill('x@example.com'); await p.locator('dialog [name=password]').fill('yanlis-sifre'); await p.locator('dialog button[type=submit]').click(); await p.getByText('E-posta ya da şifre yanlış').waitFor();
  await p.locator('dialog [name=password]').fill('dogru-sifre'); await p.locator('dialog button[type=submit]').click(); await p.locator('.who', { hasText: 'yeni 200 puan' }).waitFor();
  assert.deepEqual(errs, []); console.log('LIVE OK'); await b.close(); srv.close();
})().catch((e) => { console.error('LIVE FAILED', e.message.slice(0, 700)); process.exit(1); });
