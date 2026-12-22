# Saat Atölyesi

Boş bir kasadan başlayıp gerçek bir mekanik saat mekanizmasını parça parça kurduğun, sonra kurup çalıştırdığın 3D simülasyon.

| Mekanizma | Tür | Çap | Vuruş/saat | Güç | Adım | Öne çıkan |
|---|---|---|---|---|---|---|
| ETA/Unitas 6497-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 9 yönünde |
| ETA/Unitas 6498-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 6 yönünde |
| ETA/Peseux 7001 | Elle kurmalı | 23,3 mm | 21.600 | 57 sa | 36 | 2,5 mm incelik |
| ETA 2824-2 | Otomatik | 25,6 mm | 28.800 | 42 sa | 50 | Rotor, tarih, saniye durdurma |

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # hareket ve geometri testleri
npm run build    # dist/index.html, tek dosya
```

Tarayıcı testi üç bağımsız bölümdür (`a`, `b`, `c`) ve açık bir `npm run dev` ile Playwright ister:

```bash
node scripts/e2e.cjs a                                        # 6497-1
node scripts/e2e.cjs c http://localhost:5173/ '' 2824-2       # başka bir mekanizma
```

`lab.html?c=7001` yalnızca geliştirme içindir: modeli istenen pozda gösterir.

## Yapı

- `src/sim`: dişli oranları, eşapman, zemberek, montaj sırası. Ekrandan bağımsızdır.
- `src/sim/calibres`: her mekanizmanın verisi (eksenler, dişler, parça sırası, metinler). Yeni bir mekanizma buradan başlar.
- `src/geo`: dişli, köprü ve tornalanmış parça geometrisi.
- `src/render/layout.ts`: köprü biçimleri, yükseklikler ve kadran, mekanizma başına.
- `src/render`: malzemeler, ışık, parçaların 3D modelleri, yerleştirme animasyonları.
- `src/ui`: menü, parça tepsisi, talimatlar, kumandalar.

Bütün modeller kodla üretilir, dışarıdan model veya doku dosyası yoktur.

## Neler gerçek, neler basitleştirildi

Çap, taş sayısı, vuruş hızı, kaldırma açısı, güç rezervi, montaj sırası ve parça numaraları ETA'nın teknik belgelerinden alındı. Eksen yerlerini ve diş sayılarını bu belgelerdeki çizimlerden ölçtük: [6498-1](https://patrimoine.bourgognefranchecomte.fr/documents/ETA_6498-1.pdf), [7001](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/2157), [2824-2](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/1883/), 6497-1 (2014) ve [watchmaking.io](https://watchmaking.io). Çizimlerin kendisi depoda yoktur, telif hakkı ETA'nındır.

Basitleştirilenler:

- Bütün mekanizmalar ekranda aynı boyda görünür. Gerçek çaplar yukarıdaki tablodadır.
- Köprü biçimleri ve parça yükseklikleri yaklaşıktır. 7001'in katmanları görülebilsin diye gerçeğinden kalındır.
- Kurma pinyonu ile kayar pinyonun diş sayılarını biz seçtik.
- 7001'de pinyonların yaprak sayısı çizimden okunmuyor. Tam 21.600 vuruş veren sayıları seçtik.
- 2824-2'nin çizimindeki saniye çarkı 90 diş gösteriyor, bu sayı 28.800 vuruşu vermiyor. 7 yapraklı pinyonla 84 diş kullandık. Tarih ara çarkının dişlerini de saat çarkına uyması için 22 ve 11 yaptık.
- 2824-2'nin otomatik düzeneği gerçekte ayrı bir blok olarak ters kurulur. Burada saatin üzerinde, alttan üste doğru kurulur.
- Mekanizma baştan kasanın içinde kurulur. Gerçekte tutucuda kurulur, kasaya en son girer.
- Yağlama ve ayar (regülasyon) adımları yok.
