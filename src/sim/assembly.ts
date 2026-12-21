import type { Capabilities, Movement } from './movement';

export type Side = 'back' | 'dial';
export type PartId =
  | 'plate' | 'settingLever' | 'windingPinion' | 'slidingPinion' | 'stem' | 'yoke' | 'yokeSpring'
  | 'settingWheel' | 'intermediateWheel' | 'minuteWheel' | 'jumper'
  | 'escapeWheel' | 'thirdWheel' | 'fourthWheel' | 'centreWheel' | 'trainBridge'
  | 'barrel' | 'mainspring' | 'arbor' | 'barrelBridge'
  | 'crownWheel' | 'clickSpring' | 'click' | 'ratchet'
  | 'cannon' | 'pallet' | 'palletBridge' | 'balance' | 'balanceBridge'
  | 'hourWheel' | 'dial' | 'hourHand' | 'minuteHand' | 'secondHand' | 'crystal' | 'caseBack';

export interface Part {
  id: PartId;
  /** Position number in ETA CT 6497-1, where the part has one. */
  ref?: string;
  name: string;
  en: string;
  side: Side;
  group: string;
  requires: PartId[];
  how: string;
  why: string;
}

const G = {
  body: 'Gövde', keyless: 'Kurma ve ayar', train: 'Çark dizisi', power: 'Güç',
  escapement: 'Eşapman', finish: 'Kadran ve kasa',
};

