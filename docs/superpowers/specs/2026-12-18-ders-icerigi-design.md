# Ders içeriği: her modül üç oturum (onay bekliyor)

Yol haritasındaki B aşamasının (karma modüller) başlangıcı. Marka ve görünüş sonra; Needscope kapsam dışı.

## Amaç ve neden
11 ders toplam 10 dakikada bitiyor: bir ders = 2-3 kısa yazı ekranı, yeni notalar için "tuşa bas", 12 doğru notalık pratik, 1-2 parça (`core.js` `lessonScreens`, `app.js` `drill`). Eski notalar sonraki derste bir daha çıkmıyor; parça ya baştan sona çalınıyor ya da çalınamıyor. Hedef **öğretmek**: her modülü daha besleyici yapmak, **tekrar serbest**.

## Hedefler
- Bir ders **6-8 dakika** sürsün (ölçülecek: gerçek süre kaydı ile).
- Her ders üç oturum: **Tanış → Pekiştir → Parça**.
- Her 3-4 dersin sonunda **tekrar dersi** (karışık, mini sınav).
- **Her ders bir parçayla bitsin.** Şu an "Orta Do" (`r1`) ve "Fa anahtarı ve kalın Do" (`l1`) derslerinde parça yok.
- Mevcut ilerleme, yıldız ve kilitler bozulmasın.

## Hedef olmayanlar
Marka, renk, ikon; eşlik müziği; sayım/heceler/erken-geç (A2); yeni notalar (diyez/bemol, akor, gam: C aşaması); hesap ve sunucu.

**Başarısızlık sayılır:** kayıtlı ilerlemenin kaybolması ya da daha önce bitmiş bir dersin kilitlenmesi; bir ekranda takılıp kalmak; bir dersin 10 dakikayı aşması.

## Kısıtlar
Kütüphane yok; arayüz Türkçe; sunucu yok; `?v=` sayısı yayında artırılır; mikrofon yalnız tek nota dinler (akor için ayrı yol var), uygulama dinlerken ses çalmaz ve yankı engelleme kapalıdır (piyano sesini keser). Parçalar yalnız telifsiz.

## Yaklaşımlar
| | Ne | Artı | Eksi |
|---|---|---|---|
| A | Aynı tek oturuma daha çok pratik ve parça eklemek | En küçük iş | Ders uzun bir kaydırma olur, 6-8 dakikada bölünmez |
| **B (seçildi)** | Her ders üç oturum, araya tekrar dersi | Süre kontrol edilir, tekrar ve parça bölme yapısal | Ders ekranı üretimini ve yıldız anahtarlarını değiştirir |
| C | Tüm uygulamada aralıklı tekrar motoru | En güçlü öğrenme | Büyük; `weak` verisi var ama motor ayrı bir proje |

B'yi seçtik; C'den yalnız bir parça alınır: Pekiştir, `progress.weak` içindeki zayıf notaları öne çıkarır.

## Tasarım (B)

### Oturumlar
| Oturum | İçerik | Hedef süre |
|---|---|---|
| **Tanış** | Bugünkü Öğren ve Tuşa bas ekranları | 2-3 dk |
| **Pekiştir** | Yeni notalar eskilerle karışık kısa oyunlar: nota bul, klavyede göster, kısa ezgi. Zayıf notalar daha sık gelir | 2-3 dk |
| **Parça** | Dersin ilk parçası en çok 4 kısa bölüme ayrılır (parça ≥ 16 vuruşsa); her bölüm tek tek, sonra bütün parça. Hız kademeleri (%75, %100) A2'nin akış moduna kalır: bugünkü "bekle" modunda tempo yok | 2-3 dk |

Ritim dersleri (`t1`) aynı üç parçaya oturur; ritmin yeni biçimi A2'de (aşağıda).

### Tekrar dersi
`r3`'ten sonra, `r4` ve `l3`'ten sonra, `b3`'ten sonra: önceki derslerin notaları ve parçalarından karışık, yıldızlı mini sınav. Yeni nota öğretmez.

### Veri
- `lessons.js`: ders başına `text` ve `drill` kalır. Eklenenler: `review: true` olan tekrar dersleri, parçalara `parts` (bölüm başlangıç vuruşları), `r1` ve `l1` için birer parça.
- `core.js`: `lessonScreens` yeni ekran türlerini üretir (`mix`, `part`); saf fonksiyon olarak kalır, sınanır.
- Yıldız anahtarları: mevcut `<ders>:drill`, `<ders>:<parça>` aynen kalır. Pekiştir (`mix`) ve bölümler **yıldız vermez ve kaydedilmez**; yalnız tekrar derslerinin `mix`'i `<ders>:mix` anahtarı taşır. Gerekçe: yeni anahtar bitmiş derslerin yıldızını düşürürdü.

