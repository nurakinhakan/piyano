const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm');
const ctx = {}; vm.createContext(ctx);
for (const f of ['core.js', 'lessons.js']) vm.runInContext(fs.readFileSync(__dirname + '/../' + f, 'utf8'), ctx);
const { SONGS, LESSONS } = vm.runInContext('({SONGS, LESSONS})', ctx);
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

test('parçalar: 4/4 ölçüler dolu, eller eşit uzunlukta, ayırt edilemeyen aralık yok', () => {
  for (const song of SONGS) {
    const lengths = [song.right, song.left].filter(Boolean).map(hand => {
      let t = 0;
      for (const n of ctx.parse(hand)) {
        assert.ok(Math.floor(t / 4) === Math.ceil((t + n.beats) / 4) - 1, `${song.title}: ölçü taşması ${t}`);
        assert.ok(n.m === null || (n.m >= 48 && n.m <= 79), `${song.title}: aralık dışı ${n.m}`);
        t += n.beats;
      }
      assert.equal(t % 4, 0, song.title);
      return t;
    });
    if (lengths.length > 1) assert.equal(lengths[0], lengths[1], song.title);
    for (const e of ctx.events(song)) if (e.notes.length > 1)
      assert.ok(![12, 19, 24].includes(Math.abs(e.notes[1] - e.notes[0])), `${song.title} ${e.notes}`);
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
    assert.equal(JSON.stringify(ctx.loadProgress(t)), '{"done":[],"weak":{}}');
  assert.equal(JSON.stringify(ctx.loadProgress('{"done":["a"],"weak":{"60":2}}')), '{"done":["a"],"weak":{"60":2}}');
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
