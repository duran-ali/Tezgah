/** Builds the whole watch in a real browser. Usage: node scripts/e2e.cjs <a|b|c|site|film> [url] [screenshot dir] [calibre]
 * film: welcome film and scrolling. site: account, comments, points (needs `npm run dev:demo`).
 * a: start to wound spring, b: escapement, c: dial to finished watch. They are independent; run them side by side. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const part = process.argv[2], url = process.argv[3] || 'http://localhost:5173/', out = process.argv[4], cal = process.argv[5] || '6497-1', auto = cal === '2824-2';
const KEY = cal === '6497-1' ? 'saat-atolyesi' : `saat-atolyesi:${cal}`;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
  await p.goto(url);
  // The dev build exposes the app; its calibre data gives the assembly order.
  await p.evaluate((c) => localStorage.setItem('saat-atolyesi:son', c), cal); await p.reload();
  await p.getByRole('button', { name: 'Atölyeye gir' }).waitFor({ timeout: 40000 });
  const order = await p.evaluate(() => window.saat.debug.assembly.cal.parts.map((x) => x.id));
  // Software rendering is slow; these parts look at the page, not at the picture.
  const quiet = () => p.evaluate(() => { window.saat.debug.stage.render = () => {}; });
  if (part === 'site' || part === 'film') await quiet();
  if (part === 'film') {
    // The welcome film plays, leaves the stage to the poster and comes back.
    const film = () => p.evaluate(() => ({ t: window.saat.debug.film.time, on: document.documentElement.classList.contains('filming') })), wait = (ms) => p.waitForTimeout(ms);
    await p.waitForFunction(() => window.saat.debug.film.time > 0.2); assert.equal((await film()).on, true);
    await p.evaluate(() => { window.saat.debug.film.time = 30; }); await p.locator('.detail.on', { hasText: 'Balans' }).waitFor();
    // From the third round on the film goes without words.
    await p.evaluate(() => { window.saat.debug.film.time = 130; }); await p.waitForFunction(() => !document.querySelector('.detail.on')); await wait(300); assert.equal(await p.locator('.detail.on').count(), 0);
    assert.equal(await p.getByRole('button', { name: /Filmi/ }).count(), 0);
    // One turn of the wheel leads to the movements and stops the film; scrolling back lets it go on from there.
    await p.mouse.move(600, 300); await p.mouse.wheel(0, 100); // one notch
    await p.waitForFunction(() => Math.abs(scrollY - innerHeight) < 2 && !document.documentElement.classList.contains('filming'));
    const held = (await film()).t; await wait(500); assert.equal((await film()).t, held); assert.ok(held >= 130);
    assert.deepEqual(await p.evaluate(() => { const { watch: w, film: f } = window.saat.debug; return [w.root.visible, w.bracelet.object.visible, f.watch.root.visible]; }), [true, true, false]);
    await p.mouse.wheel(0, -100); await p.waitForFunction((t) => scrollY === 0 && document.documentElement.classList.contains('filming') && window.saat.debug.film.time > t, held);
    await p.getByRole('link', { name: 'Saatini seç' }).click(); await p.waitForFunction(() => Math.abs(scrollY - innerHeight) < 2);
    // The long page below scrolls freely.
    await wait(300); await p.mouse.wheel(0, 100); await wait(700); assert.equal(await p.evaluate(() => Math.round(scrollY - innerHeight)), 100);
    // A finger on the watch scrolls too.
    { const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), q = await c.newPage(), cdp = await c.newCDPSession(q); await q.goto(url); await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 });
      await q.evaluate(() => { window.saat.debug.stage.render = () => {}; });
      const touch = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y === undefined ? [] : [{ x: 200, y }] });
      for (const [d, y] of [[-120, 780], [120, 0]]) { await touch('touchStart', 400); for (let i = 1; i <= 8; i++) { await touch('touchMove', 400 + (d * i) / 8); await q.waitForTimeout(16); } await touch('touchEnd'); await q.waitForFunction((y) => Math.abs(scrollY - y) < 2, y); }
      await c.close(); }
    await p.evaluate(() => scrollTo({ top: 0, behavior: 'instant' })); await p.waitForFunction(() => document.documentElement.classList.contains('filming'));
    { const q = await b.newPage({ viewport: { width: 420, height: 700 }, reducedMotion: 'reduce' }); await q.goto(url); await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 });
      const t = () => q.evaluate(() => window.saat.debug.film.time), a = await t(); await q.waitForTimeout(400); assert.equal(await t(), a); assert.equal(await q.evaluate(() => document.documentElement.scrollWidth), 420); await q.close(); }
    assert.deepEqual(errors, []); console.log('E2E film OK'); await b.close(); return;
  }
  if (part === 'site') {
    const fill = (l, v) => p.getByLabel(l, { exact: true }).fill(v), points = () => p.locator('.score b').innerText();
    // The poster changes with the movement.
    await p.locator('.picker').getByRole('button', { name: '7001' }).click(); await p.waitForFunction(() => document.documentElement.dataset.calibre === '7001');
    await p.getByRole('button', { name: 'Mekanizmayı göster' }).click(); await p.getByRole('button', { name: 'Kadranı göster' }).waitFor();
    assert.equal(await p.evaluate(() => window.saat.debug.watch.side), 'back');
    // A guest's points wait and move to the new account.
    await p.evaluate(() => window.saat.debug.session.finish('7001', true)); assert.equal(await points(), '200');
    await p.getByRole('button', { name: 'Puanımı hesaba yaz' }).click();
    await p.locator('dialog [name=username]').fill('a b!'); await p.locator('dialog [name=email]').fill('x@example.com'); await p.locator('dialog [name=password]').fill('deneme-1234');
    await p.locator('dialog button[type=submit]').click(); await p.getByText('Kullanıcı adı 3 ile 20').waitFor(); if (out) await p.screenshot({ path: `${out}/site-signup.png` });
    await p.locator('dialog [name=username]').fill('Şule_7'); await p.locator('dialog button[type=submit]').click(); await p.locator('dialog').waitFor({ state: 'hidden' });
    assert.match(await p.locator('.who').innerText(), /Şule_7 200 puan/); assert.match(await p.locator('.masters tbody').innerText(), /Şule_7\s+1\s+200/);
    // Comments are shown as text, limited in pace, and removed only after a second click.
    const nasty = '<img src=x onerror="window.bad=1"> güzel';
    await p.locator('.write textarea').fill(nasty); await p.getByRole('button', { name: 'Yorumu gönder' }).click();
    await p.locator('.comments li', { hasText: nasty }).waitFor(); assert.equal(await p.evaluate(() => window.bad), undefined); assert.equal(await p.locator('.comments img').count(), 0);
    await p.locator('.write textarea').fill('hemen bir daha'); await p.getByRole('button', { name: 'Yorumu gönder' }).click(); await p.getByText('20 saniye bekleyip').waitFor();
    if (out) { await p.locator('#ustalar').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/site-points.png` }); }
    await p.getByRole('button', { name: 'Sil', exact: true }).click(); await p.getByRole('button', { name: 'Silmeyi onayla' }).click(); await p.getByText('Henüz yorum yok').waitFor();
    // The session survives a reload; the visit is not counted twice; signing out leaves nothing behind.
    const n = await p.locator('.visits b').innerText(); await p.reload(); await p.locator('.who', { hasText: 'Şule_7' }).waitFor({ timeout: 40000 }); await quiet(); assert.equal(await p.locator('.visits b').innerText(), n);
    await p.locator('.who').click(); await p.getByRole('button', { name: 'Çıkış yap' }).click(); await p.locator('.who', { hasText: 'Giriş yap' }).waitFor(); assert.equal(await points(), '0');
    await p.locator('.who').click(); await fill('E-posta', 'yok@example.com'); await fill('Şifre', 'xxxxxxxx'); await p.locator('dialog button[type=submit]').click(); await p.getByText('E-posta ya da şifre yanlış').waitFor();
    await p.locator('dialog [name=email]').fill('x@example.com'); await p.locator('dialog button[type=submit]').click(); await p.locator('.who', { hasText: 'Şule_7 200 puan' }).waitFor();
    await p.locator('.who').click(); await p.getByRole('button', { name: 'Hesabımı sil' }).click(); await p.getByRole('button', { name: 'Hesabımı kalıcı olarak sil' }).click(); await p.getByText('Liste boş').waitFor();
    assert.deepEqual(errors, []); console.log('E2E site OK'); await b.close(); return;
  }
  const seed = { a: 0, b: order.indexOf('ratchet') + 1, c: order.indexOf('balanceBridge') + 1 }[part];
  if (seed) { await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify({ v: 1, parts: order.slice(0, seed) })]); await p.reload(); }
  const enter = p.getByRole('button', { name: seed ? /^Devam et/ : 'Atölyeye gir' });
  await enter.waitFor({ timeout: 40000 });
  // Software rendering is slow: draw only when a picture is wanted.
  await p.evaluate(() => { const s = window.saat.debug.stage; const real = s.render.bind(s); s.render = () => { s.controls.update(0.016); if (s.goalSnap) return; }; window.draw = () => { for (let i = 0; i < 40; i++) { const g = s.goal; if (!g) break; s.camera.position.lerp(g.pos, 0.3); s.controls.target.lerp(g.target, 0.3); } s.controls.update(0.016); real(0.016); }; });
  const shot = async (n) => { if (!out) return; await p.evaluate(() => window.draw()); const d = p.screenshot({ path: `${out}/${n}.png` }); await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => { window.draw(); r(); }))); await d; };
  const st = (f) => p.evaluate(f);
  const idle = () => p.waitForFunction(() => !window.saat.debug.watch.busy);
  if (part === 'a') await shot('ui-menu');
  await enter.click();
  await idle();

  const until = async (id) => {
    for (;;) {
      const next = await st(() => window.saat.debug.assembly.next?.id); if (!next) return;
      const go = p.getByRole('button', { name: 'Sonraki parçaya geç' }); if (await go.isVisible()) { await go.click(); await idle(); }
      await p.getByRole('button', { name: 'Benim için yerleştir' }).click();
      await p.waitForFunction((n) => window.saat.debug.assembly.installed.has(n) && !window.saat.debug.watch.busy, next);
      if (next === id) return idle();
    }
  };
  const holdWind = async (ms) => { const w = await p.getByRole('button', { name: /^Kur/ }).boundingBox(); await p.mouse.move(w.x + 20, w.y + 20); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); };
  const mv = () => st(() => { const m = window.saat.debug.movement; return { wind: m.wind, run: m.running, t: m.trainTime, amp: m.amplitude, mode: m.caps.mode, disp: m.displayTime }; });

  if (part === 'a') {
  // Wrong order is refused with a reason.
  await p.locator('.card', { hasText: /^Zemberek$/ }).click(); await idle();
  await p.getByRole('button', { name: 'Benim için yerleştir' }).click();
  assert.match(await p.locator('.note').innerText(), /Önce şunlar yerinde olmalı: Zemberek kovanı/); await shot('ui-refused');
  await p.getByRole('button', { name: /Sıradakine dön/ }).click(); await idle();

  // Drag and drop the main plate.
  const dragTo = async (name, id, dx = 0) => {
    const c = await p.locator('.card', { hasText: name }).first().boundingBox();
    await p.evaluate(() => window.draw());
    const at = await p.evaluate((id) => { const { watch, stage } = window.saat.debug; watch.root.updateMatrixWorld(true); stage.camera.updateMatrixWorld(); const m = watch.parts.get(id); const v = watch.frame.localToWorld(m.anchor.clone().addScaledVector(m.from, 7)).project(stage.camera); const r = stage.renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, id);
    await p.mouse.move(c.x + 40, c.y + 40); await p.mouse.down(); await p.mouse.move(c.x + 120, c.y + 60, { steps: 3 }); await p.mouse.move(at[0] + dx, at[1], { steps: 6 });
  };
  await dragTo('Ana platin', 'plate', 160); await shot('ui-drag'); await p.mouse.up();
  assert.match(await p.locator('.note').innerText(), /Biraz daha yaklaş/);
  await dragTo('Ana platin', 'plate'); await p.mouse.up();
  await p.waitForFunction(() => window.saat.debug.assembly.installed.has('plate')); await idle();

  // Keyboard: Enter picks a part, Enter again places it. Neither this nor dragging counts as help; the button does.
  const second = p.locator('.card.next'), id2 = order[1], helped = () => p.evaluate((k) => localStorage.getItem(`${k}:yardim`), KEY);
  await second.focus(); await p.keyboard.press('Enter'); await idle(); await p.keyboard.press('Enter');
  await p.waitForFunction((n) => window.saat.debug.assembly.installed.has(n), id2); await idle(); assert.equal(await helped(), null);
  await until('jumper'); await shot('ui-keyless'); assert.equal(await helped(), '1');
  await until('mainspring'); await shot('ui-spring');
  await until('ratchet');
  await p.getByRole('heading', { name: 'Zemberek artık kurulabilir' }).waitFor();
  await holdWind(1500); const m = await mv(); assert.ok(m.wind > 0.4, 'wound ' + m.wind); await shot('ui-wound');
  await p.getByRole('button', { name: 'Çalıştır' }).click(); await p.waitForFunction(() => window.saat.debug.movement.wind === 0);
  await p.getByText('Eşapman olmadan saat olmaz').waitFor();

  }
  if (part === 'b') {
  await until('palletBridge'); await holdWind(600); await p.getByRole('button', { name: 'Çalıştır' }).click(); await p.getByText('Palet taşı kaçış çarkını yakaladı').waitFor();
  await p.getByRole('button', { name: 'Sonraki parçaya geç' }).click(); await idle();
  await p.getByRole('button', { name: 'Benim için yerleştir' }).click(); assert.match(await p.locator('.note').innerText(), /Boşalt/);
  await p.getByRole('button', { name: 'Boşalt' }).click(); await p.waitForFunction(() => window.saat.debug.movement.wind === 0);
  await until('balanceBridge'); await holdWind(3000); await p.getByRole('button', { name: 'Çalıştır' }).click(); await p.waitForTimeout(1500);
  const a = await mv(), t0 = Date.now(); await p.waitForTimeout(3000); const c = await mv(), el = (Date.now() - t0) / 1000;
  assert.ok(Math.abs(c.t - a.t - el) < 0.6, `keeps time: ${c.t - a.t} vs ${el}`); assert.ok(c.amp > 3); await shot('ui-ticking');
  await p.getByRole('button', { name: 'Köprüleri saydamlaştır' }).click(); await shot('ui-glass'); await p.getByRole('button', { name: 'Köprüleri saydamlaştır' }).click();
    await p.getByRole('button', { name: 'Ağır çekim' }).click(); await shot('ui-slow');
  }
  if (part === 'c') {
  // The bracelet goes on with the last part, not before.
  const worn = () => st(() => window.saat.debug.watch.bracelet.object.visible); assert.equal(await worn(), false);
  await until(null); await idle(); assert.equal(await worn(), true); await shot('ui-done');
  await holdWind(2500); await p.getByRole('button', { name: 'Saat ayarı' }).click(); await p.getByRole('button', { name: 'Şimdiki saate getir' }).click();
  await p.waitForFunction(() => { const n = new Date(), w = (n.getHours() % 12) * 3600 + n.getMinutes() * 60, d = window.saat.debug.movement.displayTime; return Math.abs(((((d - w) % 43200) + 43200 + 21600) % 43200) - 21600) < 62; });
  if (auto) {
    await p.getByRole('button', { name: 'Tarih kademesi' }).click(); await p.getByRole('button', { name: 'Bugüne getir' }).click();
    await p.waitForFunction(() => window.saat.debug.movement.date === new Date().getDate(), null, { timeout: 30000 }); await shot('ui-date');
  }
  await p.getByRole('button', { name: 'Tepe içeride' }).click();
  if (auto) {
    const w0 = (await mv()).wind, box = await p.getByRole('button', { name: /^Salla/ }).boundingBox();
    await p.getByRole('button', { name: 'Saati çevir' }).click(); await idle();
    await p.mouse.move(box.x + 20, box.y + 20); await p.mouse.down(); await p.waitForTimeout(2500); await shot('ui-shake'); await p.mouse.up();
    assert.ok((await mv()).wind > w0, 'rotor winds'); await p.getByRole('button', { name: 'Saati çevir' }).click(); await idle();
  } await p.getByRole('button', { name: 'Çalıştır' }).click(); await p.getByText(auto ? '250 puan kazandın' : cal === '7001' ? '150 puan kazandın' : '100 puan kazandın').waitFor(); await shot('ui-final');

  // Progress survives a reload.
  await p.reload(); await p.getByRole('button', { name: `Devam et (${order.length}/${order.length})` }).waitFor({ timeout: 40000 });
  await p.setViewportSize({ width: 390, height: 844 }); await p.getByRole('button', { name: /^Devam/ }).click(); await p.waitForTimeout(1500); assert.equal(await worn(), true); if (out) await p.screenshot({ path: `${out}/ui-phone-full.png` });
  await p.getByRole('button', { name: 'Ana sayfa' }).click(); await p.getByRole('button', { name: 'Baştan başla' }).click(); await p.waitForTimeout(2500); assert.equal(await worn(), false);
  if (out) await p.screenshot({ path: `${out}/ui-phone.png` });
  }
  assert.deepEqual(errors, []);
  console.log(`E2E ${cal} ${part} OK`); await b.close();
})().catch((e) => { console.error(`E2E ${cal} ${part} FAILED`, e.message.slice(0, 900)); process.exit(1); });