### Eski ilerleme
Bitmiş (`done` içinde dersin kimliği olan) ders **bitmiş ve açık kalır**. İstisna: `r1` ve `l1`'e yeni parça eklendi; bu iki dersin kaydı, yeni parça çalınana dek yıldız yerine ✓ gösterir (ders yine bitmiş ve açık). Yarım kalan ders ilk adımdan, mevcut kurala göre sürer. Bu iki durum sınanacak.

## Bu tasarımın dışında, ama aynı oturumda gelen üç konu

### 1) Şerit zıplıyor (hata, önce düzeltilecek)
Kod okuyarak bulduğum neden, telefonda henüz doğrulanmadı:
- `noteX(beat) = beat*38 + floor(beat/4)*12` (`app.js:51`): her dördüncü vuruşta ölçü çizgisi için 12 px boşluk ekleniyor, ama bu fonksiyon basamaklı. "Dinle" sırasında `slide(beat)` her karede kesirli vuruşla çağrılıyor, yani şerit ölçü çizgisine gelince 12 px sıçrıyor. Bu, "dik çizgide zıplama" tarifine uyuyor.
- İkinci olası neden: "Dinle" bitince `silence()` → `update()` şeridi `at = 0` olduğu için başa geri atıyor (`app.js:316-326, 391`).
- Düzeltme ilkesi: şerit konumu için sürekli bir eşleme (basamak yok), notaların çizimdeki yeri aynı kalsın; bittiğinde şerit başa atmasın. Sürekliliği ve tek yönlülüğü sınayan bir test eklenecek.

### 2) Ben çalarken uygulama da çalsın (eşlik)
Mümkün, ama bugünkü mikrofon yapısı bunu kaldırmaz:
- Mikrofon tek perde (tek nota) dinler. Telefon hoparlöründen çıkan müzik de mikrofona girer ve nota algılama karışır. Yankı engellemeyi açmak piyano sesini de keser, bu yüzden bilerek kapalı.
- Çözüm **kulaklık** (tercihen kablolu): eşlik kulaklıktan, klavye mikrofondan. Bluetooth kulaklıkta iOS mikrofonu da kulaklığa geçirebilir; bu denenecek.
- Karar: A2'den sonra küçük bir deney (atılabilir) yapılır; çalışırsa bir "eşlikle çal" modu olur. Şimdilik kapsam dışı.

### 3) Ritim, ekrana değil tuşlara
Mikrofonla yapılabilir, üç şey gerekir (A2 tasarımında ayrıntılanacak):
- **Vuruş algılama:** bugünkü mikrofon notanın ne olduğunu bulur, ne zaman vurulduğunu değil. Aynı tuşa üst üste basmak "yeni nota" gibi görünmez. Enerjideki ani yükselişe bakan ayrı bir algılayıcı gerekir.
- **Gecikme ayarı:** mikrofon yolundaki gecikme ölçülüp tolerans buna göre ayarlanır (şu an 250 ms).
- **Tık sesi:** tık telefondan çıkarsa mikrofon onu da vuruş sanar. Kulaklık varsa tık sesi, yoksa yalnız görsel atış (yanıp sönen vuruş).
Ekrana dokunma, çalışmazsa yedek olarak kalır.

## Sıra
1. Şerit hatası (küçük, bağımsız)
2. Bu tasarım: üç oturum, `r1`/`l1` parçaları, mevcut 11 dersin üçe bölünmesi, tekrar dersleri
3. A2: sayım, erken/geç, akış modu, **ritim tuşlarla**
4. Yeni dersler (B'nin geri kalanı, C)
5. Eşlik deneyi
6. Marka ve görünüş

## Yapıcıya kalanlar
- Bölüm sınırlarını (2 ölçülük) her parça için seçmek.
- `r1` ve `l1` için telifsiz ve basit parçaları seçmek.
- Pekiştir oyunlarının tam türleri (en az: nota bul, klavyede göster).
- Tekrar dersinin soru sayısı; hedef süre içinde kalmak.

## Benim kararlarım (sen değiştirebilirsin)
- Tekrar dersleri `r3`, `r4`, `l3`, `b3` sonrasına.
- Hedef süre 6-8 dk, ders başına üç oturum eşit pay.
- Bitmiş dersler yeni oturumlar yüzünden yıldız kaybetmez.
- Eşlik şimdilik yok, ritim tuşları A2'de.
