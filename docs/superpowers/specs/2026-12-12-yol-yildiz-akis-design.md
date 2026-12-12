# Yol, yıldızlar ve akış — tasarım (onay bekliyor)

## Amaç
Dersler kopuk bir liste gibi değil, kullanıcıyı ileri çeken tek bir yol gibi hissettirsin; çalarken müziğin akışı ve ritmi hissedilsin. Örnek alınan: Simply Piano.

## Aşamalar (her biri ayrı yayınlanır ve telefonda denenir)
1. **Yol, yıldızlar, seri** (bu belgenin ayrıntısı)
2. **Dinlerken takip:** nota satırı yatay akar, çalınan nota ve klavye tuşu yanar. Yavaşlatma (%50/%75/%100). Çalarken doğru yeşil, yanlış kırmızı ve basılan tuş klavyede. Zor ölçüyü tekrar.
3. **Akış modu:** dört sayımdan sonra notalar parça temposunda çizgiye kayar. Kaçan nota kırmızı olur, müzik durmaz. Yıldız doğruluk + zamanlamadan. Vuruş ekranda gösterilir (telefondan ses çalarsak mikrofon duyar). "Beni bekle" modu kalır. Ön koşul: algılamanın gerçek klavyede doğrulanması.

Sonraya: günün 5 dakikası.

## Aşama 1

### Yol
- Ana ekran, bölümlere (Sağ el, Ritim, Sol el, İki el) ayrılmış dikey bir yol: her ders bir durak; durumu yıldızlı / sıradaki / kilitli.
- Bir ders, önceki dersin tüm adımları en az 1 yıldızla bitince açılır. Bitmiş dersler hep açık kalır.
- "Dersi bitti say" kalır (algılama takılırsa kaçış yolu): kilidi açar, yıldız vermez.
- Ders içindeki adımlar serbest sırada. "Parçalar" ve "Nota oku" kilitlenmez.
- Adım sonunda: yıldızlar + **Devam** (dersin bitmemiş adımı, yoksa sıradaki ders) + **Tekrar**.

### Yıldız
Bitirilen adım her zaman en az 1 yıldız alır. En iyi sonuç saklanır. Ders yıldızı = adımlarının en düşüğü. "Parçalar"da parça yanında yıldızı görünür.

| Adım | Ölçü | 3 yıldız | 2 yıldız |
|---|---|---|---|
| Nota alıştırması | ilk denemede doğru / sorulan (Geç dahil) | ≥ %90 | ≥ %70 |
| Ritim | başarısız tur denemesi sayısı | 0 | 1-2 |
| Tek el parça | hatasız geçilen nota / toplam | ≥ %90 | ≥ %70 |
| İki el parça | geçilmeyen (Geç'siz) nota / toplam | ≥ %90 | ≥ %70 |

Başka oktavda duyulan doğru nota hata sayılmaz (algılama henüz doğrulanmadı). İki elde yanlış nota algılanamadığı için yalnız "Geç" sayılır.

### Seri
Yerel tarihe göre en az bir adım ya da parça bitirilen ardışık gün sayısı. Ana ekranın üstünde "🔥 3 gün". Dün de bugün de çalışılmadıysa 0.

### Kayıt
`progress` içine `stars` (adım → 1-3), `lastDay`, `streak` eklenir. Eski kayıtta bitmiş ama yıldızsız adım 1 yıldız sayılır; hiçbir ilerleme silinmez.

## Yaklaşımlar (benim kararım)
- Yol: mevcut düğme listesi CSS ile yol görünümüne çevrilir (seçildi, az kod). SVG kıvrımlı oyun haritası daha süslü ama çok daha fazla kod.
- Yıldız, kilit ve seri hesabı `core.js` içinde saf fonksiyonlar; `node --test` ile sınanır.
- Aşama 2 ve 3 aynı yatay SVG porteyi paylaşır, `transform` ile kaydırılır.

## Hedef olmayanlar
Puan/coin, rozet, sıralama tablosu, hesap/sunucu, yeni ders içeriği.

**Başarısızlık:** kullanıcının doğru çaldığı hâlde kilitte kalması ya da mevcut ilerlemesinin kaybolması.
