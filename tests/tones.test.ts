import { expect, it } from 'vitest';
import { layoutOf } from '../src/render/layout';
import { dress, isTone, ownTone, TONES, TONE_IDS } from '../src/render/tones';
import { CALIBRE_IDS, calibre } from '../src/sim/calibres';

const light = (hex: string) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }) as [number, number, number]; return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a: string, b: string) => { const [x, y] = [light(a), light(b)].sort((p, q) => q - p) as [number, number]; return (x + 0.05) / (y + 0.05); };

it('leaves a movement as it was built until another colour is chosen', () => {
  for (const id of CALIBRE_IDS) { const s = layoutOf(calibre(id)).dial; expect(dress(s, ownTone(s))).toMatchObject(s); }
});
it('keeps the print readable on every colour', () => {
  for (const id of CALIBRE_IDS) for (const t of TONE_IDS) { const d = dress(layoutOf(calibre(id)).dial, t); expect(contrast(d.ink, TONES[t].css), `${id} ${t}`).toBeGreaterThan(6); expect(contrast('#f1ead6', d.night)).toBeGreaterThan(9); }
});
it('accepts only known colours', () => { for (const t of ['mor', '', null, 3, 'toString', '__proto__']) expect(isTone(t)).toBe(false); expect(isTone('blue')).toBe(true); });
