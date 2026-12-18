const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
// loaded as a function: a vm context makes the audio loops several times slower
const src = ['core.js', 'lessons.js'].map(f => fs.readFileSync(__dirname + '/../' + f, 'utf8')).join('\n');
const { ctx, SONGS, LESSONS } = new Function(src + ';return { SONGS, LESSONS, ctx: { detectPitch, freqToMidi, hear, createFollower, scoreTaps, loadProgress, parse, events, ratioStars, rhythmStars, stepStars, setStars, lessonStars, isOpen, localDay, bumpStreak, streakNow, stepKeys, lessonScreens, startScreen, soundingAt, noteX, slideX, mixPool, songBeats, sections } }')();
const hz = m => 440 * 2 ** ((m - 69) / 12);
const mix = (midis, sr, n = 8192) => Float32Array.from({length: n}, (_, i) =>
  midis.reduce((t, m) => t + [1, .6, .35].reduce((s, a, h) => s + a * .15 * Math.sin(2 * Math.PI * hz(m) * (h + 1) * i / sr + m), 0), 0));
const sounding = (buf, sr, m) => ctx.hear(buf, sr, m).on;

test('sol el notaları (C3-B3) tanınır', () => {
  for (const sr of [44100, 48000]) for (const m of [48,50,52,53,55,57,59])
    assert.equal(ctx.freqToMidi(ctx.detectPitch(mix([m], sr, 2048), sr)), m);
});

test('iki el parçalarındaki her birliktelik: ikisi çalınınca tanınır, biri eksikse tanınmaz', () => {
  let pairs = 0;
  for (const song of SONGS) for (const e of ctx.events(song)) {
    if (e.notes.length < 2) continue;
    pairs++;
    for (const sr of [44100, 48000]) {
      const all = mix(e.notes, sr);
      for (const m of e.notes) {
        assert.ok(sounding(all, sr, m), `${song.title} ${e.notes}: ${m} duyulmalı`);
        const without = mix(e.notes.filter(x => x !== m), sr);
        assert.ok(!sounding(without, sr, m), `${song.title} ${e.notes}: ${m} yokken duyulmamalı`);
      }
    }
  }
  assert.ok(pairs > 10);
});

// frames: [seconds-less level of C3, level of E4, how many frames]
const drive = (f, notes, segments) => segments.reduce((hits, [c, e, n]) => {
  for (let i = 0; i < n; i++) if (f(notes, { 48: { level: c, on: c > .01 }, 64: { level: e, on: e > .01 } })) hits++;
  return hits;
}, 0);
test('izleyici: yeni vuruş gerekir, tutulan ve yükselmeye devam eden ses ikinci kez ilerletmez', () => {
  const f = ctx.createFollower();
  assert.equal(drive(f, [48, 64], [[0, 0, 5], [.03, .03, 3], [.08, .08, 4], [.1, .1, 4], [.08, .08, 20]]), 1);
  assert.equal(drive(f, [64], [[.07, .06, 20]]), 0);
  assert.equal(drive(f, [64], [[.07, .12, 6]]), 1);
});
test('izleyici: arada beklenmeyen nota sustuktan sonra yeniden basılınca sayılır', () => {
  const f = ctx.createFollower();
  assert.equal(drive(f, [48], [[0, 0, 3], [.2, 0, 20]]), 1);
  assert.equal(drive(f, [64], [[.05, .1, 20]]), 1);
  assert.equal(drive(f, [48], [[0, .02, 20], [.1, .02, 6]]), 1);
});

test('parçalar: ölçüler dolu (bar/pick), eller eşit uzunlukta, ayırt edilemeyen aralık yok', () => {
  for (const song of SONGS) {
    const bar = song.bar || 4, pick = song.pick || 0, e = 1e-9;
    const lengths = [song.right, song.left].filter(Boolean).map(hand => {
      let t = 0;
      for (const n of ctx.parse(hand)) {
        if (t >= pick - e) assert.ok(Math.floor((t - pick) / bar + e) === Math.ceil((t + n.beats - pick) / bar - e) - 1, `${song.title}: ölçü taşması ${t}`);
        assert.ok(n.m === null || (n.m >= 36 && n.m <= 84), `${song.title}: aralık dışı ${n.m}`);
        t += n.beats;
      }
      assert.ok(Math.abs((t - pick) / bar - Math.round((t - pick) / bar)) < 1e-6, `${song.title}: son ölçü dolu değil (${t})`);
      return t;
    });
    if (lengths.length > 1) assert.ok(Math.abs(lengths[0] - lengths[1]) < 1e-9, song.title);
    for (const ev of ctx.events(song)) if (ev.notes.length > 1)
      assert.ok(![12, 19, 24].includes(Math.abs(ev.notes[1] - ev.notes[0])), `${song.title} ${ev.notes}`);
  }
});

