# Saat Atölyesi

Boş bir kasadan başlayıp gerçek bir mekanik saat mekanizmasını parça parça kurduğun, sonra kurup çalıştırdığın 3D simülasyon.

| Mekanizma | Tür | Çap | Vuruş/saat | Güç | Adım | Öne çıkan |
|---|---|---|---|---|---|---|
| ETA/Unitas 6497-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 9 yönünde |
| ETA/Unitas 6498-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 6 yönünde |
| ETA/Peseux 7001 | Elle kurmalı | 23,3 mm | 21.600 | 57 sa | 36 | 2,5 mm incelik |
| ETA 2824-2 | Otomatik | 25,6 mm | 28.800 | 42 sa | 50 | Rotor, tarih, saniye durdurma |

Ana sayfa bir karşılama filmiyle açılır: çelik bilezikli bir 2824-2 kendi ekseninde döner, kamera kadrandan cam arka kapağın altındaki çalışan mekanizmaya kadar ayrıntılara yaklaşıp uzaklaşır. Aşağı kaydırınca film durur ve mekanizmalara geçilir, yukarı dönünce kaldığı yerden sürer. Açıklama yazıları yalnızca ilk iki turda görünür.

Her mekanizma puan kazandırır. Hesap açanlar puanlarını saklar, listeye girer ve yorum yazar.

## Çalıştırma

```bash
npm install
npm run dev           # http://localhost:5173
npm run dev:demo      # hesap ve yorumlar yalnızca tarayıcıda, sunucu gerekmez
npm test              # hareket, geometri, puan ve oturum testleri
npm run test:sql      # veritabanı kuralları (yerel postgresql 15+ ister)
npm run build         # dist/ klasörü
npm run build:single  # dist/index.html, tek dosya
```

Tarayıcı testleri Playwright ve açık bir `npm run dev:demo` ister. Bölümler (`a`, `b`, `c`, `film`, `phone`, `site`) birbirinden bağımsızdır:

```bash
node scripts/e2e.cjs a                                        # 6497-1
node scripts/e2e.cjs c http://localhost:5173/ '' 2824-2       # başka bir mekanizma
node scripts/e2e.cjs film                                     # karşılama filmi ve kaydırma
node scripts/e2e.cjs phone                                    # telefon ve tablet, parmakla kullanım
node scripts/e2e.cjs site                                     # üyelik, yorum, puan
```

`scripts/live.cjs` gerçek Supabase istemcisini hazır yanıtlarla sınar. `scripts/stills.cjs` ana sayfadaki resimleri 3D modellerden yeniden üretir. `lab.html?c=7001` modeli istenen pozda gösterir, yalnızca geliştirme içindir.

## Yayına alma

Site kendiliğinden yayınlanmaz. Sırasıyla:

1. Boş bir Supabase projesinde `supabase/migrations` altındaki SQL'i çalıştır.
2. Supabase'de Authentication > URL Configuration altında site adresini gir: `https://duran-ali.github.io/WatchMaker/`.
3. Onay ve şifre e-postaları için kendi SMTP hizmetini bağla. Supabase'in deneme e-postaları çok sınırlıdır.
4. GitHub'da Settings > Secrets and variables > Actions > Variables altına `SUPABASE_URL` ve `SUPABASE_PUBLISHABLE_KEY` ekle. İkisi de herkese açık değerlerdir. `secret` anahtarı hiçbir yere yazma.
5. Settings > Pages altında kaynağı "GitHub Actions" yap ve Actions sekmesinden "Siteyi yayınla" işini başlat.

Bu değerler boşken atölye çalışır, üyelik bölümleri "yakında" der. Yorumları yönetmek için kendi satırında `profiles.is_admin` değerini `true` yap.

## Lisans

[MIT](LICENSE). Kodu ve modelleri kullanabilir, değiştirebilir ve dağıtabilirsin, yeter ki telif notunu koru. Sitenin kullandığı açık kaynak paketlerin lisansları `public/licenses.txt` dosyasındadır.

