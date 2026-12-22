import type { CalibreId } from '../sim/calibre';

/** Points per movement. The database holds the same numbers and is the one that counts; a test compares the two. */
export const POINTS: Record<CalibreId, number> = { '6497-1': 100, '6498-1': 100, '7001': 150, '2824-2': 250, '2893-2': 300, '7750': 500 };
export const HAND_BONUS = 50;

/** Finished movements: true when every part was placed by hand. */
export type Builds = Partial<Record<CalibreId, boolean>>;
export const worth = (id: CalibreId, byHand: boolean) => POINTS[id] + (byHand ? HAND_BONUS : 0);
export const total = (b: Builds) => (Object.keys(b) as CalibreId[]).reduce((s, id) => s + worth(id, !!b[id]), 0);

export const RANKS = [
  { from: 0, name: 'Çırak', text: 'Başlangıç seviyesi.' },
  { from: 100, name: 'Kalfa', text: 'İlk mekanizma tamamlandı.' },
  { from: 400, name: 'Usta', text: 'Birkaç mekanizma tamamlandı.' },
  { from: 900, name: 'Kıdemli usta', text: 'Karmaşık mekanizmalar da tamamlandı.' },
  { from: 1700, name: 'Başusta', text: 'Altı mekanizmanın tümü elle kuruldu.' },
] as const;
export const rank = (points: number) => [...RANKS].reverse().find((r) => points >= r.from)!;
export const nextRank = (points: number) => RANKS.find((r) => r.from > points);
/** Both lists together; a finished movement and a hand bonus are never lost. */
export function merge(a: Builds, b: Builds): Builds {
  const out: Builds = { ...a };
  for (const id of Object.keys(b) as CalibreId[]) out[id] = !!out[id] || !!b[id];
  return out;
}
