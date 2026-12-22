import type { CalibreSpec } from '../calibre';
import { DEG } from '../constants';
import { milestones } from './c6497';
import { like } from './texts';

/**
 * ETA/Peseux 7001. Axes and wheel teeth measured on ETA CT 7001 (2026), scaled by 18.3 / 11.65.
 * The leaf counts of the pinions are not legible there; they are chosen so the train gives exactly 21 600 A/h.
 */
export const c7001: CalibreSpec = {
  id: '7001',
  tagline: 'Yalnızca 2,5 mm kalınlığında. Klasik saatler için elle kurmalı, ince bir mekanizma.',
  diameter: 23.3, height: 2.5,
  axes: {
    centre: [0, 0], barrel: [8.78, 3.28], third: [-5.56, 2.6], fourth: [-9.97, 0], escape: [-10.1, -4.76],
    pallet: [-6.06, -7.12], balance: [-1.51, -9.78], crownWheel: [0, 9.24], click: [7.43, 11.18],
    minute: [-3.32, 3.65], setting: [0, 7.644], settingLever: [2.18, 15.15], yoke: [-8.2, 11.65],
  },
  gears: {
    barrel: { z: 133, axis: 'barrel', shaft: 'barrel' },
    centrePinion: { z: 19, axis: 'centre', shaft: 'centre' }, centreWheel: { z: 120, axis: 'centre', shaft: 'centre' },
    thirdPinion: { z: 16, axis: 'third', shaft: 'third' }, thirdWheel: { z: 112, axis: 'third', shaft: 'third' },
    fourthPinion: { z: 14, axis: 'fourth', shaft: 'fourth' }, fourthWheel: { z: 120, axis: 'fourth', shaft: 'fourth' },
    escapePinion: { z: 10, axis: 'escape', shaft: 'escape' },
    ratchet: { z: 58, axis: 'barrel', shaft: 'arbor' }, crownWheel: { z: 44, axis: 'crownWheel', shaft: 'crownWheel' },
    cannon: { z: 14, axis: 'centre', shaft: 'cannon' }, minuteWheel: { z: 42, axis: 'minute', shaft: 'minute' },
    minutePinion: { z: 9, axis: 'minute', shaft: 'minute' }, hourWheel: { z: 36, axis: 'centre', shaft: 'hour' },
    setting: { z: 17, axis: 'setting', shaft: 'setting' },
  },
  meshes: [
    ['barrel', 'centrePinion'], ['centreWheel', 'thirdPinion'], ['thirdWheel', 'fourthPinion'], ['fourthWheel', 'escapePinion'],
    ['crownWheel', 'ratchet'], ['cannon', 'minuteWheel'], ['minutePinion', 'hourWheel'], ['minuteWheel', 'setting'],
  ],
  windingPinion: 14, slidingPinion: 10,
  escape: { teeth: 15, radius: 4.08, span: 2.5 }, rollerRadius: 1.085,
  beatsPerHour: 21600, liftAngle: 50 * DEG, reserveHours: 57, jewels: 17,
  spring: { arborR: 1.5, drumR: 7.05 },
  crown: ['wind', 'set'], setParts: ['jumper', 'cannon'],
  milestones: milestones('6', '12°'),
  // Order of ETA CT 7001.
  parts: [
    like('plate', { why: 'Bütün mekanizma 2,5 mm kalınlığa sığar, platinin en ince yeri bir kâğıt kadar kalır. Burada katmanlar görülebilsin diye yükseklikler biraz artırıldı.', brief: 'Bütün mekanizma 2,5 mm kalınlığa sığar. Platinin en ince yeri bir kâğıt kadar kalır.' }),
    like('windingPinion', { ref: '3' }),
    like('slidingPinion', { ref: '2' }),
    like('settingLever', { ref: '5', requires: ['plate'] }),
    like('stem', { ref: '4' }),
    like('yoke', { ref: '6' }),
    like('yokeSpring', { ref: '7' }),
    like('settingWheel', { ref: '8', why: 'Tepe çekildiğinde kayar pinyonla birleşir ve dakika çarkını doğrudan çevirir. 7001’de ara çark yoktur.' }),
    like('minuteWheel', { ref: '9' }),
    like('jumper', { ref: '10', requires: ['settingLever', 'yoke', 'yokeSpring', 'settingWheel', 'minuteWheel'], how: 'Plakayı ayar parçalarının üstüne kapatın ve iki vidasını sıkın.' }),
    like('escapeWheel', { ref: '11' }),
    like('thirdWheel', { ref: '13', why: 'Merkez çarkının hareketini 7,5 kat hızlandırıp saniye çarkına iletir.' }),
    like('fourthWheel', { ref: '12' }),
    like('centreWheel', { ref: '14' }),
    like('trainBridge', { ref: '15' }),
    like('barrel', { ref: '16', why: 'Zembereği içinde taşır. Çevresindeki ince dişler gücü merkez çarkına verir.' }),
    like('mainspring', { ref: '16', why: 'Saatin tek enerji kaynağıdır. İnce ve uzundur, tam kurulunca yaklaşık 57 saat yeter.' }),
    like('arbor', { ref: '16' }),
    like('barrelBridge', { ref: '17' }),
    like('crownWheel', { ref: '18', how: 'Halka biçimli çarkı tepeye yakın yuvaya oturtun.', why: 'Kurma pinyonundan aldığı hareketi cırcır çarkına verir. Ortası boştur, bir sonraki parçanın çevresinde döner.' }),
    { id: 'crownCore', ref: '19', name: 'Taç çarkı göbeği', en: 'Crown wheel core', side: 'back', group: 'Güç', requires: ['crownWheel'],
      how: 'Yuvarlak plakayı taç çarkının ortasına koyun, iki küçük vidasını sıkın.',
      why: 'Çarkı yerinde tutar ve ona yataklık eder. Tek büyük vida yerine iki alçak vida kullanmak yükseklik kazandırır.' },
    like('clickSpring', { ref: '21' }),
    like('click', { ref: '20' }),
    like('ratchet', { ref: '22', requires: ['crownCore', 'click'] }),
    like('pallet', { ref: '23' }),
    like('palletBridge', { ref: '24', how: 'Köprüyü kapatın ve küçük vidasını sıkın.' }),
    like('balance', { ref: '25', why: 'Saatin kalbidir. Spiral onu saniyede 6 kez aynı sürede geri getirir. 6497’den biraz daha hızlı vurur.' }),
    like('balanceBridge', { ref: '26' }),
    like('cannon', { ref: '27' }),
    like('hourWheel', { ref: '28' }),
    like('dial', { how: 'Kadranı, küçük saniye penceresi saat 6 yönüne gelecek şekilde yerleştirin.', why: 'Sade kadran, ince mekanizmanın karakterine uyar.' }),
    like('hourHand'), like('minuteHand'),
    like('secondHand', { how: 'Minik ibreyi saat 6 yönündeki mile takın.', why: 'Saniyede 6 adım atar.' }),
    like('crystal'), like('caseBack'),
  ],
};
