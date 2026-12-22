import type { AxisName, CalibreSpec } from '../calibre';
import type { Vec2 } from '../constants';
import { AXES_6497 as A, c6497 } from './c6497';
import { BASE, like } from './texts';

/**
 * ETA/Unitas 6498-1 ("savonnette"). Measured on ETA CT 6498-1 (2016): the going train and escapement are those of the
 * 6497-1 turned by a quarter about the centre, while the barrel, winding and setting works are its mirror image.
 */
const turn = ([x, y]: Vec2): Vec2 => [y, -x];
const flip = ([x, y]: Vec2): Vec2 => [-x, y];
const axes: Partial<Record<AxisName, Vec2>> = {
  centre: A.centre,
  third: turn(A.third), fourth: turn(A.fourth), escape: turn(A.escape), pallet: turn(A.pallet), balance: turn(A.balance),
  barrel: flip(A.barrel), crownWheel: A.crownWheel, click: flip(A.click), minute: flip(A.minute), intermediate: flip(A.intermediate),
  setting: A.setting, settingLever: flip(A.settingLever), yoke: flip(A.yoke),
};

export const c6498: CalibreSpec = {
  ...c6497,
  id: '6498-1',
  tagline: '6497’nin avcı kasalı sürümü. Parçalar aynı, yerleşim farklıdır: küçük saniye 6 yönündedir.',
  axes,
  parts: BASE.map((p) => {
    switch (p.id) {
      case 'plate': return like('plate', { how: 'Platini boş kasanın içine, kurma mili yuvası saat 3 yönündeki deliğe gelecek şekilde yerleştirin.', why: '6497 ile aynı çarkları taşır ama yatakların yeri başkadır. Çark dizisi merkez çevresinde çeyrek tur dönmüştür, saniye bu yüzden 6 yönüne gelir.', brief: 'Çark dizisi 6497’ye göre çeyrek tur dönmüştür, küçük saniye bu yüzden 6 yönündedir.' });
      case 'fourthWheel': return like('fourthWheel', { why: 'Dakikada tam bir tur atar. 6498’de mili tepeye dik açıdadır, küçük saniye ibresi 6 yönünde çıkar.' });
      case 'dial': return like('dial', { how: 'Kadranı, küçük saniye penceresi saat 6 yönüne gelecek şekilde yerleştirin.', why: '6498 bir “savonnette” mekanizmasıdır. Kapaklı avcı cep saatlerinde tepe 3 yönünde, küçük saniye 6 yönünde dururdu.' });
      case 'secondHand': return like('secondHand', { how: 'Minik ibreyi saat 6 yönündeki mile takın.' });
      default: return p;
    }
  }),
};
