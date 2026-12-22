/** Writes public/licenses.txt from the packages that really end up in the site. Run after changing dependencies: node scripts/licenses.mjs */
import { build } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
const found = new Set(['node_modules/@fontsource-variable/archivo', 'node_modules/splaytree', 'node_modules/robust-predicates']); // the first comes in through CSS, the others inside polygon-clipping
process.env.VITE_FIREBASE_API_KEY = process.env.VITE_FIREBASE_PROJECT_ID = 'x'; // keeps the server client in
await build({ logLevel: 'error', build: { write: false }, plugins: [{ name: 'collect', generateBundle(_, bundle) {
  for (const c of Object.values(bundle)) for (const [id, m] of Object.entries(c.modules ?? {})) { const k = m.renderedLength > 0 && id.match(/^.*?(node_modules\/(?:.*\/node_modules\/)?(?:@[^/]+\/)?[^/]+)/); if (k) found.add(k[1]); }
} }] });
const APACHE = fs.readFileSync('node_modules/@grpc/grpc-js/LICENSE', 'utf8').replace(/^[\s\S]*?(?=\s*Apache License)/, '');
const MIT = fs.readFileSync('LICENSE', 'utf8').replace(/^[\s\S]*?(?=Permission is hereby)/, '').trim();
const rule = '='.repeat(72), seen = new Map();
for (const dir of [...found].sort()) {
  const p = JSON.parse(fs.readFileSync(`${dir}/package.json`)), file = fs.readdirSync(dir).find((f) => /^(licen[cs]e|copying)/i.test(f)), own = file && fs.readFileSync(path.join(dir, file), 'utf8').trim();
  const text = own ?? (p.license === 'Apache-2.0' ? 'APACHE' : p.license === 'MIT' ? `Copyright (c) ${p.author}\n\n${MIT}` : null); if (!text) throw new Error(`No licence text for ${p.name}`);
  const key = text === 'APACHE' || /Apache License\s+Version 2\.0/.test(text) ? 'APACHE' : `${p.name}\n${text}`;
  const e = seen.get(key) ?? { names: [], text: key === 'APACHE' ? APACHE.trimEnd() : text }; e.names.push(`${p.name} ${p.version} (${p.license})`); seen.set(key, e);
}
fs.writeFileSync('public/licenses.txt', `Saat Atölyesi, şu açık kaynak paketleri kullanır. Her paketin lisansı aşağıdadır.\n\n${[...seen.values()].map((e) => `${rule}\n${e.names.join('\n')}\n${rule}\n\n${e.text}\n`).join('\n')}`);
console.log([...seen.values()].flatMap((e) => e.names).join('\n'));
