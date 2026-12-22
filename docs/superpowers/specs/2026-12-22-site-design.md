# Site tasarımı

> Tarihsel tasarım notu. Güncel durum için README.md ve docs/gelistirme.md dosyalarına bak.

**Amaç.** Atölyeyi tanıtan, puan, üyelik ve yorum bölümleri olan bir ana sayfa. Yayın GitHub Pages üzerinden, yalnızca sahibinin onayıyla.

## İncelenenler (22.12.2026)

| Kaynak | Görülen | Bizdeki karşılığı |
|---|---|---|
| alange-soehne.com | Koyu zeminde kadraja sığmayan tek saat. Katalogda aynı açı, aynı boy, üstte yalın referans numarası | Ad yerine numara. Dört saat aynı pozda |
| jaeger-lecoultre.com | Tam ekran yakın çekim, sol altta kısa başlık ve tek düğme | Metin sol altta, tek ana düğme |
| grand-seiko.com | Her koleksiyonun kendi zemini var, mekanizma makro çekimle anlatılıyor | Mekanizma başına zemin rengi, makro kare |
| patek.com | Siyah beyaz "Generations" kareleri, az metin | Sayfanın geri kalanı sade ve beyaz |
| nomos-glashuette.com | Beyaz sayfa, ince yazı, "en küçük parçalar başrolde" | Makro bölüm |
| Rolex afişi, Herbert Leupin, 1959 (galerie123.com) ve 1950'ler (antikbar.co.uk) | Düz zemin, tek büyük nesne, tek kelime | Afişin kendisi |

rolex.com, vacheron-constantin.com, iwc.com, omegawatches.com ve breguet.com otomatik erişime kapalıydı, incelenmedi. Reklam filmlerini izleyemedik, yalnızca haklarında yazılanları okuduk (Omega Co-Axial animasyonu, JLC "Celestial").

## Kararlar

- **Karşılama filmi:** İlk ekran, koyu kırmızı zeminde dik duran bir saat. 50 saniyede bir tur döner, hiç durmaz, yalnızca yakın çekimlerde yavaşlar. Sıra: kadran ve tarih, rotor, balans, zemberek, tepe. Her yakın çekimde parçanın adı ve ne yaptığı yazar, ama yalnızca ilk iki turda: aynı yazıyı tekrar tekrar görmek sıkar. Saat ziyaretçinin saatini gösterir.
- **Neden gerçek bir marka değil:** Logo ve adlar marka, kasa ve bilezik biçimleri tasarım hakkıyla korunabilir. Mekanizma düzeni gerçek, dış görünüş bizim.
- **Hareket:** Durdurma düğmesi yok. Bir kaydırma mekanizmalara götürür ve filmi durdurur, geri dönünce film kaldığı yerden sürer. Kaydırma her zaman serbesttir. İki ekranın arasında biten hareketi sayfa aynı yönde tamamlar, geri çekmez. Azaltılmış hareket isteyen ziyaretçide durmuş açılır. Tek WebGL tuvali var: ziyaretçi kaydırınca afişe geçer, eski yerinde son karesi kalır.
- **Afiş:** Her mekanizma düz renkli bir afiş. Saat canlı 3D modeldir ve ziyaretçinin saatini gösterir. Zemin kadrana göre seçildi: lacivert kadran hardal, beyaz mine kırmızı, gümüş petrol, siyah kadran soluk mavi. Aynı renk atölyede vurgu olur.
- **Yazı:** Tek aile, Archivo. Büyük yazılar dar ve kalın, metin normal genişlikte.
- **Kadran:** Yalnızca teknik bilgi, İngilizce: 17 JEWELS, AUTOMATIC. Marka adı yok.
- **Puan:** 100, 100, 150, 250. Her parça elle yerleştirildiyse 50 daha. Unvanlar: Çırak 0, Kalfa 100, Usta 400, Başusta 800.
- **Sunucu:** Firebase, ücretsiz Spark planı. Supabase'in ücretsiz proje hakkı doluydu. Firebase kart istemez, şifre postalarını kendisi gönderir ve yerel sunucusuyla uçtan uca sınanabilir. Sunucuda kod yoktur: tarayıcı yazar, `firebase/firestore.rules` her yazmayı denetler. Puan, ad, yorum aralığı ve ziyaret artışı kurallarda yeniden hesaplanır.
- **Ziyaret sayımı:** Gün başına bir toplam. Tarayıcı o gün, hafta ve ay ilk kez mi geldiğini kendi bildirir. Böylece kişiler, kimlik saklamadan haftalık ve aylık da bir kez sayılır. Sayfada gösterilmez.
- **Yönetici sayfası:** `#yonetici`. Özet, yorumlar, üyeler. Tek ölçü seçilir, üstte sayısı, altta bir önceki döneme göre değişimi durur. Bitmemiş dönem açık renktir ve karşılaştırmaya girmez, yoksa her pazartesi düşüş görünürdü. Artış mavi, azalış kırmızı: renk körlüğünde de ayrılır.
