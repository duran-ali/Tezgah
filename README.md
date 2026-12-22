# Tezgâh

Gerçek mekanik saat mekanizmalarının boş bir kasadan başlanarak parça parça monte edildiği, ardından kurulup çalıştırıldığı 3D simülasyon.

Site: https://duran-ali.github.io/Tezgah/

| Mekanizma | Tür | Çap | Vuruş/saat | Güç | Adım | Öne çıkan |
|---|---|---|---|---|---|---|
| ETA/Unitas 6497-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 9 yönünde |
| ETA/Unitas 6498-1 | Elle kurmalı | 36,6 mm | 18.000 | 46 sa | 36 | Küçük saniye 6 yönünde |
| ETA/Peseux 7001 | Elle kurmalı | 23,3 mm | 21.600 | 57 sa | 36 | 2,5 mm incelik |
| ETA 2824-2 | Otomatik | 25,6 mm | 28.800 | 42 sa | 50 | Rotor, tarih, saniye durdurma |
| ETA 2893-2 | Otomatik | 25,6 mm | 28.800 | 42 sa | 62 | İkinci saat dilimi (GMT) |
| ETA 7750 | Otomatik | 30 mm | 28.800 | 48 sa | 79 | Kronograf, gün ve tarih |

## Özellikler

- **Karşılama ekranı:** Her girişte altı saatten biri parçalarına ayrılmış hâlde, çalışırken gösterilir. Görüntü her yöne çevrilebilir, yaklaştırılabilir ve kaydırılabilir. Bir parçaya dokunulduğunda adı ve görevi açılır.
- **Montaj:** Parçalar gerçek montaj sırasıyla yerleştirilir. Eksik parçanın etkisi mekanizmada doğrudan görülür.
- **Genişletilmiş görünüm:** Saat seçme ekranında ve atölyede “Genişlet” düğmesiyle açılır, “Topla” düğmesiyle saat ilk durumuna döner.
- **Kadran renkleri:** Her saat için yedi renk sunulur. Yapılan seçim tarayıcıda saklanır.
- **Mekanizmaya özgü işlevler:** 2893-2'de tepenin orta kademesi tarihi ve 24 saat ibresini ayarlar. 7750'de kronograf başlatılır, durdurulur ve sıfırlanır. İlgili parçaların hareketi arka camdan izlenebilir.
- **Puanlar ve üyelik:** Tamamlanan her mekanizma puan kazandırır. Üyelerin puanları saklanır ve listede gösterilir, üyeler yorum yazabilir.

## Teknik doğruluk ve basitleştirmeler

Çap, taş sayısı, vuruş hızı, kaldırma açısı, güç rezervi, montaj sırası ve parça numaraları ETA'nın teknik belgelerinden alınmıştır. Eksen yerleri ve diş sayıları bu belgelerdeki çizimlerden ölçülmüştür: [6498-1](https://patrimoine.bourgognefranchecomte.fr/documents/ETA_6498-1.pdf), [7001](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/2157), [2824-2](https://shopb2b.eta.ch/technicaldocuments/index/pdf/id/1883/), [2893-2](https://cousinsuk.com/PDF/categories/3726_eta%202893.2%20technical%20sheets.pdf), [7750](https://www.cousinsuk.com/pdf/products/9880_eta7750_2022.pdf), 6497-1 (2014) ve [watchmaking.io](https://watchmaking.io). Çizimler depoda yer almaz, telif hakkı ETA'ya aittir.

Basitleştirilenler:

- Genişletilmiş görünümde parçaların aralıkları gerçek değildir, yalnızca birbirini kapatmamaları için artırılmıştır. Çok parçalı saatlerde aralıklar biraz daha dardır. Bu görünümde çarklar birbirine değmeden döner.
- Kasa, kadran ve bilezik özgün tasarımdır, herhangi bir markanın modelini temsil etmez.
- Bütün mekanizmalar ekranda aynı boyda görünür. Gerçek çaplar yukarıdaki tablodadır.
- Köprü biçimleri ve parça yükseklikleri yaklaşıktır. 7001'in katmanları görülebilsin diye gerçeğinden kalındır.
- Kurma pinyonu ile kayar pinyonun diş sayıları bu proje için belirlenmiştir.
- 7001'de pinyonların yaprak sayısı çizimden okunamamaktadır. Tam 21.600 vuruş veren sayılar kullanılmıştır.
- 2824-2'nin çizimindeki saniye çarkı 90 diş göstermektedir ancak bu sayı 28.800 vuruşu vermez. Bu nedenle 7 yapraklı pinyonla 84 diş kullanılmıştır. Tarih ara çarkının dişleri, saat çarkına uyması için 22 ve 11 olarak belirlenmiştir.
- 2824-2'nin otomatik düzeneği gerçekte ayrı bir blok olarak ters kurulur. Burada saatin üzerinde, alttan üste doğru kurulur.
- 2893-2'nin çiziminde yalnızca kaçış çarkının, tarih halkasının ve saat yıldızının dişleri sayılabilmektedir. Diğer diş sayıları ölçülen çaplara uyacak ve tam 28.800 vuruş verecek şekilde belirlenmiştir. Kurma ve indirgeme çarkları birbirine oturmaları için en çok 0,5 mm kaydırılmıştır.
- 2893-2'de tarih, gerçekte yapılmaması gereken gece yarısı civarında da tepeden ayarlanabilir.
- 7750'de kovanın ve kurma çarkının yeri yaklaşık 0,3 mm, tarih çarkınınki yaklaşık 1 mm kaydırılmıştır. Saat sayacının ince yayı esnemez, düğmeler kasa duvarının içinde kollara değmeden durur.
- Mekanizma baştan kasanın içinde kurulur. Gerçekte tutucuda kurulur, kasaya en son girer.
- Yağlama ve ayar (regülasyon) adımlarına yer verilmemiştir.

Kurulum, testler ve yayına alma adımları [docs/kurulum.md](docs/kurulum.md) dosyasında açıklanmıştır.

## Lisans

[MIT](LICENSE). Kod ve modeller, telif notu korunmak koşuluyla kullanılabilir, değiştirilebilir ve dağıtılabilir. Kullanılan açık kaynak paketlerin lisansları `public/licenses.txt` dosyasındadır.

ETA ve Peseux adları ilgili hak sahiplerine aittir. Bu proje onlarla bağlantılı değildir.
