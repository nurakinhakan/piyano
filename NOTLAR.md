# Piyano uygulaması: geliştirme notları

Son güncelleme: 18 Aralık 2026. A1 yayınlandı; ders içeriği aşaması (üç oturum) yayında.

## Ne
iPhone'dan açılan, gerçek klavyeyi mikrofonla dinleyen piyano kursu. Kişisel kullanım, satış yok. Klavye: Yamaha PSR-E213, pedal yok.

- Canlı: https://nurakinhakan.github.io/piyano/ (herkese açık depo, `main`'e push = yayın)
- Klasör: `C:\Users\Hakan\piyano`

## Dosyalar
| Dosya | İçerik |
|---|---|
| `lessons.js` | 12 ders, 12 parça |
| `core.js` | nota algılama, yıldız/kilit/seri, ders ekran sırası |
| `app.js` | ekranlar, mikrofon, çizim |
| `index.html`, `style.css` | arayüz |
| `test/` | `node --test` (31 test geçiyor) |
| `docs/superpowers/specs/` | tasarımlar; yol haritası `2026-12-12-yol-haritasi.md` |

Kurallar: kütüphane yok, arayüz Türkçe. Yayında `index.html` içindeki `?v=` sayısını artır.

## Yapılanlar
1. İlk sürüm ve giriş kursu: sağ el, sol el, iki el, ritim, nota okuma, “Dinle”, mikrofon testi.
2. Aşama 1: kilitli ders yolu, adım sonunda 1-3 yıldız, Devam/Tekrar, günlük seri.
3. A1: ekran ekran ders (öğren → tuşa bas → pratik → ritim → parça → ders sonu), akan nota şeridi, yanan klavye, doğru yeşil/yanlış kırmızı, Dinle %50/75/100.
4. 18 Aralık: şerit ölçü çizgisinde zıplıyordu, düzeltildi (`slideX`). Her ders parçayla biter (`r1`, `l1` için `c1`, `lc1`). Dersler üç oturum: Tanış (öğren, tuşa bas), Pekiştir (alıştırma + karışık `mix`), Parça (ilk parça kısa bölümlere ayrılır, sonra bütünü). Dört tekrar dersi: `v1` (r3 sonrası), `v2` (r4), `v3` (l3), `v4` (b3). Tasarım: `docs/superpowers/specs/2026-12-18-ders-icerigi-design.md`, plan: `docs/superpowers/plans/2026-12-18-ders-icerigi.md`.

Kullanıcı geri bildirimi (A1'den önce): mikrofon gayet iyi duyuyor; eksik olan akış hissi ve ritim (kısa vuruşlar nasıl vurulur).

## Planlananlar (kullanıcıyla kesinleşti)
| Sıra | İçerik |
|---|---|
| **A2** (sıradaki) | sayım (“1 ve 2 ve”), heceler (ta, ti-ti), dinle-tekrarla, “erken/geç”, akış modu (kaçan nota kırmızı, müzik durmaz), bölüm tekrarı |
| **B** | her modül nota + ritim + az teori + parça (ölçü işaretleri, aralık, akor) |
| **C** | diyez/bemol, sol el akorları, gamlar, çok daha fazla parça |
| **D** | günlük 5 dakika, haftalık özet, yedekleme, kullanıcının kendi parça eklemesi |

- Parçalar: çok bilinen basit melodiler. Sitede yalnız telifsiz olanlar; ünlü pop parçaları kullanıcı ekler, yalnız telefonda saklanır.
- Teori az ve pratiğin içinde; Duolingo gibi küçük lokmalar.
- Şimdilik yok: eşlik müziği (sonra kulaklıkla denenecek), hesap/sunucu, satış, ayrı iOS uygulaması.

Her aşama: kısa tasarım → onay → kod → onay → yayın.

## iPhone'da bakılacaklar (A1)
- Nota şeridi akıcı kayıyor mu, “Dinle” sırasında tuşlar yanıyor mu? (başsız tarayıcıda doğrulanamadı)
- Parçayı doğru çalınca 3 yıldız geliyor mu?
- Sol el ve iki el algılaması, “Dinle” sesi, 𝄞 𝄢 görünümü.

## iPhone'da bakılacaklar (18 Aralık)
- Dinle sırasında şerit ölçü çizgisinde zıplıyor mu?
- Bölüm ekranları, "Karışık alıştırma", tekrar dersleri (v1-v4), `r1` ve `l1` parçaları.
- Bir ders gerçekten 6-8 dakika sürüyor mu? Süre ölçülmedi.

## Sıradaki
A2 (sayım, erken/geç, akış modu, ritim tuşlarla), yeni dersler (B, C), eşlik deneyi, marka ve görünüş.

## Bilinen küçük eksikler
- “Parçalar”dan bir parça bitirmek o parçanın dersini yolda açar.
- Elin yer değiştirdiği parçalarda parmak numarası yok.
- Düşük güç modunda algılama yavaşlayabilir.
