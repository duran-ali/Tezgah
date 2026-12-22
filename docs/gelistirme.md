# Geliştirme ve yayına alma

## Çalıştırma

Node 24 ister.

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

Tarayıcı testleri Playwright ve açık bir `npm run dev:demo` ister. Bölümler (`a`, `b`, `c`, `welcome`, `poster`, `phone`, `site`, `admin`, `guard`) birbirinden bağımsızdır:

```bash
node scripts/e2e.cjs a                                        # 6497-1
node scripts/e2e.cjs c http://localhost:5173/ '' 2824-2       # başka bir mekanizma
node scripts/e2e.cjs welcome                                  # karşılama, genişletilmiş görünüm ve kaydırma
node scripts/e2e.cjs poster                                   # saat seçme ekranı: genişlet, kadran renkleri
node scripts/e2e.cjs phone                                    # telefon ve tablet, parmakla kullanım
node scripts/e2e.cjs site                                     # üyelik, yorum, puan
node scripts/e2e.cjs admin                                    # yönetici sayfası
node scripts/e2e.cjs guard                                    # bir kez bozulmuş şeyler
```

`scripts/stills.cjs` ana sayfadaki resimleri 3D modellerden, `scripts/licenses.mjs` lisans listesini paketlerden yeniden üretir. `lab.html?c=7001` modeli istenen pozda gösterir, yalnızca geliştirme içindir.

## Yapı

- `src/sim`: dişli oranları, eşapman, zemberek, montaj sırası. Ekrandan bağımsızdır.
- `src/sim/calibres`: her mekanizmanın verisi (eksenler, dişler, parça sırası, metinler). Yeni bir mekanizma buradan başlar.
- `src/geo`: dişli, köprü ve tornalanmış parça geometrisi.
- `src/render/layout.ts`: köprü biçimleri, yükseklikler ve kadran, mekanizma başına.
- `src/render/parts/gmt.ts` ve `thin.ts` 2893-2'nin, `chrono.ts`, `calendar.ts`, `counters.ts` ve `handset.ts` 7750'nin kendine özgü parçalarıdır. Yeni bir mekanizmanın puanı `src/site/points.ts` ile `firebase/firestore.rules` dosyalarına birlikte yazılır, bir test ikisini karşılaştırır.
- `src/render/explode.ts`: genişletilmiş görünüm. Parçaların sırası montaj sırasından, aralıkları modellerin ölçülerinden hesaplanır. `src/render/showcase.ts` ana sayfadaki saati ve kamerasını, `src/ui/bubble.ts` parçaya bağlı baloncuğu yönetir. Baloncuktaki yazı parçanın `brief` alanıdır, yoksa `why`.
- `src/render/fuse.ts`: birlikte hareket eden katı parçaları tek modelde toplar, ekran kartına giden çizim sayısını azaltır.
- `src/render/stage.ts`: ışık, kamera ve çizim. Hiçbir şey kıpırdamıyorsa çizmez. `wake()` görüntüyü yeniden çizdirir.
- `src/render/tones.ts`: kadran renkleri. Seçilen renge göre yazı, ibre ve 24 saat halkası da değişir. `Watch.repaint` yalnızca kadranı ve ibreleri yeniden kurar.
- `src/render/parts/bracelet.ts`: bütün saatlerin çelik bileziği. Saat tezgâhta tamamlanınca takılır ve yattığı yüzeye göre kıvrılır.
- `src/render`: malzemeler, ışık, parçaların 3D modelleri, yerleştirme animasyonları.
- `src/ui`: atölye ekranı, parça tepsisi, talimatlar, kumandalar.
- `src/site`: ana sayfa, hesap, yorumlar, puanlar ve sunucu bağlantısı. `panel.ts` yönetici sayfası, `stats.ts` onun hesapları, `chart.ts` grafikleridir.
- `firebase`: erişim kuralları ve testleri.

Bütün modeller kodla üretilir, dışarıdan model veya doku dosyası yoktur.

## Yayına alma

Site kendiliğinden yayınlanmaz. Sayfalar GitHub Pages'te, hesaplar ve sayılar Firebase'in ücretsiz planında (Spark) durur. Bu plan kart istemez ve fatura çıkarmaz. Günlük sınır (50.000 okuma, 20.000 yazma) dolarsa giriş ve listeler ertesi güne kadar açılmaz, atölye çalışmaya devam eder ve biten mekanizmalar tarayıcıda bekler.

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
