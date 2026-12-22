import type { AxisName, CalibreSpec, Gear, GearName, Note, PartId } from '../calibre';
import { DEG, type Vec2 } from '../constants';
import { BASE } from './texts';

/** ETA/Unitas 6497-1. Axes measured on ETA CT 6497-1 (2014). */
export const AXES_6497 = {
  centre: [0, 0],
  barrel: [-8.21, 4.41],
  third: [-2.31, -6.21],
  fourth: [0, -10.08],
  escape: [4.36, -10.51],
  pallet: [6.74, -7.85],
  balance: [9.98, -4.23],
  crownWheel: [0, 11.25],
  click: [-12.08, -2.95],
  minute: [4.38, 2.41],
  intermediate: [2.43, 7.5],
  setting: [0, 9.78],
  settingLever: [-2.18, 16.7],
  yoke: [8.2, 13.2],
} as const satisfies Partial<Record<AxisName, Vec2>>;

export const GEARS_6497: Partial<Record<GearName, Gear>> = {
  barrel: { z: 88, axis: 'barrel', shaft: 'barrel' },
  centrePinion: { z: 12, axis: 'centre', shaft: 'centre' }, centreWheel: { z: 80, axis: 'centre', shaft: 'centre' },
  thirdPinion: { z: 10, axis: 'third', shaft: 'third' }, thirdWheel: { z: 60, axis: 'third', shaft: 'third' },
  fourthPinion: { z: 8, axis: 'fourth', shaft: 'fourth' }, fourthWheel: { z: 70, axis: 'fourth', shaft: 'fourth' },
  escapePinion: { z: 7, axis: 'escape', shaft: 'escape' },
  ratchet: { z: 56, axis: 'barrel', shaft: 'arbor' }, crownWheel: { z: 35, axis: 'crownWheel', shaft: 'crownWheel' },
  cannon: { z: 12, axis: 'centre', shaft: 'cannon' }, minuteWheel: { z: 36, axis: 'minute', shaft: 'minute' },
  minutePinion: { z: 10, axis: 'minute', shaft: 'minute' }, hourWheel: { z: 40, axis: 'centre', shaft: 'hour' },
  intermediate: { z: 16, axis: 'intermediate', shaft: 'intermediate' }, setting: { z: 16, axis: 'setting', shaft: 'setting' },
};

export const MESHES_6497: [GearName, GearName][] = [
  ['barrel', 'centrePinion'], ['centreWheel', 'thirdPinion'], ['thirdWheel', 'fourthPinion'], ['fourthWheel', 'escapePinion'],
  ['crownWheel', 'ratchet'], ['cannon', 'minuteWheel'], ['minutePinion', 'hourWheel'],
  ['minuteWheel', 'intermediate'], ['intermediate', 'setting'],
];

/** Moments where the watch gains a new ability; the guide pauses there. */
export const milestones = (beats: string, step: string): Partial<Record<PartId, Note>> => ({
  ratchet: { title: 'Zemberek artık kurulabilir', how: '“Kur” düğmesine basılı tutun ve tepenin çarkları nasıl çevirdiğini izleyin. Sonra “Çalıştır”a basın.', why: 'Henüz eşapman yok. Çarkları tutan bir şey olmadığı için bütün güç birkaç saniyede boşalacak. Bir saatin neden eşapmana ihtiyaç duyduğunu en iyi bu gösterir.' },
  palletBridge: { title: 'Çarklar artık kilitleniyor', how: 'Zembereği biraz kurun, ardından “Çalıştır”a basın. Devam etmeden önce “Boşalt” ile zembereği gevşetin.', why: 'Palet taşlarından biri kaçış çarkının dişini yakalar ve bırakmaz. Onu düzenli aralıklarla açacak parça balanstır.' },
  balanceBridge: { title: 'Saat çalışmaya hazır', how: 'Zembereği kurun ve “Çalıştır”a basın. “Ağır çekim” ile palet çatalının her vuruşta ne yaptığını görebilirsiniz.', why: `Balans saniyede ${beats} kez vurur. Her vuruşta kaçış çarkı ${step} ilerler, bu hareket çarklardan geçip saniyeye, dakikaya ve saate dönüşür.` },
});

export const c6497: CalibreSpec = {
  id: '6497-1',
  tagline: 'Cep saati kökenli büyük bir klasik. Küçük saniye 9 yönündedir.',
  diameter: 36.6, height: 4.5,
  axes: AXES_6497, gears: GEARS_6497, meshes: MESHES_6497,
  windingPinion: 14, slidingPinion: 10,
  escape: { teeth: 15, radius: 3.15, span: 2.5 }, rollerRadius: 1.0,
  beatsPerHour: 18000, liftAngle: 44 * DEG, reserveHours: 46, jewels: 17,
  spring: { arborR: 1.5, drumR: 7.2 },
  crown: ['wind', 'set'], setParts: ['jumper', 'cannon'],
  parts: BASE, milestones: milestones('5', '12°'),
};