/** Listed in the recommended order (ETA CT 6497-1, pages 8–19). */
export const PARTS: Part[] = [
  { id: 'plate', ref: '1', name: 'Ana platin', en: 'Main plate', side: 'dial', group: G.body, requires: [],
    how: 'Platini boş kasanın içine, kurma mili yuvası saat 3 yönündeki deliğe gelecek şekilde yerleştir.',
    why: 'Bütün millerin döndüğü yataklar buradadır. Gerçek atölyede mekanizma önce bir tutucuda kurulur, kasaya en son girer. Burada adımları kasada izleyebilmen için platinle başlıyoruz.' },
  { id: 'settingLever', ref: '2', name: 'Ayar kolu', en: 'Setting lever', side: 'dial', group: G.keyless, requires: ['plate'],
    how: 'Kolu, ucu kurma mili kanalına bakacak şekilde pimine oturt. Vidası birlikte sıkılır.',
    why: 'Kurma milinin oluğuna girer. Mili yerinde tutar ve tepeyi çektiğini mekanizmaya iletir.' },
  { id: 'windingPinion', ref: '3', name: 'Kurma pinyonu', en: 'Winding pinion', side: 'dial', group: G.keyless, requires: ['plate'],
    how: 'Pinyonu platindeki dikdörtgen yuvanın kasaya yakın ucuna bırak.',
    why: 'Tepenin dönüşünü dik açıyla taç çarkına aktarır.' },
  { id: 'slidingPinion', ref: '4', name: 'Kayar pinyon', en: 'Sliding pinion', side: 'dial', group: G.keyless, requires: ['windingPinion'],
    how: 'Eğik dişleri kurma pinyonuna bakacak şekilde aynı yuvaya yerleştir.',
    why: 'Milin kare kısmında kayar. Bir uçta zembereği kurar, diğer uçta saati ayarlar.' },
  { id: 'stem', ref: '5', name: 'Kurma mili ve tepe', en: 'Winding stem', side: 'dial', group: G.keyless, requires: ['settingLever', 'windingPinion', 'slidingPinion'],
    how: 'Mili kasanın yanındaki delikten sür. İki pinyonun içinden geçip yuvasına oturur.',
    why: 'Parmağının kuvveti mekanizmaya buradan girer.' },
  { id: 'yoke', ref: '6', name: 'Baskül', en: 'Yoke', side: 'dial', group: G.keyless, requires: ['slidingPinion', 'stem'],
    how: 'Kolun ucunu kayar pinyonun oluğuna geçir, diğer ucunu pimine oturt.',
    why: 'Kayar pinyonu kurma ve ayar konumları arasında iter.' },
  { id: 'yokeSpring', ref: '7', name: 'Baskül yayı', en: 'Yoke spring', side: 'dial', group: G.keyless, requires: ['yoke'],
    how: 'U biçimli yayı, bir kolu basküle dayanacak şekilde yerleştir.',
    why: 'Baskülü kurma pinyonuna doğru bastırır. Tepe itiliyken saat bu yüzden hep kurma konumundadır.' },
  { id: 'settingWheel', ref: '8', name: 'Ayar çarkı', en: 'Setting wheel', side: 'dial', group: G.keyless, requires: ['plate'],
    how: 'Çarkı kayar pinyonun hemen altındaki pime tak.',
    why: 'Tepe çekildiğinde kayar pinyonla birleşir.' },
  { id: 'intermediateWheel', ref: '9', name: 'Ara ayar çarkı', en: 'Intermediate setting wheel', side: 'dial', group: G.keyless, requires: ['plate'],
    how: 'Ayar çarkıyla aynı parçadır. Yanındaki pime tak, dişleri birbirine geçsin.',
    why: 'Hareketi dakika çarkına taşır.' },
  { id: 'minuteWheel', ref: '10', name: 'Dakika çarkı', en: 'Minute wheel', side: 'dial', group: G.keyless, requires: ['plate'],
    how: 'Büyük çarkı, küçük pinyonu sana bakacak şekilde yerleştir.',
    why: 'Kanon pinyonu ile saat çarkı arasında durur. 12 kat yavaşlatmanın ilk yarısını yapar.' },
  { id: 'jumper', ref: '11', name: 'Ayar kolu yayı', en: 'Setting lever jumper', side: 'dial', group: G.keyless, requires: ['settingLever', 'yoke', 'yokeSpring', 'settingWheel', 'intermediateWheel', 'minuteWheel'],
    how: 'Plakayı ayar parçalarının üstüne kapat ve vidasını sık.',
    why: 'Altındaki parçaları tutar. Yaylı kolu, tepenin iki konumda "tık" diye durmasını sağlar.' },

  { id: 'escapeWheel', ref: '12', name: 'Kaçış çarkı', en: 'Escape wheel', side: 'back', group: G.train, requires: ['plate'],
    how: 'Saati çevirdik, artık köprü tarafındayız. 15 dişli küçük çarkı yakut yatağına bırak.',
    why: 'Çark dizisinin sonudur. Enerjiyi palet çatalına küçük darbeler halinde verir.' },
  { id: 'thirdWheel', ref: '13', name: 'Üçüncü çark', en: 'Third wheel', side: 'back', group: G.train, requires: ['plate'],
    how: 'Pinyonu yukarı bakacak şekilde yatağına yerleştir.',
    why: 'Merkez çarkının hareketini 8 kat hızlandırıp saniye çarkına iletir.' },
  { id: 'fourthWheel', ref: '14', name: 'Saniye çarkı', en: 'Second wheel', side: 'back', group: G.train, requires: ['thirdWheel', 'escapeWheel'],
    how: 'Uzun milini platinden geçir. Çark, üçüncü çarkın ve kaçış çarkının üzerine gelir.',
    why: 'Dakikada tam bir tur atar. Küçük saniye ibresi doğrudan bu mile takılır.' },
  { id: 'centreWheel', ref: '15', name: 'Merkez çarkı', en: 'Centre wheel', side: 'back', group: G.train, requires: ['thirdWheel'],
    how: 'Milini platinin ortasındaki büyük yakuttan geçir.',
    why: 'Saatte tam bir tur atar. Yelkovanı taşıyan mil budur.' },
  { id: 'trainBridge', ref: '16', name: 'Çark köprüsü', en: 'Train wheel bridge', side: 'back', group: G.train, requires: ['escapeWheel', 'thirdWheel', 'fourthWheel', 'centreWheel'],
    how: 'Köprüyü kapat. Üç milin ucu da kendi yakutuna girmeli, sonra iki vida sıkılır.',
    why: 'Millerin üst uçlarını tutar. Gerçek montajın en çok sabır isteyen anıdır.' },

  { id: 'barrel', ref: '17', name: 'Zemberek kovanı', en: 'Barrel', side: 'back', group: G.power, requires: ['centreWheel'],
    how: 'Boş kovanı büyük yuvaya yerleştir. Dişleri merkez pinyonuna geçer.',
    why: 'Zembereğin evidir. Çevresindeki 88 diş gücü merkez çarkına verir.' },
  { id: 'mainspring', ref: '17', name: 'Zemberek', en: 'Mainspring', side: 'back', group: G.power, requires: ['barrel'],
    how: 'Sarılı yayı kovanın içine bırak. Açılıp duvara yaslanır.',
    why: 'Saatin tek enerji kaynağıdır. Tam kurulunca 46 saat yeter.' },
  { id: 'arbor', ref: '17', name: 'Kovan mili ve kapağı', en: 'Barrel arbor and cover', side: 'back', group: G.power, requires: ['mainspring'],
    how: 'Mili zembereğin ortasına geçir, kapak kovana otursun.',
    why: 'Zemberek bu milin çevresine sarılır. Dış ucu kovanı, iç ucu mili tutar. ETA kovanı hazır kapalı verir, burada içini görmen için ayırdık.' },
  { id: 'barrelBridge', ref: '18', name: 'Kovan köprüsü', en: 'Barrel bridge', side: 'back', group: G.power, requires: ['arbor', 'trainBridge', 'stem'],
    how: 'Büyük köprüyü kapat, üç vidası sıkılsın.',
    why: 'Kovanı ve merkez çarkını üstten tutar. Kurma çarkları bunun üzerinde döner.' },
  { id: 'crownWheel', ref: '19 · 20', name: 'Taç çarkı', en: 'Crown wheel', side: 'back', group: G.power, requires: ['barrelBridge'],
    how: 'Çarkı halkasıyla birlikte tepeye yakın yuvaya oturt. Vidası ters dişlidir, sola çevrilerek sıkılır.',
    why: 'Kurma pinyonundan aldığı hareketi cırcır çarkına verir.' },
  { id: 'clickSpring', ref: '21', name: 'Tırnak yayı', en: 'Click spring', side: 'back', group: G.power, requires: ['barrelBridge'],
    how: 'İnce tel yayı küçük yuvaya yerleştir.',
    why: 'Tırnağı cırcır çarkının dişlerine bastırır.' },
  { id: 'click', ref: '22', name: 'Tırnak', en: 'Click', side: 'back', group: G.power, requires: ['clickSpring'],
    how: 'Tırnağı yayın üzerine koy, vidasını sık.',
    why: 'Çarkın yalnızca bir yöne dönmesine izin verir. O olmasa zemberek tepeyi bıraktığın an boşalırdı. Kurarken duyduğun ses budur.' },
  { id: 'ratchet', ref: '23', name: 'Cırcır çarkı', en: 'Ratchet wheel', side: 'back', group: G.power, requires: ['crownWheel', 'click'],
    how: 'Kare deliğini kovan miline geçir ve vidasını sık. Kurma zinciri tamamlanıyor.',
    why: 'Kovan milini döndürüp zembereği sarar. Artık saati kurabilirsin.' },

  { id: 'cannon', ref: '24', name: 'Kanon pinyonu', en: 'Cannon pinion', side: 'dial', group: G.keyless, requires: ['centreWheel', 'trainBridge', 'barrelBridge', 'minuteWheel', 'jumper'],
    how: 'Kadran tarafında, merkez miline bastırarak tak.',
    why: 'Mile sürtünmeyle tutunur. Saat işlerken onunla döner, ayar yaparken kayar.' },
  { id: 'pallet', ref: '25', name: 'Palet çatalı', en: 'Pallet fork', side: 'back', group: G.escapement, requires: ['escapeWheel', 'trainBridge'],
    how: 'İki yakut taşı kaçış çarkına, çatalı balansa bakacak şekilde yerleştir.',
    why: 'Kaçış çarkını her vuruşta bir diş bırakır. "Tik" ve "tak" taşların dişleri yakalama sesidir.' },
  { id: 'palletBridge', ref: '26', name: 'Palet köprüsü', en: 'Pallet bridge', side: 'back', group: G.escapement, requires: ['pallet'],
    how: 'Köprüyü kapat, iki küçük vidası sıkılsın.',
    why: 'Palet milini tutar. Bundan sonra kurulu zemberek çark dizisini gerer ama döndüremez.' },
  { id: 'balance', ref: '27', name: 'Balans ve spiral', en: 'Balance with hairspring', side: 'back', group: G.escapement, requires: ['palletBridge', 'barrelBridge'],
    how: 'Balansı alt yatağına indir. Altındaki yakut pim çatalın arasına girmeli.',
    why: 'Saatin kalbidir. Spiral onu saniyede 5 kez aynı sürede geri getirir, zamanı bu düzen ölçer.' },
  { id: 'balanceBridge', ref: '28', name: 'Balans köprüsü', en: 'Balance bridge', side: 'back', group: G.escapement, requires: ['balance'],
    how: 'Köprüyü kapat ve vidasını sık. Spiralin dış ucu köprüye bağlanır.',
    why: 'Üstündeki kol spiralin çalışan boyunu değiştirir, saat böyle ayarlanır. Saat artık yaşayabilir.' },

  { id: 'hourWheel', ref: '29', name: 'Saat çarkı', en: 'Hour wheel', side: 'dial', group: G.keyless, requires: ['cannon'],
    how: 'Kanon pinyonunun üzerine geçir. Dişleri dakika çarkının pinyonuna oturur.',
    why: '12 saatte bir tur atar ve akrebi taşır.' },
  { id: 'dial', name: 'Kadran', en: 'Dial', side: 'dial', group: G.finish, requires: ['hourWheel', 'fourthWheel', 'balanceBridge'],
    how: 'Kadranı, küçük saniye penceresi saat 9 yönüne gelecek şekilde yerleştir.',
    why: '6497, küçük saniyesi tepenin tam karşısında duran bir "Lépine" mekanizmasıdır.' },
  { id: 'hourHand', name: 'Akrep', en: 'Hour hand', side: 'dial', group: G.finish, requires: ['dial'],
    how: 'Kısa ibreyi saat çarkının borusuna bastır.', why: 'Saati gösterir.' },
  { id: 'minuteHand', name: 'Yelkovan', en: 'Minute hand', side: 'dial', group: G.finish, requires: ['hourHand'],
    how: 'Uzun ibreyi kanon pinyonunun ucuna bastır.', why: 'Dakikayı gösterir. Akrebe değmemelidir.' },
  { id: 'secondHand', name: 'Küçük saniye ibresi', en: 'Small seconds hand', side: 'dial', group: G.finish, requires: ['dial'],
    how: 'Minik ibreyi saat 9 yönündeki mile tak.', why: 'Saniyede 5 adım atar, bu yüzden akıyormuş gibi görünür.' },
  { id: 'crystal', name: 'Cam ve bezel', en: 'Crystal and bezel', side: 'dial', group: G.finish, requires: ['minuteHand', 'secondHand'],
    how: 'Camlı çerçeveyi kasanın ön yüzüne bastır.', why: 'Kadranı ve ibreleri tozdan ve darbeden korur.' },
  { id: 'caseBack', name: 'Arka kapak', en: 'Case back', side: 'back', group: G.finish, requires: ['balanceBridge', 'ratchet', 'crystal'],
    how: 'Camlı arka kapağı kapat. Saatin tamam.', why: 'Mekanizmayı korur, cam sayesinde çalışmasını izlersin.' },
];