test('dersler var olan parçalara bağlanır ve kimlikleri tektir', () => {
  assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length);
  for (const l of LESSONS) {
    for (const s of l.songs || []) assert.ok(SONGS.some(x => x.id === s), `${l.id}: ${s}`);
    assert.ok(l.text && l.title && (l.drill || l.songs || l.rhythm), l.id);
  }
});

test('ritim puanlaması: her vuruş bir kez eşleşir', () => {
  assert.equal(ctx.scoreTaps([0, 1000, 2000], [20, 1100, 2600], 180), 2);
  assert.equal(ctx.scoreTaps([0, 100], [50], 180), 1);
});

test('bozuk ilerleme kaydı sıfırlanır', () => {
  for (const t of [null, '{', '{"done":5}', '{"done":[],"weak":null}'])
    assert.equal(JSON.stringify(ctx.loadProgress(t)), '{"done":[],"weak":{},"stars":{},"lastDay":"","streak":0}');
  assert.equal(JSON.stringify(ctx.loadProgress('{"done":["a"],"weak":{"60":2}}')), '{"done":["a"],"weak":{"60":2},"stars":{},"lastDay":"","streak":0}');
});

test('tutulan basın üst sesleri basılmamış notayı çaldırmaz (Do3 tutulurken Sol4, beklenen Do4)', () => {
  const f = ctx.createFollower(), sr = 48000;
  const frame = midis => ({ 60: ctx.hear(mix(midis, sr), sr, 60), 48: ctx.hear(mix(midis, sr), sr, 48) });
  let hits = 0;
  for (const midis of [[], [48], [48, 67]]) for (let i = 0; i < 20; i++) {
    const hit = f([60], frame(midis));
    if (hit && midis.includes(67)) hits++;
    if (midis.length === 1 && i === 0) f([48], frame(midis));
  }
  assert.equal(hits, 0);
});

// slide the analysis window over a timeline, 60 frames a second
function performance_(strikes, expectations, seconds = 2) {
  const sr = 48000, size = 8192, f = ctx.createFollower();
  const signal = Float32Array.from({length: sr * seconds + size}, (_, i) => {
    const t = (i - size) / sr;
    return strikes.reduce((sum, [at, m]) => sum + (t < at ? 0 : [1, .6, .5, .3, .3, .35, .2, .2, .2].reduce((s, a, h) =>
      s + a * .12 * Math.min(1, (t - at) / .01) * Math.exp(-(t - at) / 2) * Math.sin(2 * Math.PI * hz(m) * (h + 1) * t + m), 0)), 0);
  });
  const watched = [...new Set([...expectations.flat(), ...strikes.map(s => s[1])])];
  let next = 0;
  for (let end = size; end <= signal.length && next < expectations.length; end += 800) {
    const window = signal.subarray(end - size, end), levels = {};
    for (const m of watched) levels[m] = ctx.hear(window, sr, m);
    if (f(expectations[next], levels)) next++;
  }
  return next;
}
test('kalın Do’nun üst sesleri basılmamış Sol’ü çaldırmaz', () => {
  assert.equal(performance_([[.2, 48], [.2, 64]], [[48, 64], [67]]), 1);
  assert.equal(performance_([[.2, 48], [.2, 64], [.8, 67]], [[48, 64], [67]]), 2);
});
test('iki el 0,3 saniye arayla basılsa da sayılır', () => {
  assert.equal(performance_([[.2, 48], [.5, 64]], [[48, 64]]), 1);
});

