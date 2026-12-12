# Piyano uygulaması: geliştirme notları

Son güncelleme: 12 Aralık 2026. Burada ara verildi.

## Ne
iPhone'dan açılan, gerçek klavyeyi mikrofonla dinleyen piyano kursu. Hedef: nota okumak ve iki elle basit parça çalmak. Klavye: Yamaha PSR-E213.

- Canlı: https://nurakinhakan.github.io/piyano/ (herkese açık depo, `main`'e push = yayın)
- Klasör: `C:\Users\Hakan\piyano`

## Dosyalar
| Dosya | İçerik |
|---|---|
| `lessons.js` | 12 ders, 12 parça |
| `core.js` | nota algılama ve saf mantık |
| `app.js` | ekranlar, mikrofon, çizim |
| `index.html`, `style.css` | arayüz |
| `test/` | `node --test` (31 test geçiyor) |

Kurallar: kütüphane yok, arayüz Türkçe. Yayında `index.html` içindeki `?v=` sayısını artır.

## Durum
- Var: sağ el, sol el, iki el, ritim dersleri; nota okuma; “Dinle”; mikrofon testi ve “Filtre” düğmesi.
- iPhone'da denendi: ses geliyor ama **çok kısık** (binde 2-4). Mikrofon testinde Do, Re, Mi doğru tanındı.

- Aşama 1: ders yolu ve kilit, adım sonunda yıldız + Devam, günlük seri. Sırada aşama 2 (dinlerken takip) ve 3 (akış modu), tasarım `docs/superpowers/specs/2026-12-12-yol-yildiz-akis-design.md`.

- A1: ekran ekran ders, akan nota şeridi, yanan klavye, Dinle hızı. Sırada A2 (sayım, heceler, erken/geç, akış modu, bölüm tekrarı). Yol haritası: `docs/superpowers/specs/2026-12-12-yol-haritasi.md`. iPhone'da bakılacak: şeridin kayması, Dinle'de tuşların yanması.

## Açık sorunlar
1. Sağ el Re için “doğru duymuyor” dendi. Nasıl yanlış olduğu henüz bilinmiyor (başka nota mı, tepkisiz mi, art arda ikinci Re mi).
2. Filtre açık/kapalı karşılaştırması yapılmadı. Bunun için mikrofon testinden iki döküm gerekiyor.
3. Eşikler son indirildikten sonra gerçek telefonda denenmedi. Oda gürültüsünün nota sanılıp sanılmadığına bakılmalı.
4. Sol el ve iki el algılaması gerçek klavyede hiç denenmedi.
5. “Dinle” sesi yumuşatıldı, henüz dinlenip onaylanmadı.

6. Parça yıldızı mikrofonun doğruluğuna bağlı: doğru çalınca 3 yıldız geliyor mu, telefonda bakılmalı.
7. "Parçalar"dan bir parça bitirmek, o parçanın dersini yolda açar (öncekiler kilitli olsa da).

## Küçük eksikler
- Elin yer değiştirdiği parçalarda portede parmak numarası yok.
- Düşük güç modunda algılama yavaşlayabilir.
- Nota anahtarlarının (𝄞 𝄢) iPhone'da düzgün göründüğü teyit edilmedi.

## Sonraki adımlar
Önce algılamayı gerçek klavyede sağlamlaştır. Sonra: diyez/bemol, akor, pedal.
