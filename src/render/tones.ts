import type { DialStyle } from './layout';

/** Dial colours a visitor can choose. `css` paints the button, `night` the dark half of a 24-hour ring. */
export const TONES = {
  blue: { name: 'Mavi', css: '#1c3f7e', ink: '#eef1f4', dark: true, night: '#07142f' },
  green: { name: 'Yeşil', css: '#12563f', ink: '#f1ead6', dark: true, night: '#062218' },
  black: { name: 'Siyah', css: '#17181b', ink: '#eef0ee', dark: true, night: '#030304' },
  burgundy: { name: 'Bordo', css: '#6d1322', ink: '#f6ece8', dark: true, night: '#260409' },
  salmon: { name: 'Somon', css: '#dd9a7c', ink: '#2b1a14', dark: false, night: '#33201a' },
  silver: { name: 'Gümüş', css: '#c3c7cb', ink: '#2a2c30', dark: false, night: '#22252a' },
  white: { name: 'Beyaz', css: '#f4f2ea', ink: '#16181c', dark: false, night: '#1b1d21' },
} as const;
export type Tone = keyof typeof TONES;
export const TONE_IDS = Object.keys(TONES) as Tone[];
export const isTone = (t: unknown): t is Tone => typeof t === 'string' && Object.hasOwn(TONES, t);

/** The colour a movement comes with. */
export const ownTone = (s: DialStyle): Tone => (s.face === 'enamel' || s.face === 'opaline' ? 'white' : s.face);

/** How a dial and its hands are made in a chosen colour. Print and hands follow, so that the time stays readable. */
export function dress(s: DialStyle, tone: Tone) {
  const own = tone === ownTone(s), t = TONES[tone], face: DialStyle['face'] = own ? s.face : tone === 'white' ? 'enamel' : tone;
  return { ...s, face, ink: own ? s.ink : t.ink, dark: t.dark, night: t.night, blued: s.hands !== 'lume' && !t.dark && (s.hands === 'leaf' || tone === 'white') };
}
export type Dress = ReturnType<typeof dress>;
