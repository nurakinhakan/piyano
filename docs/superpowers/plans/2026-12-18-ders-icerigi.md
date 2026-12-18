# Ders içeriği: üç oturum ve şerit düzeltmesi Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Akan şeridin zıplamasını düzeltmek; her dersi Tanış → Pekiştir → Parça oturumlarına bölmek, tekrar dersleri eklemek ve her dersi bir parçayla bitirmek.

**Architecture:** Saf mantık `core.js`'te (sınanır), ekran çizimi `app.js`'te, içerik `lessons.js`'te. Yeni ekran türleri (`mix`, `part`) `lessonScreens` ile üretilir; yıldız ve ilerleme biçimi değişmez.

**Tech Stack:** Düz JS (kütüphane yok), `node --test`, GitHub Pages (`main`'e push = yayın).

**Spec:** `docs/superpowers/specs/2026-12-18-ders-icerigi-design.md`

## Global Constraints

- Kütüphane yok; arayüz Türkçe; sunucu yok.
- Her yayında `index.html` içindeki `?v=` sayısı, değişen dosya için artırılır.
- Kayıtlı ilerleme (`piyano.progress`: `done`, `stars`, `weak`) biçimi değişmez; bitmiş ders bitmiş ve açık kalır.
- Parçalar yalnız telifsiz.
- Testler: `node --test` (şu an 31 geçiyor). `test/course.test.js` başındaki `new Function(...)` listesine yeni `core.js` işlevleri eklenir.
- Commit mesajı sonu: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Spec'ten sapmalar (kasıtlı, belgeye de işlenecek)

- **Yeni ekranlar yıldız vermez** (`mix` ve `part`; yalnız tekrar derslerinin `mix`'i anahtarlıdır). Gerekçe: yeni anahtar eklemek bitmiş derslerin yıldızını düşürürdü.
- **Hız kademeleri (%75, %100) A2'ye kalır**: bugünkü "bekle" modunda tempo yok; hız yalnız "Dinle"de var.
- **Bölümlenen parça: her dersin ilk parçası.** İkincisi bütün çalınır; süre 6-8 dk içinde kalsın diye.
- **Yalnız `r1` ve `l1`'in** bitmiş kayıtları, yeni parça çalınana dek yıldız yerine ✓ gösterir (`lessonStars` eksik adımı 0 sayar, test böyle istiyor). Ders açık ve bitmiş kalır.

## Review Focus

- Bitmiş `r1`/`l1` kaydı: ders kilitlenmez, bitmiş kalır (`isOpen`, `isDone`).
- Araya eklenen tekrar dersleri yüzünden, derse başlamış biri sonraki dersten kilitlenmez.
- 1-2 notalık havuzda (r1, l1) `mix` ekranı çıkmaz.
- 16 vuruştan kısa parça bölünmez; uzun parça en çok 4 bölüme ayrılır, bölümler parçayı eksiksiz kaplar.
- Tekrar dersinde başka dersten çalınan parça, asıl dersin anahtarını erken doldurmaz.

---

### Task 1: Şerit zıplamasını düzelt

**Files:**
- Modify: `core.js` (sona ekle), `app.js:51` (`noteX` silinir), `app.js:316` (`slide`)
- Test: `test/course.test.js` (liste satırı 4 + iki test)

**Interfaces:**
- Produces: `function noteX(beat: number): number` (bugünkü formül, `core.js`'e taşınır: `beat * 38 + Math.floor(beat / 4) * 12`) ve `function slideX(beat: number): number` (yarım vuruş ızgarasında parçalı doğrusal; ızgara noktalarında `noteX` ile aynı).

- [ ] **Step 1: Testleri yaz** (`ctx` listesine `noteX, slideX` ekle)

```js
test('şerit konumu sürekli ve geri gitmez (ölçü çizgisinde sıçrama yok)', () => {
  for (let b = 0; b < 40; b += 0.01) {
    const d = ctx.slideX(b + 0.01) - ctx.slideX(b);
    assert.ok(d >= 0 && d < 1, `${b.toFixed(2)}: ${d}`);
  }
});
test('şerit, her nota konumundan tam geçer', () => {
  for (let k = 0; k <= 80; k++) assert.equal(ctx.slideX(k / 2), ctx.noteX(k / 2));
});
```

- [ ] **Step 2: Çalıştır, düştüğünü gör:** `node --test test/course.test.js` → `slideX is not a function`.
- [ ] **Step 3: `core.js`'e `noteX` ve `slideX`'i yaz.** `slideX`: `h = Math.floor(beat * 2) / 2` yarım vuruş noktasını bulur, `noteX(h)` ile `noteX(h + 0.5)` arasında `(beat - h) * 2` oranıyla doğrusal geçer. `app.js:51`'deki `noteX` satırını sil (çizim `noteX`'i `core.js`'ten kullanmaya devam eder); `slide` içinde `noteX(beat)` yerine `slideX(beat)` kullan.
- [ ] **Step 4: Tüm testler geçsin:** `node --test` → `fail 0`.
- [ ] **Step 5: Yayınla.** `index.html`'de `core.js?v=8` → `9`, `app.js?v=8` → `9`. `git add core.js app.js index.html test/course.test.js && git commit -m "fix: strip no longer jumps at bar lines"`, sonra `git push origin main`. Doğrula: bir dakika sonra `curl -s https://nurakinhakan.github.io/piyano/index.html | grep "core.js?v="` → `v=9`.

### Task 2: Her ders parçayla bitsin (`r1`, `l1`)

**Files:**
- Modify: `lessons.js` (SONGS ve iki derse `songs`)
- Test: `test/course.test.js`

**Interfaces:**
- Produces: şarkı kimlikleri `c1` ("Orta Do Yürüyüşü", `level: 'Sağ el'`, `right: 'C4 C4 C4 C4 | C4 C4 C4:2 | C4:4'`) ve `lc1` ("Kalın Do Davulu", `level: 'Sol el'`, `left: 'C3 C3 C3 C3 | C3 C3 C3:2 | C3:4'`); `r1.songs = ['c1']`, `l1.songs = ['lc1']`.

- [ ] **Step 1: Test:** `'her ders en az bir parçayla biter'`: `LESSONS.filter(l => !l.review).every(l => l.songs?.length)`; mevcut "parçalar: 4/4 ölçüler dolu…" ve "dersler var olan parçalara bağlanır" testleri de yeni parçaları kapsar.
- [ ] **Step 2: Çalıştır:** `r1` ve `l1` için düşmeli.
- [ ] **Step 3: Parçaları `SONGS`'a ekle** (`c1` sağ el grubunun başına, `lc1` sol el grubunun başına: `songs()` ekranı gruplamayı sıraya göre yapar) ve derslere `songs` ekle.
- [ ] **Step 4:** `node --test` → `fail 0`.
- [ ] **Step 5: Commit:** `feat: r1 and l1 end with a piece`.

### Task 3: Pekiştir (`mix`) ve tekrar dersleri

**Files:**
- Modify: `core.js` (`stepKeys`, `lessonScreens`, yeni `mixPool`), `lessons.js` (`v1`-`v4`), `app.js` (`mix`, `lesson` yönlendirmesi, `play` içindeki `complete`)
- Test: `test/course.test.js` (liste satırına `mixPool` ekle)

**Interfaces:**
- Produces: `function mixPool(lesson, lessons): number[]` — dersin kendisi dahil (tekrar dersinde: öncesindeki) tüm derslerin `drill` notaları, tekrarsız, artan sırada.
- Produces: `lessonScreens` çıktısına `{ type: 'mix' }` (anahtarsız) ya da tekrar dersinde `{ type: 'mix', key: '<id>:mix' }`; `stepKeys` tekrar derslerinde `'<id>:mix'`'i ilk anahtar olarak ekler.
- Tekrar dersleri (`review: true`, `part` çevresindeki grupla aynı, ayrı başlık açmasın): `v1` "Tekrar: sağ el" (`r3`'ten sonra, `songs: ['buns', 'lamb']`), `v2` "Tekrar: sağ el 2" (`r4`'ten sonra, `songs: ['star']`), `v3` "Tekrar: sol el" (`l3`'ten sonra, `songs: ['lwalk']`), `v4` "Tekrar: iki el" (`b3`'ten sonra, `songs: ['ode2']`); her birinin `text` alanı tek cümle: yeni nota olmadığını söyler.

- [ ] **Step 1: Testler**

```js
test('mix: çok notalı derste drill sonrası gelir, tek notalıda gelmez', () => {
  const types = id => ctx.lessonScreens(LESSONS.find(l => l.id === id), LESSONS).map(s => s.type);
  assert.ok(types('r3').indexOf('mix') === types('r3').indexOf('drill') + 1);
  assert.ok(!types('r1').includes('mix') && !types('l1').includes('mix'));
});
test('mix yıldız vermez, tekrar dersinde verir', () => {
  assert.ok(!ctx.stepKeys(LESSONS.find(l => l.id === 'r3')).includes('r3:mix'));
  assert.equal(ctx.stepKeys(LESSONS.find(l => l.id === 'v1'))[0], 'v1:mix');
});
test('mixPool: öğrenilen tüm notalar, tekrarsız ve sıralı', () => {
  const p = ctx.mixPool(LESSONS.find(l => l.id === 'r3'), LESSONS);
  assert.deepEqual(p, [60, 62, 64, 65, 67]);
});
test('araya eklenen tekrar dersi, başlanmış dersi kilitlemez', () => {
  const i = LESSONS.findIndex(l => l.id === 'r4');
  const old = ctx.loadProgress(JSON.stringify({ done: ['r1', 'r2', 'r3', 't1', 'r4:drill'], weak: {} }));
  assert.equal(ctx.isOpen(old, LESSONS, i), true);
});
```

- [ ] **Step 2: Çalıştır, düştüğünü gör.**
- [ ] **Step 3: `core.js`:** `mixPool` yaz; `lessonScreens`'te `drill` ekranından hemen sonra, `mixPool(...).length >= 3` iken `mix` ekranını ekle (tekrar derslerinde `learn` sonrası, `key` ile); `stepKeys` tekrar derslerinde `'mix'`'i başa ekler.
- [ ] **Step 4: `lessons.js`:** dört tekrar dersini yukarıdaki sıraya ekle.
- [ ] **Step 5: `app.js`:** `function mix(id)` — `drill`'in yapısıyla aynı, `cards(mixPool(l, LESSONS), () => count < 2, ...)`, hedef 16 doğru (tekrar dersinde 20); bitince tekrar dersinde `complete([`${id}:mix`], stars)`, diğerinde yalnız sonuç yıldızı gösterilir (kaydedilmez). `lesson()` yönlendirmesine `if (s.type === 'mix') return mix(id);` ekle. `play()` içindeki `complete([...])` çağrısında eşleşen dersleri `!l.review` ile süz ve `lessonId` verilmişse `${lessonId}:${id}` anahtarını da ekle (tekrarsız).
- [ ] **Step 6:** `node --test` → `fail 0`; `node --check app.js` hatasız.
- [ ] **Step 7: Commit:** `feat: mix screen and review lessons`.

### Task 4: Parça bölümleri

**Files:**
- Modify: `core.js` (`songBeats`, `sections`, `lessonScreens`), `app.js` (`play`, `lesson` yönlendirmesi)
- Test: `test/course.test.js` (liste satırına `songBeats, sections` ekle)

**Interfaces:**
- Produces: `function songBeats(song): number` (iki elin en uzunu, vuruş) — `play()`'deki `total` hesabı bunu kullanır.
- Produces: `function sections(total: number): {from: number, to: number}[]` — `total < 16` ise `[]`; yoksa parçayı `size = Math.max(8, Math.ceil(total / 4 / 4) * 4)` vuruşluk bölümlere ayırır (en çok 4), bölümler `0`'dan `total`'e kesintisiz, son bölüm kalanı alır.
- Produces: `lessonScreens`, dersin **ilk parçası** için, parça ekranından önce `{ type: 'part', song: id, from, to }` (anahtarsız) bölüm ekranlarını ekler.
- `play({ song, lesson, from, to })`: `from`/`to` (vuruş) verilirse yalnız o aralıktaki olaylar çalınır.

- [ ] **Step 1: Testler**

```js
test('bölümler: kısa parça bölünmez, uzun parça en çok 4 parça ve eksiksiz', () => {
  assert.deepEqual(ctx.sections(12), []);
  assert.deepEqual(ctx.sections(32).map(s => [s.from, s.to]), [[0, 8], [8, 16], [16, 24], [24, 32]]);
  for (const total of [16, 20, 36, 48, 64]) {
    const s = ctx.sections(total);
    assert.ok(s.length >= 1 && s.length <= 4);
    assert.equal(s[0].from, 0); assert.equal(s.at(-1).to, total);
    s.slice(1).forEach((x, i) => assert.equal(x.from, s[i].to));
  }
});
test('yalnız dersin ilk parçası bölünür, bölümler yıldız anahtarı taşımaz', () => {
  const s = ctx.lessonScreens(LESSONS.find(l => l.id === 'r3'), LESSONS);
  const parts = s.filter(x => x.type === 'part');
  assert.ok(parts.length >= 2 && parts.every(x => x.song === 'lamb' && !x.key));
  assert.deepEqual(ctx.stepKeys(LESSONS.find(l => l.id === 'r3')), ['r3:drill', 'r3:lamb', 'r3:ode']);
});
```

- [ ] **Step 2: Çalıştır, düştüğünü gör.**
- [ ] **Step 3: `core.js`:** `songBeats` ve `sections`'ı yaz; `lessonScreens`'te her dersin ilk parçası için bölüm ekranlarını ekle (`SONGS` çalışma anında erişilir).
- [ ] **Step 4: `app.js` `play`:** `lo` = `from` sonrası ilk olay indeksi, `hi` = `to` öncesi son olayın sonrası. `at` `lo`'dan başlar; `restart` `at = lo` yapar; bitiş koşulu `at >= hi`; bölüm modunda yıldız kaydedilmez, "Bölüm bitti" ve `Devam` gösterilir; `lo`'dan önceki notalar işaretlenmez. `lesson()` yönlendirmesi: `if (s.type === 'part') return play({ song: s.song, lesson: id, from: s.from, to: s.to });`.
- [ ] **Step 5:** `node --test` → `fail 0`; `node --check app.js`.
- [ ] **Step 6: Commit:** `feat: songs split into short sections`.

### Task 5: Yayın ve kayıt

**Files:** `index.html`, `NOTLAR.md`, spec belgesi

- [ ] **Step 1:** Spec belgesindeki "Veri" ve "Eski ilerleme" bölümlerini yukarıdaki "Spec'ten sapmalar"a göre düzelt.
- [ ] **Step 2:** `NOTLAR.md`'ye yapılanları (şerit düzeltmesi, parçalı dersler, tekrar dersleri) ve "iPhone'da bakılacaklar"ı ekle: şerit ölçü çizgisinde zıplıyor mu, bölümler, tekrar dersleri, `r1`/`l1` parçaları.
- [ ] **Step 3:** `?v=` sayılarını artır (`core.js`, `lessons.js`, `app.js`); `node --test` ve `node --check app.js`; commit; `git push origin main`.
- [ ] **Step 4: Canlıda doğrula:** yayından birkaç dakika sonra `curl` ile `?v=` sayılarını kontrol et; tarayıcıda canlı siteyi aç, konsolda hata olmadığını ve `r1`'in ekranlarının (Devam/Geç ile) sonuna kadar gidildiğini gör.