export const PART = Object.fromEntries(PARTS.map((p) => [p.id, p])) as Record<PartId, Part>;

export type Refusal = { ok: false; reason: string } | { ok: true };

export class Assembly {
  readonly installed = new Set<PartId>();
  constructor(readonly movement: Movement) {}

  has(...ids: PartId[]) { return ids.every((i) => this.installed.has(i)); }
  get next(): Part | undefined { return PARTS.find((p) => !this.installed.has(p.id)); }
  get complete() { return this.installed.size === PARTS.length; }

  check(id: PartId): Refusal {
    const part = PART[id];
    if (this.installed.has(id)) return { ok: false, reason: 'Bu parça zaten yerinde.' };
    const missing = part.requires.filter((r) => !this.installed.has(r)).map((r) => PART[r].name);
    if (missing.length) {
      const list = missing.length > 1 ? `${missing.slice(0, -1).join(', ')} ve ${missing.at(-1)}` : missing[0];
      return { ok: false, reason: `${part.name} henüz takılamaz. Önce şunlar yerinde olmalı: ${list}.` };
    }
    if (this.movement.running) return { ok: false, reason: 'Mekanizma çalışıyor. Parça takmadan önce durdur.' };
    if (part.group === G.escapement && this.movement.wind > 0)
      return { ok: false, reason: 'Zemberek gerili. Eşapmana dokunmadan önce Boşalt ile gücünü al, yoksa çarklar fırlar.' };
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
    const driven = this.has('ratchet');
    return {
      canWind: driven,
      canSet: this.has('jumper', 'cannon'),
      motionWorks: this.has('cannon'),
      mode: !driven ? 'none' : this.has('balanceBridge') ? 'ticking' : this.has('pallet') ? 'locked' : 'freewheel',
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
      for (const p of PARTS) if (wanted.has(p.id)) this.install(p.id);
    } catch { /* start fresh */ }
  }
}
