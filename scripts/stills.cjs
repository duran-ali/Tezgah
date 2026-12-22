/** Renders the pictures of the front page from the 3D models. Usage: node scripts/stills.cjs [dev server url] */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const base = process.argv[2] || 'http://localhost:5173/', out = path.join(__dirname, '../src/assets');
const flat = { poster: true, bracelet: true, side: 'dial', time: 36531, wind: 5, cam: [0, 132, 6], at: [0, 0, 0] };
const SET = { '2893-2': { dateSet: 23, gmtSet: 8 }, 7750: { dateSet: 23, daySet: 3, chronoTime: 1354, chrono: 'stop' } };
const jobs = [
  ...['6497-1', '6498-1', '7001', '2824-2', '2893-2', '7750'].map((c) => ({ c, w: 560, h: 640, name: c, o: { ...flat, set: SET[c] }, dpr: 1 })),
  { c: '6497-1', w: 1600, h: 760, name: 'escapement', o: { side: 'back', phase: 0.6, hide: ['caseBack'], cam: [-19, 21, 17], at: [-5, 0, 3] } },
];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  await Promise.all(jobs.map(async (j) => {
    const p = await b.newPage({ viewport: { width: j.w, height: j.h } });
    await p.goto(`${base}lab.html?c=${j.c}`); await p.waitForFunction(() => document.title === 'ready', null, { timeout: 90000 });
    const url = await p.evaluate((o) => { window.lab.pose(o); return window.lab.stage.renderer.domElement.toDataURL('image/webp', 0.86); }, j.o);
    fs.writeFileSync(path.join(out, `${j.name}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }));
  await b.close();
})();
