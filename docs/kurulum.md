# Kurulum ve yayına alma

## Çalıştırma

Node 24 gereklidir.

```bash
npm install
npm run dev           # http://localhost:5173
npm run dev:demo      # hesap ve yorumlar yalnızca tarayıcıda, sunucu gerekmez
npm test              # hareket, geometri, puan ve oturum testleri
npm run test:rules    # erişim kuralları, yerel Firebase sunucusunda (Java 21+ gerekir)
npm run test:live     # gerçek Firebase istemcisi, yerel sunucuya karşı (Java ve Playwright gerekir)
npm run build         # dist/ klasörü
npm run build:single  # dist/index.html, tek dosya
```

Tarayıcı testleri için Playwright ve çalışan bir `npm run dev:demo` gerekir. Bölümler (`a`, `b`, `c`, `welcome`, `poster`, `phone`, `site`, `admin`, `guard`) birbirinden bağımsızdır:

```bash
node scripts/e2e.cjs a                                        # 6497-1
node scripts/e2e.cjs c http://localhost:5173/ '' 2824-2       # başka bir mekanizma
node scripts/e2e.cjs welcome                                  # karşılama, genişletilmiş görünüm ve kaydırma
node scripts/e2e.cjs poster                                   # saat seçme ekranı: genişlet, kadran renkleri
node scripts/e2e.cjs phone                                    # telefon ve tablet, parmakla kullanım
node scripts/e2e.cjs site                                     # üyelik, yorum, puan
node scripts/e2e.cjs admin                                    # yönetici sayfası
node scripts/e2e.cjs guard                                    # daha önce düzeltilmiş hatalar
```

`scripts/licenses.mjs` lisans listesini paketlerden yeniden üretir.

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

Bütün modeller kodla üretilir, dışarıdan alınmış model ya da doku dosyası bulunmaz.

## Yayına alma

`main` dalı her değiştiğinde testler çalışır ve geçerse site kendiliğinden yayınlanır. Sayfalar GitHub Pages'te, hesaplar ve sayılar Firebase'in ücretsiz planında (Spark) durur. Bu plan için kart bilgisi gerekmez ve fatura oluşmaz. Günlük sınır (50.000 okuma, 20.000 yazma) dolarsa giriş ve listeler ertesi güne kadar açılmaz, atölye çalışmaya devam eder ve biten mekanizmalar tarayıcıda bekler.

1. [Firebase konsolunda](https://console.firebase.google.com) yeni bir proje oluşturulur. Google Analytics gerekmez, plan Spark olarak bırakılır.
2. Authentication > Sign-in method altında yalnızca "Email/Password" seçeneği açılır.
3. Firestore Database > Create database: Standard, production mode, konum olarak Avrupa seçilir. Veritabanının adı `(default)` olarak bırakılır.
4. Firestore Database > Rules altına `firebase/firestore.rules` dosyasının tamamı yapıştırılır ve yayınlanır.
5. Project settings > General > Your apps altında bir web uygulaması eklenir. Oluşan `apiKey` ve `projectId` değerleri GitHub'da Settings > Secrets and variables > Actions > Variables altına `FIREBASE_API_KEY` ve `FIREBASE_PROJECT_ID` adlarıyla kaydedilir. Bu iki değer herkese açıktır, yetkiler erişim kurallarıyla belirlenir.
6. GitHub'da Settings > Pages altında kaynak "GitHub Actions" olarak seçilir. Değişkenler eklendikten sonra Actions sekmesinden "Siteyi yayınla" işi bir kez elle başlatılır.

Bu değerler girilmediğinde atölye çalışmaya devam eder, üyelik bölümlerinde hizmetin yakında açılacağı belirtilir.

### Yönetici sayfası

Yönetici olacak kişi siteye kaydolur ve adresin sonuna `#yonetici` ekler. Açılan pencerede kimlik kodu görüntülenir. Firestore'da `admins` adında bir koleksiyon oluşturulur, belge kimliği bu kod olan bir belge eklenir ve sayfa yenilenir. Bu adımdan sonra hesap penceresinde "Yönetici sayfası" bağlantısı görünür.

Sayfa günlük, haftalık ve aylık kullanıcıları, toplam ziyareti, ilk kez gelenleri, yeni üyeleri ve her birinin önceki döneme göre artışını gösterir. Yorumlar buradan silinir, üyelerin yorum yazması buradan durdurulur. Sayımda kimlik bilgisi tutulmaz: tarayıcı yalnızca o gün, o hafta ve o ay ilk kez gelip gelmediğini bildirir. Sayılar yaklaşıktır, aynı kişi birden çok kez sayılabilir.
