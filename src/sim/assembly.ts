import type { Calibre, Extra, Part, PartId } from './calibre';
import { extras, type Capabilities, type Movement } from './movement';
import { G } from './calibres/texts';

/** What the extra functions need, unless the calibre says otherwise. */
const NEEDS: Record<Extra, PartId[]> = { automatic: ['ratchet', 'rotor'], date: ['dateRing', 'dateWheel', 'datePlate'], day: [], gmt: [], chronograph: [] };
const ESCAPEMENT = G.escapement;

export type Refusal = { ok: false; reason: string } | { ok: true };

export class Assembly {
  readonly installed = new Set<PartId>();
  readonly cal: Calibre;
  constructor(readonly movement: Movement) { this.cal = movement.cal; }

  has(...ids: PartId[]) { return ids.every((i) => this.installed.has(i)); }
  get next(): Part | undefined { return this.cal.parts.find((p) => !this.installed.has(p.id)); }
  get complete() { return this.installed.size === this.cal.parts.length; }

  check(id: PartId): Refusal {
    const part = this.cal.info(id);
    if (this.installed.has(id)) return { ok: false, reason: 'Bu parça zaten yerinde.' };
    const missing = part.requires.filter((r) => !this.installed.has(r)).map((r) => this.cal.info(r).name);
    if (missing.length) {
      const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} ve ${missing.at(-1)}` : missing[0];
      return { ok: false, reason: `${part.name} henüz takılamaz. Önce şu parçalar yerinde olmalıdır: ${list}.` };
    }
    if (this.movement.running) return { ok: false, reason: 'Mekanizma çalışıyor. Parça takmadan önce durdurun.' };
    if (part.group === ESCAPEMENT && this.movement.wind > 0)
      return { ok: false, reason: 'Zemberek gerili. Eşapmana dokunmadan önce “Boşalt” ile gücünü alın, aksi hâlde çarklar kontrolsüz döner.' };
    return { ok: true };
  }

  install(id: PartId): Refusal {
    const r = this.check(id);
    if (r.ok) { this.installed.add(id); this.movement.caps = this.capabilities(); }
    return r;
  }

  reset() {
    this.installed.clear();
    this.movement.caps = this.capabilities();
  }

  capabilities(): Capabilities {
    const driven = this.has(...(this.cal.spec.windParts ?? ['ratchet']));
    return {
      canWind: driven,
      canSet: this.has(...this.cal.spec.setParts),
      motionWorks: this.has('cannon'),
      mode: !driven ? 'none' : this.has('balanceBridge') ? 'ticking' : this.has('pallet') ? 'locked' : 'freewheel',
      ...extras(this.cal, (e) => this.has(...(this.cal.spec.needs?.[e] ?? NEEDS[e]))),
    };
  }

  save() { return JSON.stringify({ v: 1, parts: [...this.installed] }); }

  /** Restores saved progress. Anything unreadable or impossible is dropped. */
  load(text: string | null) {
    this.reset();
    try {
      const data = JSON.parse(text ?? 'null');
      if (data?.v !== 1 || !Array.isArray(data.parts)) return;
      const wanted = new Set<unknown>(data.parts);
      for (const p of this.cal.parts) if (wanted.has(p.id)) this.install(p.id);
    } catch { /* start fresh */ }
  }
}