ETA ve Peseux adları sahiplerinindir. Bu proje onlarla bağlantılı değildir.

## Yapı

- `src/sim`: dişli oranları, eşapman, zemberek, montaj sırası. Ekrandan bağımsızdır.
- `src/sim/calibres`: her mekanizmanın verisi (eksenler, dişler, parça sırası, metinler). Yeni bir mekanizma buradan başlar.
- `src/geo`: dişli, köprü ve tornalanmış parça geometrisi.
- `src/render/layout.ts`: köprü biçimleri, yükseklikler ve kadran, mekanizma başına.
- `src/render/film.ts`: karşılama filmi. Süre, açı, uzaklık ve bakılan parça `KEYS` listesinde, yazılar `DETAILS` listesindedir.
- `src/render/openwork.ts`: filmdeki saatin oyulmuş köprüleri. `src/render/parts/bracelet.ts`: bütün saatlerin çelik bileziği. Saat tezgâhta tamamlanınca takılır ve yattığı yüzeye göre kıvrılır.
- `src/render`: malzemeler, ışık, parçaların 3D modelleri, yerleştirme animasyonları.
- `src/ui`: atölye ekranı, parça tepsisi, talimatlar, kumandalar.
- `src/site`: ana sayfa, hesap, yorumlar, puanlar ve sunucu bağlantısı.
- `supabase`: tablolar, erişim kuralları ve testleri.

Bütün modeller kodla üretilir, dışarıdan model veya doku dosyası yoktur.

## Neler gerçek, neler basitleştirildi

Çap, taş sayısı, vuruş hızı, kaldırma açısı, güç rezervi, montaj sırası ve parça numaraları ETA'nın teknik belgelerinden alındı. Eksen yerlerini ve diş sayılarını bu belgelerdeki çizimlerden ölçtük: [6498-1](https://patrimoine.bourgognefranchecomte.fr/documents/ETA_6498-1.pdf), [7001](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/2157), [2824-2](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/1883/), 6497-1 (2014) ve [watchmaking.io](https://watchmaking.io). Çizimlerin kendisi depoda yoktur, telif hakkı ETA'nındır.

Puanı sunucu belirler ve her mekanizmayı bir kez sayar. Montajın gerçekten yapıldığını sunucu göremez: tarayıcıyı kurcalayan biri en fazla kendine 800 puan yazdırabilir.

Basitleştirilenler:

- Karşılamadaki 2824-2'nin köprüleri içi görünsün diye oyulmuştur. Dişliler ve çalışma düzeni aynıdır. Kasa, kadran ve bilezik bizim çizimimizdir, bir markanın modelini göstermez.
- Bütün mekanizmalar ekranda aynı boyda görünür. Gerçek çaplar yukarıdaki tablodadır.
- Köprü biçimleri ve parça yükseklikleri yaklaşıktır. 7001'in katmanları görülebilsin diye gerçeğinden kalındır.
- Kurma pinyonu ile kayar pinyonun diş sayılarını biz seçtik.
- 7001'de pinyonların yaprak sayısı çizimden okunmuyor. Tam 21.600 vuruş veren sayıları seçtik.
- 2824-2'nin çizimindeki saniye çarkı 90 diş gösteriyor, bu sayı 28.800 vuruşu vermiyor. 7 yapraklı pinyonla 84 diş kullandık. Tarih ara çarkının dişlerini de saat çarkına uyması için 22 ve 11 yaptık.
- 2824-2'nin otomatik düzeneği gerçekte ayrı bir blok olarak ters kurulur. Burada saatin üzerinde, alttan üste doğru kurulur.
- Mekanizma baştan kasanın içinde kurulur. Gerçekte tutucuda kurulur, kasaya en son girer.
- Yağlama ve ayar (regülasyon) adımları yok.
