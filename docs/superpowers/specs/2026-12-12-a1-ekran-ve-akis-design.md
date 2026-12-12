# A1: ekran ekran ders ve akan nota (onay bekliyor)

Yol haritasındaki A aşamasının ilk yarısı. "Yol, yıldızlar, akış" tasarımının 2. ve 3. aşamasının yerini A1 + A2 alır.

## Amaç
Ders küçük lokmalarla ilerlesin (Duolingo gibi); çalarken sırada ne olduğu görülsün.

## Ders akışı
`Öğren → Tuşa bas → Pratik → Ritim → Parça → Ders sonu`

- Her ekranda tek iş, üstte ilerleme çubuğu, **Devam**.
- **Öğren:** ders metninin her paragrafı bir ekran, dersin klavye resmiyle.
- **Tuşa bas:** dersin yeni notaları tek tek, tuş gösterilir; "Geç" var.
- **Pratik, Ritim, Parça:** bugünkü adımlar; ritme de "Geç" eklenir (yıldızsız geçer).
- **Ders sonu:** ders yıldızı, sonraki derse Devam. Geri düğmesi yola döner.
- Yarım kalan ders yıldızsız ilk adımdan sürer; bitmiş ders baştan oynanır.
- Öğren ve Tuşa bas yıldız vermez; **kayıtlı ilerleme ve kilitler aynen kalır**. "Dersi bitti say" Öğren ekranında durur.

## Akan nota
- Parça tek yatay porte şeridi. Çalınacak nota soldan üçte birdeki çizgide durur, sıradaki 6-8 vuruş görünür.
- **Sen çalarken:** doğru notada şerit kayar. Doğru yeşil; yanlış basıldıysa o nota kırmızı işaretlenir.
- **Dinle:** şerit tempoda kesintisiz akar, çalınan nota ve tuş yanar. Hız %50 / %75 / %100.
- Altta klavye: sıradaki tuş(lar) parmak numarasıyla yanar; klavye genişliği parça boyunca sabit.
- Dinle bitince mikrofon için yine 🎤 düğmesine basılır (iOS kuralı).

## Yaklaşımlar (benim kararım)
- Şerit: tek SVG, `transform` ile kaydırılır (seçildi). Her karede yeniden çizmek daha basit ama telefonda takılır.
- `lessons.js` biçimi değişmez; ekran sırasını `core.js`'te sınanan saf bir fonksiyon çıkarır.

## Hedef olmayanlar
Sayım, heceler, erken/geç, akış modu, bölüm tekrarı (A2); yeni ders içeriği (B, C); eşlik.

**Başarısızlık:** mevcut ilerlemenin kaybolması ya da bir ekranda takılıp kalınması.