test('iki el parçaları baştan sona: her olay bir kez ilerler', () => {
  const sr = 48000, size = 8192, beatSec = .5;
  for (const song of SONGS) {
    const list = ctx.events(song);
    if (!list.some(e => e.notes.length > 1)) continue;
    // a key is released a little early, as a finger must lift before pressing it again
    const keys = [];
    for (const hand of [song.left, song.right]) {
      let t = 0;
      for (const n of hand ? ctx.parse(hand) : []) {
        if (n.m !== null) keys.push({ m: n.m, at: .2 + t * beatSec, dur: n.beats * beatSec * .85 });
        t += n.beats;
      }
    }
    const signal = new Float32Array(size + Math.ceil(sr * (list.at(-1).beat * beatSec + 3)));
    for (const { m, at, dur } of keys) {
      const from = size + Math.round(at * sr), n = Math.round((dur + .08) * sr);
      for (let i = 0; i < n && from + i < signal.length; i++) {
        const t = i / sr, env = Math.min(1, t / .01) * Math.exp(-t / 1.2) * Math.min(1, Math.max(0, (dur + .08 - t) / .08));
        [1, .6, .35].forEach((a, h) => signal[from + i] += a * .15 * env * Math.sin(2 * Math.PI * hz(m) * (h + 1) * t + m));
      }
    }
    const f = ctx.createFollower(), watched = [...new Set(list.flatMap(e => e.notes))], times = [];
    for (let end = size; end <= signal.length && times.length < list.length; end += 800) {
      const window = signal.subarray(end - size, end), heardNow = {};
      for (const m of watched) heardNow[m] = ctx.hear(window, sr, m);
      if (f(list[times.length].notes, heardNow)) times.push((end - size) / sr - .2);
    }
    // each advance must happen at its own onset: not early, at most 0.3 s late
    const wrong = list.findIndex((e, i) => !(times[i] - e.beat * beatSec >= 0 && times[i] - e.beat * beatSec < .3));
    assert.equal(wrong, -1, `${song.title}: olay ${wrong} (${list[wrong]?.notes}) ${times[wrong]?.toFixed(2)}s, beklenen ${list[wrong]?.beat * beatSec}s`);
  }
});

test('kısık iki sesli çalış da tanınır', () => {
  const quiet = mix([48, 64], 48000).map(v => v * .02);
  for (const m of [48, 64]) assert.ok(ctx.hear(quiet, 48000, m).on, String(m));
});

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

