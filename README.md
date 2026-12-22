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
npm run test:rules    # erişim kuralları, yerel Firebase sunucusunda (Java 21+ ister)
npm run test:live     # gerçek Firebase istemcisi, yerel sunucuya karşı (Java ve Playwright ister)
npm run build         # dist/ klasörü
npm run build:single  # dist/index.html, tek dosya
```

Tarayıcı testleri Playwright ve açık bir `npm run dev:demo` ister. Bölümler (`a`, `b`, `c`, `film`, `phone`, `site`, `admin`) birbirinden bağımsızdır:

```bash
node scripts/e2e.cjs a                                        # 6497-1
node scripts/e2e.cjs c http://localhost:5173/ '' 2824-2       # başka bir mekanizma
node scripts/e2e.cjs film                                     # karşılama filmi ve kaydırma
node scripts/e2e.cjs phone                                    # telefon ve tablet, parmakla kullanım
node scripts/e2e.cjs site                                     # üyelik, yorum, puan
node scripts/e2e.cjs admin                                    # yönetici sayfası
```

`scripts/stills.cjs` ana sayfadaki resimleri 3D modellerden, `scripts/licenses.mjs` lisans listesini paketlerden yeniden üretir. `lab.html?c=7001` modeli istenen pozda gösterir, yalnızca geliştirme içindir.

## Yayına alma

Site kendiliğinden yayınlanmaz. Sayfalar GitHub Pages'te, hesaplar ve sayılar Firebase'in ücretsiz planında (Spark) durur. Bu plan kart istemez ve fatura çıkarmaz. Günlük sınır (50.000 okuma, 20.000 yazma) dolarsa listeler ertesi güne kadar açılmaz, atölye çalışmaya devam eder.

1. [Firebase konsolunda](https://console.firebase.google.com) yeni bir proje aç. Google Analytics gerekmez, planı Spark olarak bırak.
2. Authentication > Sign-in method altında yalnızca "Email/Password" seçeneğini aç.
3. Firestore Database > Create database: Standard, production mode, konum olarak Avrupa'da bir yer. Veritabanının adı `(default)` kalsın.
4. Firestore Database > Rules altına `firebase/firestore.rules` dosyasının tamamını yapıştır ve yayınla.
5. Project settings > General > Your apps altında bir web uygulaması ekle. Verdiği `apiKey` ve `projectId` değerlerini GitHub'da Settings > Secrets and variables > Actions > Variables altına `FIREBASE_API_KEY` ve `FIREBASE_PROJECT_ID` olarak yaz. İkisi de herkese açık değerlerdir, neyin yazılabileceğini kurallar belirler.
6. GitHub'da Settings > Pages altında kaynağı "GitHub Actions" yap ve Actions sekmesinden "Siteyi yayınla" işini başlat.

Bu değerler boşken atölye çalışır, üyelik bölümleri "yakında" der.

### Yönetici sayfası

Sitede kayıt ol, sonra adresin sonuna `#yonetici` ekle. Açılan pencere kimlik kodunu gösterir. Firestore'da `admins` adında bir koleksiyon aç, belge kimliği bu kod olan bir belge ekle ve sayfayı yenile. Bundan sonra hesap penceresinde "Yönetici sayfası" bağlantısı da çıkar.

Sayfa günlük, haftalık ve aylık kullanıcıları, toplam ziyareti, ilk kez gelenleri, yeni üyeleri ve her birinin önceki döneme göre artışını gösterir. Yorumlar buradan silinir, üyelerin yorum yazması buradan durdurulur. Sayım kimseyi tanımaz: tarayıcı yalnızca o gün, o hafta ve o ay ilk kez gelip gelmediğini bildirir. Sayılar yaklaşıktır, isteyen biri kendini birden çok kez saydırabilir.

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
- `src/site`: ana sayfa, hesap, yorumlar, puanlar ve sunucu bağlantısı. `panel.ts` yönetici sayfası, `stats.ts` onun hesapları, `chart.ts` grafikleridir.
- `firebase`: erişim kuralları ve testleri.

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
