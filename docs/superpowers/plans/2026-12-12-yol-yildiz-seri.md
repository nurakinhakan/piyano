# Yol, Yıldız, Seri (Aşama 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dersleri kilitli bir yola çevirmek; adım sonunda 1-3 yıldız, "Devam"/"Tekrar" ve günlük seri göstermek.

**Architecture:** Yıldız, kilit ve seri hesabı `core.js` içinde saf fonksiyonlar. `app.js` yalnız bunları çağırıp çizer. Ana ekran mevcut düğme listesi, CSS ile yol görünümü alır.

**Tech Stack:** Kütüphanesiz HTML/CSS/JS, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-12-yol-yildiz-akis-design.md`

## Global Constraints
- Kütüphane yok; arayüz Türkçe.
- Mevcut `localStorage` ilerlemesi silinmez; yıldızsız bitmiş adım 1 yıldız sayılır.
- Bitirilen adım en az 1 yıldız; en iyi sonuç saklanır.
- Yayında `index.html` içindeki `?v=` artar. `main`'e push = yayın; kullanıcı onayı olmadan push yok.

## Review Focus
- Kayıtta bozuk yıldız değeri (`7`, `"x"`, `null`): yok sayılır, ilerleme kalır (Task 1).
- Eski kayıtta sonraki bir dersten adım bitmiş: o ders kilitlenmez (Task 1).
- Tekrarda daha kötü sonuç: yıldız düşmez (Task 1).
- Seri ay/yıl sınırında sürer (Task 1).
- Parça bittikten sonra "Geç"e basmak ya da yarıda çıkmak: ikinci sonuç ya da yıldız üretmez (Task 2).

---

### Task 1: Saf mantık

**Files:** Modify `core.js`; Test `test/course.test.js` (dosya başındaki `new Function` dönüş listesine yeni adları ekle).

**Interfaces (Produces):**
- `ratioStars(good, total) -> 1|2|3` (≥0.9 → 3, ≥0.7 → 2, else 1)
- `rhythmStars(fails) -> 1|2|3` (0 → 3, 1-2 → 2, else 1)
- `loadProgress(text) -> {done: string[], weak: {}, stars: {[key]: 1|2|3}, lastDay: string, streak: number}`
- `stepStars(progress, key) -> 0..3`
- `setStars(progress, key, n)`: en iyiyi saklar, `key`'i `done`'a ekler
- `lessonStars(progress, keys) -> 0..3`: adımların en düşüğü
- `isOpen(progress, lessons, i) -> boolean`: `i === 0`, ya da `done`'da bu ders, önceki ders veya bu dersin bir adımı (`"<id>:"` ile başlayan) var
- `localDay(date: Date) -> "YYYY-MM-DD"` (yerel saat)
- `bumpStreak(progress, today)`, `streakNow(progress, today) -> number` (son gün bugün ya da dün değilse 0)

- [ ] **Step 1: Failing tests.** `bozuk ilerleme kaydı sıfırlanır` testinin beklenen nesnelerine `stars:{}, lastDay:'', streak:0` ekle ve şunları yaz:

```js
test('yıldız eşikleri', () => {
  assert.deepEqual([ctx.ratioStars(9, 10), ctx.ratioStars(7, 10), ctx.ratioStars(0, 10)], [3, 2, 1]);
  assert.deepEqual([0, 1, 2, 3].map(ctx.rhythmStars), [3, 2, 2, 1]);
});
test('yıldız: eski kayıt 1, en iyi kalır, bozuk değer yok sayılır', () => {
  const p = ctx.loadProgress('{"done":["a:drill"],"weak":{},"stars":{"b":7,"c":"x","d":null}}');
  assert.equal(ctx.stepStars(p, 'a:drill'), 1);
  assert.deepEqual(['b', 'c', 'd'].map(k => ctx.stepStars(p, k)), [0, 0, 0]);
  ctx.setStars(p, 'a:drill', 3); ctx.setStars(p, 'a:drill', 2);
  assert.equal(ctx.stepStars(p, 'a:drill'), 3);
  assert.equal(ctx.lessonStars(p, ['a:drill', 'a:x']), 0);
});
test('kilit', () => {
  const ls = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
  const p = ctx.loadProgress('{"done":["a","d:drill"],"weak":{}}');
  assert.deepEqual(ls.map((_, i) => ctx.isOpen(p, ls, i)), [true, true, false, true]);
});
test('seri ay ve yıl sınırında sürer, ara verince sıfırlanır', () => {
  const p = ctx.loadProgress(null);
  for (const d of ['2026-12-31', '2026-12-31', '2027-01-01']) ctx.bumpStreak(p, d);
  assert.equal(ctx.streakNow(p, '2027-01-02'), 2);
  assert.equal(ctx.streakNow(p, '2027-01-03'), 0);
  ctx.bumpStreak(p, '2027-01-05');
  assert.equal(p.streak, 1);
  assert.equal(ctx.localDay(new Date(2027, 0, 5, 0, 30)), '2027-01-05');
});
```

- [ ] **Step 2:** `node --test` → yeni testler FAIL.
- [ ] **Step 3:** Fonksiyonları `core.js`'e yaz. "Dün": `today`'i UTC tarih olarak çözüp bir gün çıkar.
- [ ] **Step 4:** `node --test` → hepsi PASS.
- [ ] **Step 5:** Commit `feat: stars, unlock and streak logic`.

### Task 2: Adım sonu, yıldız ve seri

**Files:** Modify `app.js`, `style.css`.

**Interfaces:**
- Consumes: Task 1.
- Produces: `starText(n) -> "★★☆"`; `complete(keys: string[], stars)`: her anahtara `setStars`, `bumpStreak`, bir ders tüm adımları `done` ise ders id'sini ekle, kaydet (`markDone`/`finishStep` yerine); `resultHtml(stars)` + `wireResult(lessonId, again)`: yıldızlar, `#devam`, `#tekrar`.