test('kilit: biten, öncesi biten ya da başlanmış ders açık', () => {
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

test('ders ekranları: metin, yalnız yeni notalar, adımlar, son', () => {
  const l = LESSONS.find(x => x.id === 'r2'), s = ctx.lessonScreens(l, LESSONS);
  assert.deepEqual(s.map(x => x.type), ['learn', 'learn', 'learn', 'press', 'drill', 'mix', 'part', 'part', 'song', 'end']);
  assert.deepEqual(s[3].notes, [62, 64]);
  assert.deepEqual(ctx.stepKeys(l), ['r2:drill', 'r2:buns']);
  assert.equal(s[8].key, 'r2:buns');
});

test('yarım ders yıldızsız adımdan sürer, yeni ve bitmiş ders baştan', () => {
  const l = LESSONS.find(x => x.id === 'r2'), s = ctx.lessonScreens(l, LESSONS);
  const at = done => ctx.startScreen(s, ctx.loadProgress(JSON.stringify({ done, weak: {} })), l);
  assert.deepEqual([at([]), at(['r2:drill']), at(['r2:drill', 'r2:buns'])], [0, 6, 0]);  // devam, parçanın ilk bölümünden başlar
});

test('şu an duyulan notalar iki elden', () => {
  const song = { right: 'E4 r D4:2', left: 'C3:4' };
  assert.deepEqual([0, 1.5, 2.9, 4].map(b => ctx.soundingAt(song, b)), [[64, 48], [48], [62, 48], []]);
});

test('şerit konumu sürekli ve geri gitmez (ölçü çizgisinde sıçrama yok)', () => {
  for (let b = 0; b < 40; b += 0.01) {
    const d = ctx.slideX(b + 0.01) - ctx.slideX(b);
    assert.ok(d >= 0 && d < 1, `${b.toFixed(2)}: ${d}`);
  }
});
test('şerit, her nota konumundan tam geçer', () => {
  for (let k = 0; k <= 80; k++) assert.equal(ctx.slideX(k / 2), ctx.noteX(k / 2));
});

test('her ders en az bir parçayla biter', () => {
  for (const l of LESSONS.filter(x => !x.review)) assert.ok(l.songs && l.songs.length, l.id);
});

test('mix: drill sonrası gelir; yalnız tek nota biliniyorsa (r1) gelmez', () => {
  const types = id => ctx.lessonScreens(LESSONS.find(l => l.id === id), LESSONS).map(s => s.type);
  assert.equal(types('r3').indexOf('mix'), types('r3').indexOf('drill') + 1);
  assert.ok(!types('r1').includes('mix'));
  assert.ok(types('l1').includes('mix'), 'l1 havuzu önceki sağ el notalarını da içerir');
});
test('mix yıldız vermez, tekrar dersinde verir', () => {
  assert.ok(!ctx.stepKeys(LESSONS.find(l => l.id === 'r3')).includes('r3:mix'));
  assert.equal(ctx.stepKeys(LESSONS.find(l => l.id === 'v1'))[0], 'v1:mix');
});
test('mixPool: öğrenilen tüm notalar, tekrarsız ve sıralı', () => {
  assert.deepEqual(ctx.mixPool(LESSONS.find(l => l.id === 'r3'), LESSONS), [60, 62, 64, 65, 67]);
  assert.deepEqual(ctx.mixPool(LESSONS.find(l => l.id === 'v1'), LESSONS), [60, 62, 64, 65, 67]);
});
test('araya eklenen tekrar dersi, başlanmış dersi kilitlemez', () => {
  const i = LESSONS.findIndex(l => l.id === 'r4');
  const old = ctx.loadProgress(JSON.stringify({ done: ['r1', 'r2', 'r3', 't1', 'r4:drill'], weak: {} }));
  assert.equal(ctx.isOpen(old, LESSONS, i), true);
});
test('tekrar dersleri ayrı başlık açmaz ve sırada yerindedir', () => {
  const ids = LESSONS.map(l => l.id);
  assert.deepEqual(ids.filter(id => id.startsWith('v')), ['v1', 'v2', 'v3', 'v4', 'v5']);
  assert.equal(ids[ids.indexOf('g4') + 1], 'v5');
  assert.equal(ids[ids.indexOf('r3') + 1], 'v1'); assert.equal(ids[ids.indexOf('r4') + 1], 'v2');
  assert.equal(ids[ids.indexOf('l3') + 1], 'v3'); assert.equal(ids[ids.indexOf('b3') + 1], 'v4');
  LESSONS.forEach((l, i) => { if (l.review) assert.equal(l.part, LESSONS[i - 1].part); });
});

test('bölümler: kısa parça bölünmez, uzun parça en çok 4 parça ve eksiksiz', () => {
  assert.deepEqual(ctx.sections(12), []);
  assert.deepEqual(ctx.sections(32).map(s => [s.from, s.to]), [[0, 8], [8, 16], [16, 24], [24, 32]]);
  for (const total of [16, 20, 36, 48, 64]) {
    const s = ctx.sections(total);
    assert.ok(s.length >= 1 && s.length <= 4, `${total}: ${s.length}`);
    assert.equal(s[0].from, 0); assert.equal(s.at(-1).to, total);
    s.slice(1).forEach((x, i) => assert.equal(x.from, s[i].to));
  }
});
test('songBeats: iki elin en uzunu', () => {
  assert.equal(ctx.songBeats(SONGS.find(x => x.id === 'ode')), 32);
  assert.equal(ctx.songBeats(SONGS.find(x => x.id === 'pass')), 32);
});
test('yalnız dersin ilk parçası bölünür, bölümler yıldız anahtarı taşımaz', () => {
  const l = LESSONS.find(x => x.id === 'r3'), s = ctx.lessonScreens(l, LESSONS);
  const parts = s.filter(x => x.type === 'part');
  assert.ok(parts.length >= 2 && parts.every(x => x.song === 'lamb' && !x.key));
  assert.ok(s.findIndex(x => x.type === 'part') < s.findIndex(x => x.key === 'r3:lamb'));
  assert.deepEqual(ctx.stepKeys(l), ['r3:drill', 'r3:lamb', 'r3:ode']);
  assert.ok(!s.some(x => x.type === 'part' && x.song === 'ode'));
});
test('kısa parçası olan derste bölüm ekranı çıkmaz', () => {
  assert.ok(!ctx.lessonScreens(LESSONS.find(x => x.id === 'r1'), LESSONS).some(x => x.type === 'part'));
});

test('bölüm ekranları kaçıncı bölüm olduğunu bilir', () => {
  const parts = ctx.lessonScreens(LESSONS.find(x => x.id === 'r3'), LESSONS).filter(x => x.type === 'part');
  assert.deepEqual(parts.map(p => [p.k, p.of]), parts.map((_, i) => [i + 1, parts.length]));
});
