/** Builds the whole watch in a real browser. Usage: node scripts/e2e.cjs <a|b|c|site|welcome|poster|phone|admin|guard> [url] [screenshot dir] [calibre]
 * welcome: the watch taken apart, its bubbles, and scrolling. poster: the chosen movement taken apart. phone: fingers, small screens, turning the phone. site: account, comments, points (needs `npm run dev:demo`). admin: the admin page. guard: things that went wrong once.
 * a: start to wound spring, b: escapement, c: dial to finished watch. They are independent; run them side by side. */
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const part = process.argv[2], url = process.argv[3] || 'http://localhost:5173/', out = process.argv[4], cal = process.argv[5] || '6497-1', auto = ['2824-2', '2893-2', '7750'].includes(cal);
const WINDS = cal === '2893-2' ? 'trainBridge' : 'ratchet', POINTS = { '6497-1': 100, '6498-1': 100, 7001: 150, '2824-2': 250, '2893-2': 300, 7750: 500 }[cal];
const KEY = cal === '6497-1' ? 'saat-atolyesi' : `saat-atolyesi:${cal}`;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message)); p.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
  // The welcome screen picks a watch by chance; here it is the one asked for.
  const ALL = ['6497-1', '6498-1', '7001', '2824-2', '2893-2', '7750'], pin = (q) => q.addInitScript((k) => { const real = Math.random; Math.random = () => (!localStorage.getItem('chance') && new Error().stack.includes('surprise') ? k : real()); }, (ALL.indexOf(cal) + 0.5) / 6);
  if (part === 'welcome') await p.addInitScript(() => { if (!localStorage.getItem('chance')) localStorage.removeItem('saat-atolyesi:karsilama'); }), await pin(p);
  await p.goto(url);
  // The dev build exposes the app; its calibre data gives the assembly order.
  await p.evaluate((c) => localStorage.setItem('saat-atolyesi:son', c), cal); await p.reload();
  await p.getByRole('button', { name: 'Atölyeye gir' }).waitFor({ timeout: 40000 });
  const order = await p.evaluate(() => window.saat.debug.assembly.cal.parts.map((x) => x.id));
  // Software rendering is slow; these parts look at the page, not at the picture.
  const quiet = () => p.evaluate(() => { window.saat.debug.stage.render = () => {}; });
  if (['site', 'welcome', 'poster', 'phone', 'admin'].includes(part)) await quiet();
  // Screen point where a part of the exploded view can be touched: a spot of it that nothing else covers.
  const spot = (q, id, where) => q.evaluate(([id, where]) => {
    const { stage: s, showcase: h, watch: w } = window.saat.debug, W = where === 'shop' ? w : h.watch, c = s.renderer.domElement.getBoundingClientRect(), part = id === 'clasp' ? W.bracelet.clasp : W.parts.get(id).object;
    W.root.updateMatrixWorld(true); s.camera.updateMatrixWorld();
    // Try the corners and middles of every mesh, then ask the watch itself what lies there.
    const V = W.root.position.constructor, P = [];
    part.traverse((o) => { const g = o.geometry?.getAttribute?.('position'); if (g) for (let i = 0; i < g.count; i += Math.max(1, Math.floor(g.count / 160))) P.push(new V().fromBufferAttribute(g, i).applyMatrix4(o.matrixWorld).project(s.camera)); });
    for (const v of P) for (const [dx, dy] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) {
      // The browser reports whole pixels, so the spot is one.
      const x = Math.round(c.left + ((v.x + 1) / 2) * c.width + dx), y = Math.round(c.top + ((1 - v.y) / 2) * c.height - dy), at = { x: ((x - c.left) / c.width) * 2 - 1, y: 1 - ((y - c.top) / c.height) * 2 };
      if (x < 4 || y < 4 || x > innerWidth - 4 || y > innerHeight - 4 || document.elementFromPoint(x, y) !== s.renderer.domElement) continue;
      if (W.hit(at, s.camera)?.id === id) return [x, y];
    }
    return null;
  }, [id, where]);
  if (part === 'welcome') {
    const wait = (ms) => p.waitForTimeout(ms), on = () => p.evaluate(() => window.saat.debug.showcase.watch.root.visible), bubble = p.locator('.bubble'), turn = (q = p) => q.evaluate(() => window.saat.debug.showcase.watch.root.quaternion.toArray()), chosen = () => p.evaluate(() => window.saat.debug.bubble.id);
    const open = (k) => p.waitForFunction((k) => { const w = window.saat.debug.showcase.watch; return !w.moving && Math.abs(w.openness - k) < 1e-6; }, k, { timeout: 30000 });
    // The watch takes itself apart, and the button puts it back together.
    await open(1); assert.equal(await on(), true); assert.equal(await p.evaluate(() => window.saat.debug.showcase.watch.cal.id), cal);
    assert.match(await p.locator('.hint').innerText(), new RegExp(`^Kalibre ${cal}\\.`));
    // It opens with the dial towards the visitor and to the upper right.
    { const d = await p.evaluate(() => { const r = window.saat.debug.showcase.watch.root; return r.position.clone().set(0, -1, 0).applyQuaternion(r.quaternion).toArray(); }); assert.ok(d[0] > 0.3 && d[1] > 0.2 && d[2] > 0.3, `the dial looks along ${d}`); }
    // Left alone it turns slowly. At no moment does a part leave the picture or hide behind the end of the column.
    { const q0 = await turn(); await p.waitForFunction((q) => { const r = window.saat.debug.showcase.watch.root.quaternion; return Math.abs(r.dot(r.clone().fromArray(q))) < 0.995; }, q0, { timeout: 30000 });
      // That must not keep the graphics card busy: about thirty plain pictures a second, whatever the screen can do, and more as soon as somebody turns it.
      await p.waitForFunction(() => window.saat.debug.showcase.drifting, null, { timeout: 30000 });
      const [idle, held, plain] = await p.evaluate(() => {
        const a = window.saat, { stage: s, showcase: h } = a.debug, { requestAnimationFrame: ask } = window, was = a.last, draw = s.render; let n = 0; window.requestAnimationFrame = () => 0; s.render = () => { n++; };
        const second = () => { n = 0; const t = a.last; for (let i = 1; i <= 120; i++) a.frame(t + (i * 1000) / 120); return n; };
        const out = [second(), (h.hold(), second()), !s.ao.enabled]; s.render = draw; window.requestAnimationFrame = ask; a.last = was; return out;
      }); assert.ok(idle >= 28 && idle <= 31, `${idle} pictures a second`); assert.ok(held >= 58 && held <= 62, `${held} pictures a second`); assert.ok(plain);
      const lost = await p.evaluate(() => { const { showcase: h, stage: s } = window.saat.debug, out = []; h.wander = () => {}; for (let i = 0; i < 24; i++) { h.at(i * 0.9, i * 0.262); h.step(0, s, innerWidth > innerHeight); h.watch.root.updateMatrixWorld(true); s.camera.updateMatrixWorld(); for (const [id, m] of h.watch.parts) if (id !== 'stem') { const v = m.object.localToWorld(m.anchor.clone()).project(s.camera); if (Math.abs(v.x) > 1 || Math.abs(v.y) > 1) out.push(`${id} ${i}`); } const V = h.watch.root.position.constructor, tilt = Math.abs(new V(0, 1, 0).applyQuaternion(h.watch.root.quaternion).z); if (tilt > 0.75) out.push(`end on ${i}`); } h.at(0, 0); return out; });
      assert.deepEqual(lost, []); }
    // However it was turned, moved and zoomed, "Topla" brings back the opening view.
    { const view = () => p.evaluate(() => { const { showcase: h, stage: s } = window.saat.debug, r = h.watch.root; return [...r.quaternion.toArray(), ...r.position.toArray(), s.camera.position.length()]; });
      const shut = async () => { await p.locator('.welcome').getByRole('button', { name: 'Topla' }).click(); await open(0); await p.waitForFunction(() => { const h = window.saat.debug.showcase; return h.homing >= 1 && Math.abs(h.zoom - 1) < 1e-3 && h.off.length() < 1e-2; }); return view(); };
      const first = await shut(); await p.locator('.welcome').getByRole('button', { name: 'Genişlet' }).click(); await open(1);
      await p.mouse.move(800, 300); await p.mouse.down(); await p.mouse.move(560, 420, { steps: 8 }); await p.mouse.up(); await p.locator('.welcome').getByRole('button', { name: 'Yaklaş' }).click();
      await p.locator('.zoom .slide').click(); await p.mouse.move(800, 300); await p.mouse.down(); await p.mouse.move(740, 330, { steps: 6 }); await p.mouse.up(); await wait(300);
      const off = await view(); assert.ok(first.some((v, i) => Math.abs(v - off[i]) > 0.1), 'nothing moved');
      const again = await shut(); first.forEach((v, i) => assert.ok(Math.abs(v - again[i]) < 0.02, `not the opening view: ${again} instead of ${first}`));
      assert.equal(await p.locator('.zoom .slide').getAttribute('aria-pressed'), 'false');
      const d = await p.evaluate(() => { const r = window.saat.debug.showcase.watch.root; return r.position.clone().set(0, -1, 0).applyQuaternion(r.quaternion).toArray(); }); assert.ok(d[0] > 0.3 && d[1] > 0.2 && d[2] > 0.3, `the dial looks along ${d}`); }
    await p.locator('.welcome').getByRole('button', { name: 'Genişlet' }).click(); await open(1);
    // Touching a part names it. Another part takes its place; Escape, the button and empty space close it.
    const names = await p.evaluate(() => Object.fromEntries(window.saat.debug.showcase.watch.cal.parts.map((x) => [x.id, [x.name, x.en, x.brief ?? x.why]])));
    names.clasp = ['Toka', 'Folding clasp', 'Bileziğin iki ucunu birleştirir. Yandaki düğmelere basılınca katlanan bıçakları açılır ve saat bilekten çıkar.'];
    for (const id of ['plate', 'clasp', 'barrel', 'dial']) {
      const at = await spot(p, id); assert.ok(at, `${id} cannot be touched`); await p.mouse.click(...at); await bubble.waitFor(); assert.equal(await chosen(), id);
      assert.deepEqual([await bubble.locator('b').innerText(), await bubble.locator('.en').innerText(), await bubble.locator('p').last().innerText()], names[id]);
      const r = await bubble.boundingBox(); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 1280 && r.y + r.height <= 800, 'the bubble leaves the screen');
    }
    await p.keyboard.press('Escape'); await bubble.waitFor({ state: 'hidden' }); assert.equal(await chosen(), null);
    await p.mouse.click(...await spot(p, 'plate')); await bubble.waitFor(); await bubble.getByRole('button', { name: 'Kapat' }).click(); await bubble.waitFor({ state: 'hidden' });
    await p.mouse.click(...await spot(p, 'plate')); await bubble.waitFor(); await p.mouse.click(1270, 400); await bubble.waitFor({ state: 'hidden' });
    // Dragging turns the watch and is not a touch; the bubble stays on its part.
    { const at = await spot(p, 'plate'); await p.mouse.click(...at); await bubble.waitFor(); await wait(200); const q0 = await turn(), was = await bubble.boundingBox();
      await p.mouse.move(...at); await p.mouse.down(); await p.mouse.move(at[0] + 160, at[1] + 40, { steps: 8 }); await p.mouse.up(); await wait(400);
      assert.notDeepEqual(await turn(), q0); assert.equal(await chosen(), 'plate'); assert.notDeepEqual(await bubble.boundingBox(), was); await p.keyboard.press('Escape'); }
    { const dist = () => p.evaluate(() => window.saat.debug.stage.camera.position.length()), d = await dist(); await p.locator('.welcome').getByRole('button', { name: 'Yaklaş' }).click(); await p.waitForFunction((d) => window.saat.debug.stage.camera.position.length() < d * 0.95, d); const n = await dist(); await p.locator('.welcome').getByRole('button', { name: 'Uzaklaş' }).click(); await p.waitForFunction((n) => window.saat.debug.stage.camera.position.length() > n * 1.05, n); }
    // Coming closer to a chosen part brings it to the middle; sliding moves the picture with the pointer and does not turn it.
    { const seen = () => p.evaluate(() => { const d = window.saat.debug, r = d.showcase.watch.root; r.updateMatrixWorld(true); const v = r.localToWorld((window.mark ??= r.worldToLocal(r.position.clone().set(0, 0, 0))).clone()).project(d.stage.camera); return [(v.x + 1) * innerWidth / 2, (1 - v.y) * innerHeight / 2]; });
      const button = (name) => p.getByRole('button', { name, exact: true });
      await p.mouse.click(...await spot(p, 'crystal')); await bubble.waitFor(); for (let i = 0; i < 3; i++) await button('Yaklaş').click(); await wait(1500);
      const at = await p.evaluate(() => { const d = window.saat.debug, v = d.bubble.spot.project(d.stage.camera), [x, y] = d.showcase.aside; return [v.x - 2 * x, v.y - 2 * y]; }); assert.ok(Math.hypot(...at) < 0.05, `the part is not in the middle: ${at}`);
      await p.keyboard.press('Escape'); await p.evaluate(() => { const h = window.saat.debug.showcase; h.offTo.set(0, 0, 0); }); await wait(1200); const slide = p.locator('.zoom .slide'); await slide.click(); assert.equal(await slide.getAttribute('aria-pressed'), 'true');
      const q0 = await turn(), was = await seen(); await p.mouse.move(700, 400); await p.mouse.down(); await p.mouse.move(820, 340, { steps: 6 }); await wait(200); const now = await seen();
      assert.deepEqual(await turn(), q0); assert.ok(Math.abs(now[0] - was[0] - 120) < 12 && Math.abs(now[1] - was[1] + 60) < 12, `slid by ${now[0] - was[0]}, ${now[1] - was[1]}`);
      await p.mouse.up(); await wait(200); const after = await seen(); assert.ok(Math.hypot(after[0] - now[0], after[1] - now[1]) < 2, 'letting go moves the picture');
      // However far it is pushed, some of the watch stays in sight.
      for (let i = 0; i < 6; i++) { await p.mouse.move(300, 200); await p.mouse.down(); await p.mouse.move(1200, 700, { steps: 4 }); await p.mouse.up(); }
      await wait(200); assert.ok(await p.evaluate(() => { const d = window.saat.debug; for (let x = -0.9; x < 1; x += 0.1) for (let y = -0.9; y < 1; y += 0.1) if (d.showcase.watch.hit({ x, y }, d.stage.camera)) return true; return false; }), 'the watch is lost');
      await slide.click(); for (let i = 0; i < 6; i++) await button('Uzaklaş').click(); await wait(1200); await button('Yaklaş').click(); await wait(600); }
    // One notch of the wheel leads to the movements; scrolling back returns to the watch.
    await p.mouse.move(600, 300); await p.mouse.wheel(0, 100);
    await p.waitForFunction(() => Math.abs(scrollY - innerHeight) < 2 && !window.saat.debug.showcase.watch.root.visible);
    assert.deepEqual(await p.evaluate(() => { const { watch: w, showcase: h } = window.saat.debug; return [w.root.visible, w.bracelet.object.visible, h.watch.root.visible]; }), [true, true, false]);
    await wait(250); // Chromium drops a wheel notch in the very last moment of a smooth scroll
    await p.mouse.wheel(0, -100); await p.waitForFunction(() => scrollY === 0 && window.saat.debug.showcase.watch.root.visible);
    await p.getByRole('link', { name: 'Saat seç' }).click(); await p.waitForFunction(() => Math.abs(scrollY - innerHeight) < 2);
    // The long page below scrolls freely.
    await wait(300); await p.mouse.wheel(0, 100); await wait(700); assert.equal(await p.evaluate(() => Math.round(scrollY - innerHeight)), 100);
    // A finger: up and down scrolls the page, sideways turns the watch, a tap asks.
    { const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), q = await c.newPage(), cdp = await c.newCDPSession(q); await q.goto(url); await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 });
      await q.evaluate(() => { window.saat.debug.stage.render = () => {}; });
      const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
      const swipe = async (x, y, dx, dy) => { await touch('touchStart', x, y); for (let i = 1; i <= 8; i++) { await touch('touchMove', x + (dx * i) / 8, y + (dy * i) / 8); await q.waitForTimeout(16); } await touch('touchEnd'); };
      await q.waitForFunction(() => { const w = window.saat.debug.showcase.watch; return w.expanded && !w.moving; }, null, { timeout: 30000 });
      const at = await spot(q, 'plate'); assert.ok(at); await q.touchscreen.tap(...at); await q.locator('.bubble').waitFor(); { const r = await q.locator('.bubble').boundingBox(); assert.ok(r.x >= 0 && r.x + r.width <= 390 && r.y >= 0); }
      await q.keyboard.press('Escape'); const t = await turn(q); await swipe(140, 260, 130, 6); await q.waitForTimeout(300); assert.notDeepEqual(await turn(q), t); assert.equal(await q.evaluate(() => scrollY), 0);
      for (const [d, y] of [[-120, 780], [120, 0]]) { await swipe(200, 400, 0, d); await q.waitForFunction((y) => Math.abs(scrollY - y) < 2, y); }
      await c.close(); }
    // Without motion it is simply apart.
    { const q = await b.newPage({ viewport: { width: 420, height: 700 }, reducedMotion: 'reduce' }); await q.goto(url); await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 }); await q.waitForTimeout(300);
      assert.deepEqual(await q.evaluate(() => { const w = window.saat.debug.showcase.watch; return [w.openness, w.moving, document.documentElement.scrollWidth]; }), [1, false, 420]);
      const at = await spot(q, 'plate'); await q.mouse.click(...at); await q.locator('.bubble').waitFor(); await q.close(); }
    // In the workshop the same button takes the fitted parts apart, both ways up.
    await p.evaluate((k) => localStorage.setItem(k, JSON.stringify({ v: 1, parts: window.saat.debug.assembly.cal.parts.map((x) => x.id) })), KEY); await p.reload(); await p.getByRole('button', { name: /^Devam et/ }).waitFor({ timeout: 40000 }); await quiet();
    await p.evaluate(() => { const s = window.saat.debug.stage; s.render = () => { s.settle(); s.controls.update(0.016); s.camera.updateMatrixWorld(); }; });
    await p.getByRole('button', { name: /^Devam et/ }).click(); const shop = (f) => p.waitForFunction(f, null, { timeout: 30000 }), tools = p.locator('.tools');
    await shop(() => !window.saat.debug.watch.busy); await tools.getByRole('button', { name: 'Genişlet' }).click(); await shop(() => { const w = window.saat.debug.watch; return w.expanded && !w.moving && w.openness > 0.999; });
    for (const side of ['dial', 'back']) {
      const at = await spot(p, 'plate', 'shop'); assert.ok(at, `plate out of reach, ${side}`); await p.mouse.click(...at); await bubble.waitFor(); assert.equal(await chosen(), 'plate'); await p.keyboard.press('Escape');
      if (side === 'dial') { await tools.getByRole('button', { name: 'Saati çevir' }).click(); await shop(() => { const w = window.saat.debug.watch; return w.side === 'back' && !w.turning && !w.moving && w.openness > 0.999; }); }
    }
    await tools.getByRole('button', { name: 'Topla' }).click(); await shop(() => { const w = window.saat.debug.watch; return w.openness === 0 && !w.moving && !w.turning; });
    assert.equal(await p.evaluate(() => window.saat.debug.watch.side), 'dial'); // the side it was opened from
    // Fitting a part of the other side closes the watch, turns it and leaves it closed.
    assert.deepEqual(await p.evaluate(() => { const { watch: w, movement: m } = window.saat.debug, out = []; for (const side of ['back', 'dial']) { w.expand(true, true); w.expand(false); w.turnTo(side); for (let i = 0; i < 300; i++) w.update(1 / 60, m); out.push(w.side, w.openness, w.expanded, w.turning); } return out; }), ['back', 0, false, false, 'dial', 0, false, false]);
    const other = cal === '7001' ? '6498-1' : '7001'; await p.getByRole('button', { name: 'Ana sayfa' }).click(); await p.locator('.picker').getByRole('button', { name: other }).click(); await p.waitForFunction((c) => document.documentElement.dataset.calibre === c, other);
    // With nothing fitted there is nothing to take apart.
    await p.getByRole('button', { name: 'Atölyeye gir' }).click(); await wait(300); assert.equal(await tools.getByRole('button', { name: 'Genişlet' }).count(), 0);
    // Every visit brings another watch than the one before.
    await p.evaluate(() => localStorage.setItem('chance', '1')); let before = cal;
    for (let i = 0; i < 3; i++) { await p.reload(); await p.waitForFunction(() => window.saat?.debug.showcase); const now = await p.evaluate(() => window.saat.debug.showcase.watch.cal.id); assert.notEqual(now, before); before = now; }
    assert.deepEqual(errors, []); console.log('E2E welcome OK'); await b.close(); return;
  }
  // The chosen movement on the poster, taken apart.
  if (part === 'guard') {
    // Things that went wrong once.
    const all = await p.evaluate(() => window.saat.debug.assembly.cal.parts.map((x) => x.id)), other = cal === '7001' ? '2824-2' : '7001', key = (c) => (c === '6497-1' ? 'saat-atolyesi' : `saat-atolyesi:${c}`), button = (name) => p.getByRole('button', { name, exact: true });
    await p.evaluate(([a, b, c]) => { localStorage.setItem(a, c); localStorage.setItem(b, JSON.stringify({ v: 1, parts: ['plate'] })); }, [key(cal), key(other), JSON.stringify({ v: 1, parts: all.slice(0, 3) })]); await p.reload(); await p.locator('.load').waitFor({ state: 'detached', timeout: 60000 });
    // Starting over while the next watch is being built must not touch its saved parts.
    const kept = await p.evaluate(async ([c, k]) => { const a = window.saat, going = a.pick(c); a.enter(true); a.expandPoster(); await going; return [localStorage.getItem(k), a.debug.assembly.installed.size, document.documentElement.classList.contains('home')]; }, [other, key(other)]);
    assert.deepEqual([JSON.parse(kept[0]).parts, kept[1], kept[2]], [['plate'], 1, true]);
    // The bubble goes with the watch it belongs to.
    await p.evaluate(() => { const a = window.saat; a.expandPoster(); a.debug.watch.expand(true, true); const o = a.debug.watch.parts.get('plate').object; a.ask({ id: 'plate', object: o, at: o.position.clone() }); }); await p.locator('.bubble').waitFor(); await p.evaluate((c) => window.saat.pick(c), cal); await p.locator('.bubble').waitFor({ state: 'hidden' });
    // Nothing moves on the bench: nothing is drawn. A touch wakes it up. Time in the background does not count as slowness.
    await p.evaluate(() => { const s = window.saat.debug.stage, r = s.composer.render; window.drawn = 0; s.composer.render = () => { window.drawn++; }; window.back = () => { s.composer.render = r; }; window.saat.enter(false); }); await p.waitForTimeout(4000);
    await p.evaluate(() => { window.drawn = 0; }); await p.waitForTimeout(800); assert.equal(await p.evaluate(() => window.drawn), 0); await p.keyboard.press('Shift'); await p.waitForTimeout(400); assert.ok(await p.evaluate(() => window.drawn > 0));
    assert.deepEqual(await p.evaluate(() => { const s = window.saat.debug.stage; s.slow = 0; s.render(3600); s.render(3600); return [s.ao.enabled, s.slow]; }), [true, 0]);
    // Every tray picture is there.
    assert.equal(await p.evaluate(() => [...document.querySelectorAll('.card canvas')].filter((c) => !c.getContext('2d').getImageData(0, 0, 184, 184).data.some((v) => v)).length), 0);
    // By keyboard alone, part after part.
    await button('Otomatik yerleştir').focus(); for (const n of [4, 5]) { await p.keyboard.press('Enter'); await p.waitForFunction((n) => window.saat.debug.assembly.installed.size === n && !window.saat.debug.watch.busy, n, { timeout: 30000 }); await p.waitForFunction(() => document.activeElement?.closest('.guide')); }
    // A second finger in the tray does not take over the part in hand.
    assert.deepEqual(await p.evaluate(() => { const [a, b] = document.querySelectorAll('.card'), at = (c, type, id, x, y) => { c.setPointerCapture = () => {}; c.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, button: 0, bubbles: true })); };
      at(a, 'pointerdown', 1, 10, 10); at(a, 'pointermove', 1, 400, 300); at(b, 'pointerdown', 2, 10, 90); at(b, 'pointerup', 2, 10, 90); const held = document.querySelectorAll('.card.held').length; at(a, 'pointerup', 1, 10, 500); return [held, document.querySelectorAll('.card.held').length, document.body.style.cursor]; }), [1, 0, '']);
    // Winding stops with the key, even when the spring was full before.
    await p.evaluate(([k, all]) => localStorage.setItem(k, JSON.stringify({ v: 1, parts: all })), [key(cal), all]); await p.reload(); await p.locator('.load').waitFor({ state: 'detached', timeout: 60000 }); await p.evaluate(() => { const a = window.saat; a.debug.stage.composer.render = () => {}; a.enter(false); a.debug.movement.wind = a.debug.movement.cal.windTurns - 0.05; });
    await button('Kur (basılı tutun)').focus(); await p.keyboard.down('Space'); await p.waitForFunction(() => window.saat.debug.movement.full); await p.waitForTimeout(300); await p.keyboard.up('Space'); assert.equal(await p.evaluate(() => window.saat.debug.movement.winding), false);
    // Without motion a new window size must not leave an empty welcome screen.
    { const q = await b.newPage({ viewport: { width: 420, height: 700 }, reducedMotion: 'reduce' }); await q.goto(url); await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 }); await q.waitForTimeout(500);
      await q.evaluate(() => { const s = window.saat.debug.stage, r = s.composer.render.bind(s.composer), z = s.resize.bind(s); window.last = ''; s.composer.render = (d) => { window.last = 'drawn'; r(d); }; s.resize = () => { window.last = 'wiped'; z(); }; }); await q.setViewportSize({ width: 500, height: 640 }); await q.waitForFunction(() => window.last === 'drawn'); await q.waitForTimeout(500); assert.equal(await q.evaluate(() => window.last), 'drawn'); await q.close(); }
    assert.deepEqual(errors, []); console.log(`E2E ${cal} guard OK`); await b.close(); return;
  }
  if (part === 'poster') {
    for (const [width, height, touch] of [[1280, 800, false], [390, 780, true]]) {
      const c = await b.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch }), q = await c.newPage(); q.setDefaultTimeout(30000); q.on('pageerror', (e) => errors.push(e.message));
      await q.addInitScript((k) => localStorage.setItem('saat-atolyesi:son', k), cal); await q.goto(url); await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 });
      // No picture is drawn, but the camera and the controls go on.
      await q.evaluate(() => { const s = window.saat.debug.stage; s.composer.render = () => {}; });
      const box = q.locator('.poster'), btn = (name) => box.getByRole('button', { name, exact: true }), bubble = q.locator('.bubble'), D = (f, a) => q.evaluate(f, a), shop = (f, a) => q.waitForFunction(f, a);
      const still = () => shop(() => { const { watch: w, stage: s } = window.saat.debug; return !w.moving && !w.turning && !s.gliding && s.aside.distanceTo(s.asideTo) < 1e-3; });
      const cam = () => D(() => { const s = window.saat.debug.stage; return [...s.camera.position.toArray(), ...s.controls.target.toArray(), s.aside.x, s.aside.y]; });
      const top = () => D(() => scrollTo({ top: innerHeight, behavior: 'instant' }));
      await top(); await shop(() => !document.documentElement.classList.contains('welcoming')); await still();
      const first = await cam(); assert.equal(await box.locator('.look').isVisible(), false);
      await btn('Genişlet').click(); await shop(() => window.saat.debug.watch.openness > 0.999); await still(); assert.equal(await btn('Genişlet').count(), 0);
      assert.equal(await D(() => document.documentElement.scrollWidth <= innerWidth), true);
      // All parts stay in the free part of the poster, from every side.
      const lost = await D(() => { const { watch: w, stage: s } = window.saat.debug, out = [], text = document.querySelector('.pitch').getBoundingClientRect(), H = innerHeight, tall = innerHeight > innerWidth, p0 = s.camera.position.clone(), t = s.controls.target;
        w.root.updateMatrixWorld(true);
        for (let i = 0; i < 12; i++) { s.camera.position.copy(p0).sub(t).applyAxisAngle(p0.clone().set(0, 1, 0), (i * Math.PI) / 6).add(t); s.camera.lookAt(t); s.camera.updateMatrixWorld();
          for (const [id, m] of w.parts) if (id !== 'stem') { const v = m.object.localToWorld(m.anchor.clone()).project(s.camera), x = ((v.x + 1) / 2) * innerWidth, y = ((1 - v.y) / 2) * H; if (x < 0 || x > innerWidth || y < 0 || (tall ? y > text.top : y > H - 40 || x < text.right)) out.push(`${id} ${i} ${x | 0},${y | 0}`); } }
        s.camera.position.copy(p0); s.camera.lookAt(t); s.camera.updateMatrixWorld(); return out; });
      assert.deepEqual(lost, []);
      // Left alone it goes round, a full turn in about fifty seconds; a bubble stops it.
      const yaw = () => D(() => { const s = window.saat.debug.stage; return Math.atan2(s.camera.position.x - s.controls.target.x, s.camera.position.z - s.controls.target.z); });
      const y0 = await yaw(); await shop((y) => { const s = window.saat.debug.stage; return Math.abs(Math.atan2(s.camera.position.x, s.camera.position.z) - y) > 0.05; }, y0);
      const at = await spot(q, 'plate', 'shop'); assert.ok(at); touch ? await q.touchscreen.tap(...at) : await q.mouse.click(...at); await bubble.waitFor(); assert.ok(await D(() => window.saat.debug.bubble.id));
      { const r = await bubble.boundingBox(); assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= width && r.y + r.height <= height, 'the bubble leaves the screen'); }
      await q.waitForTimeout(1800); const y1 = await yaw(); /* it comes to rest softly */ await q.waitForTimeout(700); assert.ok(Math.abs((await yaw()) - y1) < 1e-3, 'it turns while somebody reads');
      await bubble.getByRole('button', { name: 'Kapat' }).click(); await bubble.waitFor({ state: 'hidden' });
      // Closer and back to the whole watch.
      const far = () => D(() => window.saat.debug.stage.distance), d = await far(); await btn('Yaklaş').click(); assert.ok((await far()) < d * 0.75); await btn('Uzaklaş').click(); assert.ok(Math.abs((await far()) - d) < 1); await still();
      if (!touch) {
        await q.mouse.move(at[0], at[1]); await q.mouse.down(); await q.mouse.move(at[0] - 150, at[1], { steps: 8 }); await q.mouse.up(); await q.waitForTimeout(300); assert.ok(Math.abs((await yaw()) - y1) > 0.2, 'dragging does not turn it');
        // The wheel still scrolls the page and does not zoom.
        const z = await far(); await q.mouse.wheel(0, 200); await shop(() => scrollY > innerHeight + 100); assert.ok(Math.abs((await far()) - z) < 1); await top(); await q.waitForTimeout(300);
      } else {
        const cdp = await c.newCDPSession(q), send = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts }), swipe = async (dx, dy) => { await send('touchStart', [{ x: 195, y: 250 }]); for (let i = 1; i <= 8; i++) { await send('touchMove', [{ x: 195 + (dx * i) / 8, y: 250 + (dy * i) / 8 }]); await q.waitForTimeout(16); } await send('touchEnd', []); await q.waitForTimeout(300); };
        const y = await yaw(), top0 = await D(() => scrollY); await swipe(120, 4); assert.ok(Math.abs((await yaw()) - y) > 0.2, 'a finger does not turn it'); assert.equal(await D(() => scrollY), top0);
        await swipe(0, -150); assert.ok((await D(() => scrollY)) > top0 + 60, 'the page does not scroll'); await top(); await q.waitForTimeout(300);
        // Two fingers zoom.
        const z = await far(), two = (g) => [{ x: 195 - g, y: 250, id: 0 }, { x: 195 + g, y: 250, id: 1 }]; await send('touchStart', two(40)); for (let g = 45; g <= 90; g += 5) { await send('touchMove', two(g)); await q.waitForTimeout(16); } await send('touchEnd', []); await q.waitForTimeout(500); assert.ok((await far()) < z * 0.8, `two fingers do not zoom: ${z} to ${await far()}`); assert.equal(await D(() => scrollY), top0);
      }
      // Sliding is switched on and off, turning over shows the other side, and "Topla" brings back the first picture.
      await btn('Kaydır').click(); assert.equal(await btn('Kaydır').getAttribute('aria-pressed'), 'true');
      await btn('Çevir').click(); await shop(() => { const w = window.saat.debug.watch; return w.side === 'back' && !w.moving && !w.turning && w.openness > 0.999; });
      await btn('Topla').click(); await shop(() => { const w = window.saat.debug.watch; return w.side === 'dial' && w.openness === 0 && !w.moving && !w.turning; }); await still();
      const last = await cam(); first.forEach((v, i) => assert.ok(Math.abs(v - last[i]) < 0.1, `not the first picture: ${last} instead of ${first}`)); assert.equal(await box.locator('.look').isVisible(), false);
      // Another dial colour: the dial and the hands change, the choice is marked and stays after a reload.
      const tone = (name) => box.getByRole('button', { name: `${name} kadran` }), face = () => D(() => { const c = new Set(); window.saat.debug.watch.parts.get('dial').object.traverse((o) => { for (const m of [o.material].flat()) if (m?.clearcoat > 0 || m?.anisotropyMap) c.add(m.color.getHexString()); }); return [...c].sort().join(); });
      const seen = new Set(); for (const name of ['Mavi', 'Yeşil', 'Siyah', 'Bordo', 'Somon', 'Gümüş', 'Beyaz', 'Bordo']) { await tone(name).click(); assert.equal(await tone(name).getAttribute('aria-pressed'), 'true'); assert.equal(await box.locator('.tones [aria-pressed="true"]').count(), 1); seen.add(await face()); }
      assert.ok(seen.size >= 6, `colours: ${[...seen]}`);
      assert.deepEqual(await D(() => { const w = window.saat.debug.watch; return [w.parts.size === w.cal.parts.length, ['dial', 'hourHand', 'minuteHand', 'secondHand'].every((id) => w.parts.get(id).object.visible && w.parts.get(id).object.parent === w.frame), w.frame.children.filter((o) => o.name === 'dial').length]; }), [true, true, 1]);
      { const wine = await face(); await q.reload(); await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 }); await q.evaluate(() => { const s = window.saat.debug.stage; s.composer.render = () => {}; }); await top(); await shop(() => !document.documentElement.classList.contains('welcoming')); await still(); assert.equal(await tone('Bordo').getAttribute('aria-pressed'), 'true'); assert.equal(await face(), wine); }
      // Another movement opens closed, and the workshop starts as usual.
      const other = cal === '7001' ? '6498-1' : '7001'; await btn('Genişlet').click(); await box.locator('.picker').getByRole('button', { name: other }).click(); await shop((k) => document.documentElement.dataset.calibre === k && !document.querySelector('.poster.busy'), other);
      assert.deepEqual(await D(() => [window.saat.debug.watch.openness, document.documentElement.classList.contains('apart')]), [0, false]);
      await btn('Genişlet').click(); await shop(() => window.saat.debug.watch.openness > 0.999); await btn('Atölyeye gir').click(); await still();
      assert.deepEqual(await D(() => { const s = window.saat.debug.stage; return [window.saat.debug.watch.openness, document.documentElement.classList.contains('apart'), s.controls.enabled, s.controls.autoRotate, s.controls.maxDistance, s.aside.length() < 1e-3]; }), [0, false, true, false, 260, true]);
      await c.close();
    }
    assert.deepEqual(errors, []); console.log('E2E poster OK'); await b.close(); return;
  }
  if (part === 'phone') {
    const c = await b.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }), q = await c.newPage(), cdp = await c.newCDPSession(q); q.setDefaultTimeout(15000);
    q.on('pageerror', (e) => errors.push(e.message)); q.on('console', (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x === undefined ? [] : [{ x, y }] });
    const swipe = async (x0, y0, x1, y1, n = 12) => { await touch('touchStart', x0, y0); for (let i = 1; i <= n; i++) { await touch('touchMove', x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n); await q.waitForTimeout(16); } await touch('touchEnd'); };
    const app = (f, a) => q.evaluate(f, a), centre = async (l) => { const r = await l.boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; };
    const start = async () => { await q.locator('.load').waitFor({ state: 'detached', timeout: 60000 }); await app(() => { const s = window.saat.debug.stage; s.render = () => { s.settle(); s.controls.update(0.016); s.camera.updateMatrixWorld(); window.saat.debug.watch.root.updateMatrixWorld(true); }; }); };
    // Nothing sticks out, nothing covers anything else, and every button is big enough for a finger.
    const tidy = async (scope) => assert.deepEqual(await app((scope) => { const out = [], W = innerWidth, H = innerHeight, E = [...document.querySelectorAll(scope)].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && r.bottom > 0 && r.top < H && getComputedStyle(e).visibility !== 'hidden'; }), n = (e) => (e.innerText || e.className).slice(0, 24);
      if (document.documentElement.scrollWidth > W) out.push('sideways scroll');
      E.forEach((e, i) => { const a = e.getBoundingClientRect(); if (a.left < -1 || a.right > W + 1 || a.top < -1 || a.bottom > H + 1) out.push('outside: ' + n(e)); if (e.tagName === 'BUTTON' && Math.min(a.width, a.height) < 40) out.push('small: ' + n(e)); for (const f of E.slice(i + 1)) { const z = f.getBoundingClientRect(); if (!e.contains(f) && !f.contains(e) && Math.min(a.right, z.right) - Math.max(a.left, z.left) > 3 && Math.min(a.bottom, z.bottom) - Math.max(a.top, z.top) > 3) out.push(`${n(e)} covers ${n(f)}`); } });
      return out; }, scope), [], scope);
    const POSTER = '.numeral, .poster h2, .poster p, .poster dl, .poster button', SHOP = '.bar button, .tools button, .guide h1';
    await q.goto(url); await start(); await tidy('.welcome h1, .welcome a, .welcome button');
    await swipe(200, 450, 200, 330); await q.waitForFunction(() => Math.abs(scrollY - innerHeight) < 2); await tidy(POSTER);
    for (const [width, height] of [[360, 640], [667, 375], [844, 390], [768, 1024], [390, 780]]) { await q.setViewportSize({ width, height }); await app(() => scrollTo({ top: innerHeight, behavior: 'instant' })); await q.waitForTimeout(400); await tidy(POSTER); }
    // A part is dragged out of the tray with a finger, on an upright phone and on one lying on its side.
    await q.getByRole('button', { name: 'Atölyeye gir' }).tap(); await q.locator('.card.next').waitFor(); await q.waitForTimeout(500);
    for (const [width, height, n] of [[390, 780, 1], [844, 390, 2]]) {
      await q.setViewportSize({ width, height }); await q.waitForTimeout(600); await tidy(SHOP); await q.locator('.card.next').scrollIntoViewIfNeeded();
      await q.waitForFunction(() => !window.saat.debug.watch.busy); const [x, y] = await centre(q.locator('.card.next'));
      // Where the part's seat is on the screen
      const [X, Y] = await app(() => { const { watch: w, stage: s, assembly: a } = window.saat.debug, v = w.parts.get(a.next.id).anchor.clone(), r = s.renderer.domElement.getBoundingClientRect(); w.frame.localToWorld(v); v.project(s.camera); return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]; });
      await swipe(x, y, X, Y, 20); await q.waitForFunction((n) => window.saat.debug.assembly.installed.size === n, n);
    }
    // The finished watch on a phone: wind it by holding, then run it.
    await app(() => localStorage.setItem('saat-atolyesi', JSON.stringify({ v: 1, parts: window.saat.debug.assembly.cal.parts.map((x) => x.id) }))); await q.setViewportSize({ width: 390, height: 780 }); await q.reload(); await start();
    await swipe(200, 450, 200, 330); await q.waitForFunction(() => Math.abs(scrollY - innerHeight) < 2); await q.getByRole('button', { name: /^Devam et/ }).tap(); await q.waitForTimeout(500);
    for (const [width, height] of [[360, 640], [667, 375], [844, 390], [390, 780]]) { await q.setViewportSize({ width, height }); await q.waitForTimeout(400); await tidy(SHOP); const seen = await app(() => document.querySelector('.stage').clientHeight - document.querySelector('.tools').offsetHeight); assert.ok(seen > 110, `only ${seen}px left for the watch at ${width}x${height}`); }
    const [x, y] = await centre(q.getByRole('button', { name: /^Kur/ })); await touch('touchStart', x, y); await q.waitForTimeout(1500); await touch('touchEnd'); assert.ok(await app(() => window.saat.debug.movement.wind > 0));
    await q.getByRole('button', { name: 'Çalıştır' }).tap(); await q.waitForFunction(() => window.saat.debug.movement.running);
    // The account window fits, also on the smallest screen, and its fields do not make an iPhone zoom in.
    await q.getByRole('button', { name: 'Ana sayfa' }).tap(); await app(() => scrollTo({ top: 0, behavior: 'instant' })); await q.locator('.who').tap(); await q.locator('dialog[open]').waitFor(); await q.setViewportSize({ width: 360, height: 640 }); await q.waitForTimeout(200);
    assert.deepEqual(await app(() => { const d = document.querySelector('dialog[open]'), r = d.getBoundingClientRect(); return [r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, [...d.querySelectorAll('input')].every((i) => parseFloat(getComputedStyle(i).fontSize) >= 16)]; }), [true, true]);
    assert.deepEqual(errors, []); console.log('E2E phone OK'); await b.close(); return;
  }
  if (part === 'site') {
    const fill = (l, v) => p.getByLabel(l, { exact: true }).fill(v), points = () => p.locator('.score b').innerText();
    // The poster changes with the movement.
    await p.locator('.picker').getByRole('button', { name: '7001' }).click(); await p.waitForFunction(() => document.documentElement.dataset.calibre === '7001');
    { const turn = p.locator('.poster').getByRole('button', { name: 'Çevir' }); await turn.click(); assert.equal(await p.evaluate(() => window.saat.debug.watch.side), 'back'); assert.equal(await turn.getAttribute('title'), 'Kadranı göster'); }
    assert.equal(await p.evaluate(() => window.saat.debug.watch.side), 'back');
    // A guest's points wait and move to the new account.
    await p.evaluate(() => window.saat.debug.session.finish('7001', true)); assert.equal(await points(), '200');
    await p.getByRole('button', { name: 'Puanı hesaba aktar' }).click();
    await p.locator('dialog [name=username]').fill('a b!'); await p.locator('dialog [name=email]').fill('x@example.com'); await p.locator('dialog [name=password]').fill('deneme-1234');
    await p.locator('dialog button[type=submit]').click(); await p.getByText('Kullanıcı adı 3 ile 20').waitFor(); if (out) await p.screenshot({ path: `${out}/site-signup.png` });
    await p.locator('dialog [name=username]').fill('Şule_7'); await p.locator('dialog button[type=submit]').click(); await p.locator('dialog.account').waitFor({ state: 'hidden' });
    assert.match(await p.locator('.who').innerText(), /Şule_7 200 puan/); await p.locator('#ustalar').scrollIntoViewIfNeeded(); await p.locator('.masters tbody').waitFor(); assert.match(await p.locator('.masters tbody').innerText(), /Şule_7\s+1\s+200/);
    // Comments are shown as text, limited in pace, and removed only after a second click.
    const nasty = '<img src=x onerror="window.bad=1"> güzel';
    await p.locator('.write textarea').fill(nasty); await p.getByRole('button', { name: 'Yorumu gönder' }).click();
    await p.locator('.comments li', { hasText: nasty }).waitFor(); assert.equal(await p.evaluate(() => window.bad), undefined); assert.equal(await p.locator('.comments img').count(), 0);
    await p.locator('.write textarea').fill('hemen bir daha'); await p.getByRole('button', { name: 'Yorumu gönder' }).click(); await p.getByText('Biraz bekleyip').waitFor();
    if (out) { await p.locator('#ustalar').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/site-points.png` }); }
    await p.getByRole('button', { name: 'Sil', exact: true }).click(); await p.getByRole('button', { name: 'Silmeyi onayla' }).click(); await p.getByText('Henüz yorum yok').waitFor();
    // The session survives a reload; signing out leaves nothing behind.
    await p.reload(); await p.locator('.who', { hasText: 'Şule_7' }).waitFor({ timeout: 40000 }); await quiet();
    await p.locator('.who').click(); await p.getByRole('button', { name: 'Çıkış yap' }).click(); await p.locator('.who', { hasText: 'Giriş yap' }).waitFor(); assert.equal(await points(), '0');
    await p.locator('.who').click(); await fill('E-posta', 'yok@example.com'); await fill('Şifre', 'xxxxxxxx'); await p.locator('dialog button[type=submit]').click(); await p.getByText('E-posta ya da şifre yanlış').waitFor();
    await p.locator('dialog [name=email]').fill('x@example.com'); await p.locator('dialog button[type=submit]').click(); await p.locator('.who', { hasText: 'Şule_7 200 puan' }).waitFor();
    await p.locator('.who').click(); await p.getByRole('button', { name: 'Hesabı sil' }).click(); await fill('Şifre', 'deneme-1234'); await p.getByRole('button', { name: 'Hesabı kalıcı olarak sil' }).click(); await p.locator('#ustalar').scrollIntoViewIfNeeded(); await p.getByText('Liste boş').waitFor();
    assert.deepEqual(errors, []); console.log('E2E site OK'); await b.close(); return;
  }
  if (part === 'admin') {
    const press = (n) => p.locator('.admin').getByRole('button', { name: n, exact: true }).click(), title = (i) => p.locator('.admin section h3').nth(i).textContent(), cols = () => p.locator('.chart').first().locator('.col').count();
    // The address leads a guest to the sign-in form, and on to the page.
    await p.evaluate(() => { location.hash = 'yonetici'; }); await p.locator('dialog.account[open]').waitFor(); await p.getByRole('button', { name: 'Yeni hesap oluştur' }).click();
    await p.locator('dialog [name=username]').fill('Ada'); await p.locator('dialog [name=email]').fill('x@example.com'); await p.locator('dialog [name=password]').fill('deneme-1234'); await p.locator('dialog button[type=submit]').click(); await p.locator('.admin .tiles').waitFor();
    for (const [width, height] of [[1280, 800], [390, 780], [844, 390], [320, 640]]) {
      await p.setViewportSize({ width, height }); await p.waitForTimeout(150);
      for (const t of ['Üyeler', 'Yorumlar', 'Özet']) { await press(t); await p.waitForTimeout(100); assert.equal(await p.evaluate(() => { const d = document.querySelector('.admin'); return d.scrollWidth - d.clientWidth; }), 0, `${t} is too wide at ${width}`); }
      await p.locator('.admin .tiles').waitFor(); assert.ok(await p.evaluate(() => [...document.querySelectorAll('.chart')].every((c) => Math.abs(c.querySelector('svg').clientWidth - c.clientWidth) < 2)));
    }
    await p.setViewportSize({ width: 1280, height: 800 });
    assert.equal(await title(0), 'Haftalık kullanıcı sayısı'); assert.equal(await title(1), 'Bir önceki haftaya göre değişim'); assert.equal(await cols(), 12);
    await press('Aylık'); assert.equal(await title(1), 'Bir önceki aya göre değişim'); assert.equal(await cols(), 6); await press('Günlük'); assert.equal(await cols(), 30);
    await p.locator('.admin [data-measure=visits]').click(); assert.equal(await title(0), 'Günlük ziyaret sayısı');
    // The pointer and the arrow keys read out a column; the other chart follows.
    const c = p.locator('.chart').first(); await c.hover(); await p.locator('.tip').first().waitFor(); assert.match(await p.locator('.tip').first().textContent(), /ziyaret.*20\d\d/); assert.equal(await p.locator('.chart .on').count(), 2);
    await c.focus(); await p.keyboard.press('End'); assert.match(await p.locator('.tip').first().textContent(), /Henüz bitmedi/); await p.keyboard.press('ArrowLeft'); assert.match(await p.locator('.tip').first().textContent(), /(arttı|azaldı|değişmedi)/);
    // Own dates. A range too long for days turns to weeks. The table has the same rows as the chart.
    await p.locator('.filters select').selectOption('own'); await p.getByLabel('Başlangıç').fill(new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10)); await p.locator('.filters [data-unit=week][aria-pressed=true]').waitFor();
    assert.equal(await p.locator('.admin details tbody tr').count(), await cols());
    await p.keyboard.press('Escape'); await p.locator('.admin').waitFor({ state: 'hidden' }); await p.waitForFunction(() => location.hash === '');
    await p.locator('.who').click(); await p.getByRole('button', { name: 'Yönetici sayfası' }).click(); await p.locator('.admin .tiles').waitFor(); await p.goBack(); await p.locator('.admin').waitFor({ state: 'hidden' });
    assert.deepEqual(errors, []); console.log('E2E admin OK'); await b.close(); return;
  }
  const seed = { a: 0, b: order.indexOf(WINDS) + 1, c: order.indexOf('balanceBridge') + 1 }[part];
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
      await p.getByRole('button', { name: 'Otomatik yerleştir' }).click();
      await p.waitForFunction((n) => window.saat.debug.assembly.installed.has(n) && !window.saat.debug.watch.busy, next);
      if (next === id) return idle();
    }
  };
  const holdWind = async (ms) => { const w = await p.getByRole('button', { name: /^Kur/ }).boundingBox(); await p.mouse.move(w.x + 20, w.y + 20); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); };
  const mv = () => st(() => { const m = window.saat.debug.movement; return { wind: m.wind, run: m.running, t: m.trainTime, amp: m.amplitude, mode: m.caps.mode, disp: m.displayTime }; });

  if (part === 'a') {
  // Wrong order is refused with a reason.
  await p.locator('.card', { hasText: /^Zemberek$/ }).click(); await idle();
  await p.getByRole('button', { name: 'Otomatik yerleştir' }).click();
  assert.match(await p.locator('.note').innerText(), /Önce şu parçalar yerinde olmalıdır: Zemberek kovanı/); await shot('ui-refused');
  await p.getByRole('button', { name: /Sıradaki parçaya dön/ }).click(); await idle();

  // Drag and drop the main plate.
  const dragTo = async (name, id, dx = 0) => {
    const c = await p.locator('.card', { hasText: name }).first().boundingBox();
    await p.evaluate(() => window.draw());
    const at = await p.evaluate((id) => { const { watch, stage } = window.saat.debug; watch.root.updateMatrixWorld(true); stage.camera.updateMatrixWorld(); const m = watch.parts.get(id); const v = watch.frame.localToWorld(m.anchor.clone().addScaledVector(m.from, 7)).project(stage.camera); const r = stage.renderer.domElement.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; }, id);
    await p.mouse.move(c.x + 40, c.y + 40); await p.mouse.down(); await p.mouse.move(c.x + 120, c.y + 60, { steps: 3 }); await p.mouse.move(at[0] + dx, at[1], { steps: 6 });
  };
  await dragTo('Ana platin', 'plate', 160); await shot('ui-drag'); await p.mouse.up();
  assert.match(await p.locator('.note').innerText(), /biraz daha yaklaştırıp/);
  await dragTo('Ana platin', 'plate'); await p.mouse.up();
  await p.waitForFunction(() => window.saat.debug.assembly.installed.has('plate')); await idle();

  // Keyboard: Enter picks a part, Enter again places it. Neither this nor dragging counts as help; the button does.
  const second = p.locator('.card.next'), id2 = order[1], helped = () => p.evaluate((k) => localStorage.getItem(`${k}:yardim`), KEY);
  await second.focus(); await p.keyboard.press('Enter'); await idle(); await p.keyboard.press('Enter');
  await p.waitForFunction((n) => window.saat.debug.assembly.installed.has(n), id2); await idle(); assert.equal(await helped(), null);
  for (const id of ['jumper', 'mainspring', WINDS].filter((x) => order.indexOf(x) <= order.indexOf(WINDS)).sort((x, y) => order.indexOf(x) - order.indexOf(y))) { await until(id); await shot(`ui-${id}`); assert.equal(await helped(), '1'); }
  await p.getByRole('heading', { name: 'Zemberek artık kurulabilir' }).waitFor();
  await holdWind(1500); const m = await mv(); assert.ok(m.wind > 0.4, 'wound ' + m.wind); await shot('ui-wound');
  await p.getByRole('button', { name: 'Çalıştır' }).click(); await p.waitForFunction(() => window.saat.debug.movement.wind === 0);
  await p.getByText('Eşapman olmadan saat çalışmaz').waitFor();

  }
  if (part === 'b') {
  await until('palletBridge'); await holdWind(600); await p.getByRole('button', { name: 'Çalıştır' }).click(); await p.getByText('Palet taşı kaçış çarkını yakaladı').waitFor();
  await p.getByRole('button', { name: 'Sonraki parçaya geç' }).click(); await idle();
  await p.getByRole('button', { name: 'Otomatik yerleştir' }).click(); assert.match(await p.locator('.note').innerText(), /Boşalt/);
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
    await p.getByRole('group', { name: 'Tepenin konumu' }).getByRole('button').nth(1).click(); await p.getByRole('button', { name: 'Bugüne getir' }).click();
    await p.waitForFunction((day) => { const m = window.saat.debug.movement, n = new Date(); return m.date === n.getDate() && (!day || m.day === (n.getDay() + 6) % 7); }, cal === '7750', { timeout: 30000 }); await shot('ui-date');
    if (cal === '2893-2') {
      // The fourth hand moves in whole hours; the time and the date stay.
      const was = await st(() => { const m = window.saat.debug.movement; return [m.displayTime, m.date, m.gmtTime]; }), box = await p.getByRole('button', { name: /^24 saat ibresi/ }).boundingBox();
      await p.mouse.move(box.x + 20, box.y + 20); await p.mouse.down(); await p.waitForTimeout(1200); await p.mouse.up(); await p.waitForTimeout(100);
      const now = await st(() => { const m = window.saat.debug.movement; return [m.displayTime, m.date, m.gmtTime]; }), hours = (now[2] - was[2]) / 3600;
      assert.deepEqual(now.slice(0, 2), was.slice(0, 2)); assert.ok(hours >= 1 && Math.abs(hours - Math.round(hours)) < 1e-6, `moved ${hours} h`);
    }
  }
  await p.getByRole('button', { name: 'Tepe içeride' }).click();
  if (auto) {
    const w0 = (await mv()).wind, box = await p.getByRole('button', { name: /^Salla/ }).boundingBox();
    await p.getByRole('button', { name: 'Saati çevir' }).click(); await idle();
    await p.mouse.move(box.x + 20, box.y + 20); await p.mouse.down(); await p.waitForTimeout(2500); await shot('ui-shake'); await p.mouse.up();
    assert.ok((await mv()).wind > w0, 'rotor winds'); await p.getByRole('button', { name: 'Saati çevir' }).click(); await idle();
  } await p.getByRole('button', { name: 'Çalıştır' }).click(); await p.getByText(`${POINTS} puan kazanıldı`).waitFor(); await shot('ui-final');
  if (cal === '7750') {
    const button = (name) => p.getByRole('button', { name, exact: true }), time = () => st(() => window.saat.debug.movement.chronoTime); assert.equal(await button('Sıfırla').isDisabled(), true);
    await button('Kronografı başlat').click(); await p.waitForTimeout(1500); assert.equal(await button('Sıfırla').isDisabled(), true); assert.ok(await time() > 1); await shot('ui-chrono');
    await button('Kronografı durdur').click(); const held = await time(); await p.waitForTimeout(600); assert.equal(await time(), held); assert.equal((await mv()).run, true);
    await button('Sıfırla').click(); assert.equal(await time(), 0); assert.equal(await button('Sıfırla').isDisabled(), true); await p.getByText('Çekiç üç kalbe birden vurdu').waitFor();
  }

  // Progress survives a reload.
  await p.reload(); await p.getByRole('button', { name: `Devam et (${order.length}/${order.length})` }).waitFor({ timeout: 40000 });
  await p.setViewportSize({ width: 390, height: 844 }); await p.getByRole('button', { name: /^Devam/ }).click(); await p.waitForTimeout(1500); assert.equal(await worn(), true); if (out) await p.screenshot({ path: `${out}/ui-phone-full.png` });
  await p.getByRole('button', { name: 'Ana sayfa' }).click(); await p.getByRole('button', { name: 'Baştan başla' }).click(); await p.waitForTimeout(2500); assert.equal(await worn(), false);
  if (out) await p.screenshot({ path: `${out}/ui-phone.png` });
  }
  assert.deepEqual(errors, []);
  console.log(`E2E ${cal} ${part} OK`); await b.close();
})().catch((e) => { console.error(`E2E ${cal} ${part} FAILED`, e.message.slice(0, 900)); process.exit(1); });