- [ ] **Step 1:** `Devam` hedefi: dersin `stepStars === 0` olan ilk adımı; yoksa sıradaki dersin sayfası; yoksa ana ekran. Ders dışından açılan parçada düğme metni "Parçalara dön", hedef `songs`. `Tekrar` aynı ekranı yeniden açar.
- [ ] **Step 2:** Alıştırma: her cevaplanan ve her "Geç" edilen nota `asked`'i 1 artırır; yıldız `ratioStars(goal, asked)`. "Derse dön" yerine sonuç bölümü.
- [ ] **Step 3:** Ritim: her başarısız tur `fails++`; yıldız `rhythmStars(fails)`; sonuç bölümü `#tap` düğmesinin yerine gelir.
- [ ] **Step 4:** Parça: hatalı nota indeksleri bir `Set`. Tek elde oktav dışı yanlış nota ve "Geç", iki elde yalnız "Geç" ekler. "Baştan" seti ve sonucu temizler. Yıldız `ratioStars(list.length - set.size, list.length)`; anahtarlar `song:<id>` ve parçayı içeren her ders için `<ders>:<id>`. Sonuç `#sheet`'in üstünde `#result` içinde. `at >= list.length` iken `advance` hiçbir şey yapmaz (mevcut koruma kalsın).
- [ ] **Step 5:** Ders sayfası ve "Parçalar" listesinde `✓` yerine `starText` (yıldız 0 ise `›`).
- [ ] **Step 6:** `node --test` PASS; `node --check app.js`. Commit `feat: stars, continue button and daily streak`.

### Task 3: Yol görünümü ve sürüm

**Files:** Modify `app.js` (`home`), `style.css`, `index.html`, `NOTLAR.md`.

**Interfaces:** Consumes: `isOpen`, `lessonStars`, `streakNow`, `localDay`, `starText`.

- [ ] **Step 1:** `home`: üstte `🔥 N gün` (0 ise "Bugün bir adım bitir, serin başlasın"). Bölüm başlıkları kalır; her ders dikey çizgiye bağlı bir durak (`.path .item`). Kilitli: `disabled`, `🔒`. Sıradaki (açık ve bitmemiş ilk ders): `.next`, "▶ Devam". Bitmiş: yıldızlar, yıldız 0 ise `✓`.
- [ ] **Step 2:** `?v=`: style 4, core 7, app 7. `NOTLAR.md` durum bölümüne aşama 1'i ekle.
- [ ] **Step 3:** Yerel sunucuda (`python -m http.server`) tarayıcıda kontrol: temiz kayıtta yalnız ilk ders açık; Orta Do alıştırması "Geç" kullanılarak ya da `onNote(60)` ile bitince yıldız + Devam çıkar ve 2. ders açılır; bir parça "Geç" ile bitince 1 yıldız, ikinci "Geç" etkisiz; eski biçimli `piyano.progress` yüklenince dersler kaybolmaz; konsolda hata yok; 390px genişlikte taşma yok.
- [ ] **Step 4:** Commit `feat: lesson path home screen`.
