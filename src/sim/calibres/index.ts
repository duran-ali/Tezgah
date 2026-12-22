import { Calibre, type CalibreId, type CalibreSpec } from '../calibre';
import { c2824 } from './c2824';
import { c2893 } from './c2893';
import { c7750 } from './c7750';
import { c6497 } from './c6497';
import { c6498 } from './c6498';
import { c7001 } from './c7001';

const SPECS: CalibreSpec[] = [c6497, c6498, c7001, c2824, c2893, c7750];
export const CALIBRE_IDS = SPECS.map((s) => s.id);
const cache = new Map<CalibreId, Calibre>();
export const spec = (id: CalibreId) => SPECS.find((s) => s.id === id)!;
export function calibre(id: CalibreId) {
  let c = cache.get(id);
  if (!c) cache.set(id, (c = new Calibre(spec(id))));
  return c;
}
