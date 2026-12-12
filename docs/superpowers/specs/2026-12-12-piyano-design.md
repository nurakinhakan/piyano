# Piyano öğrenme uygulaması — tasarım (onaylandı: ilk sürüm + GitHub Pages)

## Amaç
Gerçek bir klavyesi olan tek bir kullanıcı, iPhone'undan nota okumayı ve parça çalmayı öğrenecek. Store yok.

## Hedefler
- **Nota okuma:** portede rastgele bir nota çıkar, klavyede basılır, doğruysa sıradakine geçer. Doğru/yanlış sayısı ve ortalama cevap süresi görünür.
- **Parça çalışma:** parça portede gösterilir, imleç yalnızca doğru nota duyulunca ilerler.
- Yanlış notada ne duyulduğu yazılır.
- İlerleme telefonda saklanır. Ana ekrana eklenince simgeyle açılır.

## Hedef olmayanlar (ilk sürüm)
Akor, iki el, fa anahtarı, diyez/bemol, ritim/süre değerlendirmesi, parça yükleme, hesap/sunucu.

**Başarısızlık:** doğru basılan notayı sık sık kaçırması veya basılmadan ilerlemesi.

## Yaklaşımlar
1. USB-MIDI: kesin algılama, ama iPhone Safari desteklemiyor.
2. **Mikrofon (seçildi):** kablo yok, iPhone'da çalışır; akor ve gürültüde zayıf.
3. Dinlemesiz: basit, hatayı yakalamaz.

## Teknik (benim kararım)
- Tek `index.html`, kütüphane yok. Porte SVG ile çizilir.
- Sol el yok: sol anahtarı, orta Do'dan (C4) ikinci oktav Sol'üne (G5) kadar.
- Arayüz Türkçe, nota adları Do-Re-Mi.
- Parçalar: telifsiz birkaç melodi (Neşeye Övgü, Daha Dün Annemizin, Frère Jacques).
- Algılama: Web Audio + YIN perde algılama, tampon en az 2048.
  - Nota oktavıyla birlikte eşleşir (nota okumada oktav önemli).
  - Birkaç kare sabit kalmadan kabul edilmez.
  - Art arda aynı nota (Mi-Mi): yeni vuruş ses seviyesindeki yükselişten anlaşılır; basılı tutulan ses iki kez sayılmaz.
- iOS: ses "Başla" düğmesiyle açılır; mikrofonda `echoCancellation`, `noiseSuppression`, `autoGainControl` kapalı. Uygulama dinlerken kendisi ses çalmaz.
- Yayın: **GitHub Pages** (nurakinhakan hesabı). iPhone mikrofon için HTTPS ister. **Sayfa ve kodu herkese açık olur**; içinde kişisel veri yoktur, ses telefondan çıkmaz. (claude.ai artifact'leri mikrofonu engellediği için kullanılamaz.)
- Test: perde algılama ve aynı nota mantığı için Node ile yapay (harmonikli) seslerden küçük bir kontrol. Gerçek klavyeyle deneme kullanıcıda.

## Uzun vade (ilk sürümden sonra, her aşama ayrıca onaylanır)
1. Ders yolu: az notayla başlayıp yenileri açılır, zayıf notalar daha sık sorulur; diyez/bemol, daha çok parça.
2. Ritim: nota süreleri, metronom, tempoya uyma.
3. Sol el: fa anahtarı, tek el sol el parçaları.
4. İki el ve akor: mikrofonla güvenilir değil; o aşamada ayrı bir çözüm (ör. MIDI destekleyen bir iOS tarayıcısı veya başka cihaz) araştırılır.

Uygulama parmak numarası ve duruş hatalarını göremez.

İlk sürümün buna etkisi: parçalar veri olarak tutulur, nota süresi de yazılır (ilk sürümde kullanılmaz).

## Plana kalan
Görsel düzen, eşik değerleri, dosya içi yapı.

## v2: giriş kursu (kullanıcı kararları devretti, 2026-12-12)
Yukarıdaki "hedef olmayanlar"dan sol el, iki el ve temel ritim artık kapsamda. Diyez/bemol, akor bilgisi, pedal kapsam dışı.
- 12 ders: sağ el, ritim, sol el (fa anahtarı), iki el. Dersler kilitlenmez; sıradaki vurgulanır.
- Nota okuma (sağ, sol, karışık; zorlanılan nota daha sık), 12 telifsiz parça, “Dinle”, klavye resmi, parmak numarası.
- Tek nota: YIN (100-1000 Hz). İki el birlikte: beklenen notaların temel ve üst sesleri aranır (`hear`), yeni vuruş yükselişten anlaşılır. Yaklaşıktır; her yerde “Geç” vardır. Parçalarda oktav ve onikili birliktelik yoktur.
- Dosyalar: `core.js` (saf mantık), `lessons.js` (içerik), `app.js`, `style.css`.
