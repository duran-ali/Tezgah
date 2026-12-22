# Saat Atölyesi

Boş bir kasadan başlayıp gerçek bir mekanik saat mekanizmasını parça parça kurduğun, sonra kurup çalıştırdığın 3D simülasyon.

| Mekanizma | Tür | Çap | Vuruş/saat | Güç | Adım | Öne çıkan |
|---|---|---|---|---|---|---|
| ETA/Unitas 6497-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 9 yönünde |
| ETA/Unitas 6498-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 6 yönünde |
| ETA/Peseux 7001 | Elle kurmalı | 23,3 mm | 21.600 | 57 sa | 36 | 2,5 mm incelik |
| ETA 2824-2 | Otomatik | 25,6 mm | 28.800 | 42 sa | 50 | Rotor, tarih, saniye durdurma |
| ETA 2893-2 | Otomatik | 25,6 mm | 28.800 | 42 sa | 62 | İkinci saat dilimi (GMT) |
| ETA 7750 | Otomatik | 30 mm | 28.800 | 48 sa | 79 | Kronograf, gün ve tarih |

Ana sayfa her girişte altı saatten başka biriyle açılır. Saat parçalarına ayrılır, parçalar havada sökülme sırasıyla dizilir, çarklar çalışmaya ve saat yavaşça dönmeye devam eder. Dokununca dönüş durur, bırakınca birkaç saniye sonra sürer. Sürükleyerek her yönden bakabilir, bir parçaya dokunup adını ve görevini okuyabilirsin. Yaklaşınca “Kaydır” ile görüntüyü taşıyabilirsin, telefonda iki parmak da aynı işi görür. “Topla” saati yeniden birleştirir ve ilk durumuna getirir. Aynı görünüm saat seçme ekranında ve atölyede de “Genişlet” düğmesiyle açılır. Saat seçme ekranında her saatin kadranı için yedi renkten birini seçebilirsin. Seçimin tarayıcında saklanır, saat atölyede de o renkle durur.

2893-2'de tepenin orta kademesi bir yöne çevrilince tarihi, öbür yöne çevrilince 24 saat ibresini ilerletir. 7750'de kronografı başlatır, durdurur ve sıfırlarsın, kamın, çekicin ve salınan pinyonun hareketini arka camdan izlersin.

Her mekanizma puan kazandırır. Hesap açanlar puanlarını saklar, listeye girer ve yorum yazar.

## Neler gerçek, neler basitleştirildi

Çap, taş sayısı, vuruş hızı, kaldırma açısı, güç rezervi, montaj sırası ve parça numaraları ETA'nın teknik belgelerinden alındı. Eksen yerlerini ve diş sayılarını bu belgelerdeki çizimlerden ölçtük: [6498-1](https://patrimoine.bourgognefranchecomte.fr/documents/ETA_6498-1.pdf), [7001](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/2157), [2824-2](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/1883/), [2893-2](https://cousinsuk.com/PDF/categories/3726_eta%202893.2%20technical%20sheets.pdf), [7750](https://www.cousinsuk.com/pdf/products/9880_eta7750_2022.pdf), 6497-1 (2014) ve [watchmaking.io](https://watchmaking.io). Çizimlerin kendisi depoda yoktur, telif hakkı ETA'nındır.

Basitleştirilenler:

- Genişletilmiş görünümde parçaların aralıkları gerçek değildir, yalnızca birbirini kapatmasınlar diye açılmıştır. Çok parçalı saatlerde aralıklar biraz daha dardır. Çarklar orada birbirine değmeden döner.
- Kasa, kadran ve bilezik bizim çizimimizdir, bir markanın modelini göstermez.
- Bütün mekanizmalar ekranda aynı boyda görünür. Gerçek çaplar yukarıdaki tablodadır.
- Köprü biçimleri ve parça yükseklikleri yaklaşıktır. 7001'in katmanları görülebilsin diye gerçeğinden kalındır.
- Kurma pinyonu ile kayar pinyonun diş sayılarını biz seçtik.
- 7001'de pinyonların yaprak sayısı çizimden okunmuyor. Tam 21.600 vuruş veren sayıları seçtik.
- 2824-2'nin çizimindeki saniye çarkı 90 diş gösteriyor, bu sayı 28.800 vuruşu vermiyor. 7 yapraklı pinyonla 84 diş kullandık. Tarih ara çarkının dişlerini de saat çarkına uyması için 22 ve 11 yaptık.
- 2824-2'nin otomatik düzeneği gerçekte ayrı bir blok olarak ters kurulur. Burada saatin üzerinde, alttan üste doğru kurulur.
- 2893-2'nin çiziminde yalnızca kaçış çarkının, tarih halkasının ve saat yıldızının dişleri sayılabiliyor. Öbür diş sayılarını ölçülen çaplara uyacak ve tam 28.800 vuruş verecek şekilde seçtik. Kurma ve indirgeme çarkları birbirine otursun diye en çok 0,5 mm kaydırıldı.
- 2893-2'de tarih, gerçekte yapılmaması gereken gece yarısı civarında da tepeden ayarlanabilir.
- 7750'de kovanın ve kurma çarkının yeri yaklaşık 0,3 mm, tarih çarkınınki yaklaşık 1 mm kaydırıldı. Saat sayacının ince yayı esnemez, düğmeler kasa duvarının içinde kollara değmeden durur.
- Mekanizma baştan kasanın içinde kurulur. Gerçekte tutucuda kurulur, kasaya en son girer.
- Yağlama ve ayar (regülasyon) adımları yok.

## Lisans

[MIT](LICENSE). Kodu ve modelleri kullanabilir, değiştirebilir ve dağıtabilirsin, yeter ki telif notunu koru. Sitenin kullandığı açık kaynak paketlerin lisansları `public/licenses.txt` dosyasındadır.

ETA ve Peseux adları sahiplerinindir. Bu proje onlarla bağlantılı değildir.
