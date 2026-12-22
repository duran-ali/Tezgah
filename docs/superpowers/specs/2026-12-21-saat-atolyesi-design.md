# Saat Atölyesi: tasarım (onaylandı)

> Tarihsel tasarım notu. Güncel durum için README.md ve docs/gelistirme.md dosyalarına bak.

**Amaç.** Kullanıcı, tarayıcıdaki bir atölyede ETA/Unitas 6497-1 mekanizmasını parça parça
boş bir kasaya kurar ve mekanik saatin nasıl çalıştığını yaparak öğrenir. Öncelik: gerçekçi
3D görüntü ve doğru hareket. Site basit kalır.

**Kapsam.** Menü, atölye (sol: parçalar, orta: kasa, sağ: talimat), tek kalibre (6497-1). *Güncelleme (22.12.2026): 6498-1, 7001 ve 2824-2 eklendi; kalibreler `src/sim/calibres` altında veri olarak durur.*
**Kapsam dışı.** Hesap/sunucu, yağlama ve ayar (regülasyon) oyunu, CAD hassasiyeti.
**Başarısızlık sayılır:** dişlilerin birbirinin içinden geçmesi, dekoratif (hesapsız) hareket,
plastik görünen metal.

## Kurallar
- Sıra ETA teknik belgesini (CT 6497-1, 2014) izler. Fark: ana platin baştan kasaya konur
  (gerçekte mekanizma tutucuda kurulup sonra kasalanır), talimatta söylenir.
- Zemberek, kovan içinde görünsün diye ayrı bir adımdır.
- Yanlış sırada parça oturmaz, nedeni yazılır. Vidalar parçasıyla gelir ve sıkılarak iner.
- **Kur**, kurma zinciri (tepe → kurma pinyonu → taç çarkı → cırcır → kovan mili) ve tırnak tamamlanınca açılır.
- **Çalıştır**, aynı anda açılır. Eşapman yoksa çarklar boşa döner ve zemberek saniyeler içinde biter;
  palet var balans yoksa çark kilitlenir; balans varsa 18.000 vuruş/saat ile işler.
- Zemberek geriliyken palet/balans takılmaz; önce **Boşalt**.
- Tepe çekilince saat ayarlanır; bu kalibrede saniye durmaz.
- Hız: ağır çekim, 1×, 60×, 600×. Köprüleri saydam gösterme. Ses aç/kapa. İlerleme tarayıcıda saklanır.

## Sayısal veriler
Kovan 88 → merkez 12/80 → üçüncü 10/60 → saniye 8/70 → kaçış 7/15. Cırcır 56, taç 35.
Kanon 12, dakika çarkı 36/10, saat çarkı 40, ayar çarkları 16. Kaldırma açısı 44°, 46 saat rezerv,
Ø 36,60 mm, 17 taş. Eksenler ETA çiziminden ölçülmüştür; diş sayıları çizimden sayılmış ve
watchmaking.io ölçümleriyle doğrulanmıştır. Köprü şekilleri ve yükseklikler sadeleştirilmiştir.

## Yaklaşımlar
1. **Three.js + kodla üretilen modeller (seçildi):** her parça ayrı ve işlevsel, dişler gerçek sayıda.
2. Hazır 3D model: hızlı, ama parçalar ayrılmaz/işlemez ve lisans sorunu var.
3. Unity WebGL: güçlü, ama basit site için ağır.

Teknoloji: Vite, TypeScript, Three.js, Vitest. Çerçeve (React vb.) yok. ETA çizimleri depoya konmaz.
