# Saat Atölyesi

Boş bir kasadan başlayıp ETA/Unitas 6497-1 mekanizmasını 36 adımda kurduğun, sonra kurup çalıştırdığın 3D saat yapım simülasyonu.

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # hareket ve geometri testleri
npm run build    # dist/index.html, tek dosya
```

Tarayıcı testi üç bağımsız bölümdür (`a`, `b`, `c`) ve açık bir `npm run dev` ile Playwright ister:

```bash
node scripts/e2e.cjs a
```

`lab.html` yalnızca geliştirme içindir: modeli istenen pozda gösterir.

## Yapı

- `src/sim`: dişli oranları, eşapman, zemberek, montaj sırası. Ekrandan bağımsızdır.
- `src/geo`: dişli, köprü ve tornalanmış parça geometrisi.
- `src/render`: malzemeler, ışık, parçaların 3D modelleri, yerleştirme animasyonları.
- `src/ui`: menü, parça tepsisi, talimatlar, kumandalar.

Bütün modeller kodla üretilir, dışarıdan model veya doku dosyası yoktur.

## Neler gerçek, neler basitleştirildi

Gerçek ölçüler: çap 36,60 mm, 17 taş, 18.000 vuruş/saat, 44° kaldırma açısı, 46 saat güç rezervi ve zemberek kovanından eşapmana kadar diş sayıları. Kaynaklar: ETA'nın 6497-1 teknik belgesi (2014) ve [watchmaking.io](https://watchmaking.io).

Basitleştirilenler:

- Köprü biçimleri ve parça yükseklikleri yaklaşıktır.
- Kurma pinyonu (14 diş) ile kayar pinyonun (10 diş) diş sayılarını biz seçtik.
- Mekanizma baştan kasanın içinde kurulur. Gerçekte tutucuda kurulur, kasaya en son girer.
- Yağlama ve ayar (regülasyon) adımları yok.
