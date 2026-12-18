const test = require('node:test'), assert = require('node:assert'), fs = require('fs');
const src = ['core.js', 'lessons.js'].map(f => fs.readFileSync(__dirname + '/../' + f, 'utf8')).join('\n');
const c = new Function(src + ";return { midiToSong, detectPitch, detectPitchWide, freqToMidi, noteX, slideX, barBeats, analyzePlay, parse, SONGS, LESSONS, lessonScreens }")();
const hz = m => 440 * 2 ** ((m - 69) / 12);
const tone = (m, sr, n, h = [1, .5, .3]) => Float32Array.from({ length: n }, (_, i) => h.reduce((s, a, k) => s + a * .1 * Math.sin(2 * Math.PI * hz(m) * (k + 1) * i / sr), 0));

test('geniş aralık: Do2..Do6, zayıf ana sesle de, iki örnekleme hızı', () => {
  for (const sr of [44100, 48000]) for (const m of [36, 37, 38, 40, 41, 43, 48, 55, 60, 69, 79, 84])
    for (const h of [[1, .5, .3], [.2, 1, .7, .4], [0, 1, .7, .5]])
      assert.equal(c.freqToMidi(c.detectPitchWide(tone(m, sr, 4096, h), sr)), m, `${m} @${sr} ${h}`);
});
test('geniş aralık: sessizlik nota değildir', () => assert.equal(c.detectPitchWide(new Float32Array(4096), 48000), null));
test('eski aralık (100-1000 Hz) değişmedi', () => assert.equal(c.detectPitch(tone(36, 44100, 2048), 44100), null));

test('parse: diyez, bemol, üçleme; yazım korunur (Si♭ si harfinde)', () => {
  const [a, b, d] = c.parse('F#4 Bb4:1/3 C4');
  assert.deepEqual([a.m, a.step, a.acc], [66, 31, 1]);
  assert.deepEqual([b.m, b.step, b.acc], [70, 34, -1]);
  assert.ok(Math.abs(b.beats - 1 / 3) < 1e-12); assert.equal(d.acc, 0);
});

test('şerit: ölçü ve anakruz konumu, eski 4/4 davranışı korunur', () => {
  assert.equal(c.noteX(3.5), 3.5 * 38); assert.equal(c.noteX(4), 4 * 38 + 12); assert.equal(c.noteX(8), 8 * 38 + 24);
  assert.equal(c.noteX(0.5, 3, 1, 38), 0.5 * 38);          // anakruz: çizgi öncesi boşluk yok
  assert.equal(c.noteX(1, 3, 1, 38), 38 + 12);             // ilk çizgiden sonra
  assert.equal(c.noteX(4, 3, 1, 38), 4 * 38 + 24);
  assert.deepEqual(c.barBeats(12, 3, 1), [1, 4, 7, 10]); assert.deepEqual(c.barBeats(8), [4]);
});
test('şerit hep ileri ve sıçramasız: her ölçü/ölçek', () => {
  for (const [bar, pick, scale] of [[4, 0, 38], [3, 1, 38], [1.5, .5, 152], [2, 0, 152]])
    for (let b = 0; b < 30; b += 0.01) {
      const d = c.slideX(b + 0.01, bar, pick, scale) - c.slideX(b, bar, pick, scale);
      assert.ok(d >= 0 && d < scale * 0.01 + 1.3, `${bar}/${pick}/${scale} ${b.toFixed(2)}: ${d}`);
    }
});

test('geri bildirim: erken/geç, dalgalanma, zorlanılan nota, doğruluk', () => {
  const beats = Array.from({ length: 10 }, (_, i) => i), label = i => 'N' + i;
  const hits = beats.map(i => ({ i, t: i * 500 + 100, off: 100 + (i % 2 ? 5 : -5), clean: i > 0 }));
  const r = c.analyzePlay({ beats, hits, wrong: [], miss: [], tempo: true, label, stars: 3 });
  assert.equal(r.acc, 100); assert.equal(r.bias, 100); assert.ok(r.cv < 0.01);
  assert.ok(r.tips.some(x => x.includes('geç')), r.tips.join('|'));
  const w = c.analyzePlay({ beats, hits: hits.slice(0, 6), wrong: [{ i: 6 }, { i: 6 }, { i: 7 }], miss: [6, 7, 8, 9], tempo: false, label, stars: 1 });
  assert.equal(w.acc, 46); assert.ok(w.worst.includes('N6')); assert.ok(w.tips.some(x => x.includes('Çok hata')));
});
test('geri bildirim: temiz çalış övülür', () => {
  const beats = [0, 1, 2, 3, 4, 5], hits = beats.map(i => ({ i, t: i * 500, off: 0, clean: i > 0 }));
  const r = c.analyzePlay({ beats, hits, wrong: [], miss: [], tempo: true, label: String, stars: 3 });
  assert.ok(r.tips[0].includes('Temiz'));
});

test('yeni dersler: kilit sırası, her ders parçayla biter, parça kimlikleri var', () => {
  const ids = c.LESSONS.map(l => l.id);
  for (const id of ['g1', 'g2', 'g3', 'g4', 'v5', 'o1', 'o2', 'o3', 'p1', 'p2', 'p3', 'p4', 'p5', 'p6']) assert.ok(ids.includes(id), id);
  for (const id of ['g1', 'p6']) assert.ok(c.lessonScreens(c.LESSONS.find(l => l.id === id), c.LESSONS).at(-1).type === 'end');
});

// --- MIDI import ---
const vl = n => { const o = [n & 127]; while ((n >>= 7)) o.unshift((n & 127) | 128); return o; };
const midi = (div, tracks) => {
  const be = (n, b) => Array.from({ length: b }, (_, i) => (n >> (8 * (b - 1 - i))) & 255);
  const trk = ev => { const body = ev.flat(Infinity); return [...'MTrk'].map(c => c.charCodeAt(0)).concat(be(body.length, 4), body); };
  const bytes = [...'MThd'].map(c => c.charCodeAt(0)).concat(be(6, 4), be(1, 2), be(tracks.length, 2), be(div, 2), ...tracks.map(trk));
  return Uint8Array.from(bytes);
};
const ON = (d, n) => [vl(d), 0x90, n, 80], OFF = (d, n) => [vl(d), 0x80, n, 0];
test('MIDI: sağ/sol el, süreler, tempo ve ölçü', () => {
  const file = midi(480, [
    [[0, 0xFF, 0x51, 3, 0x07, 0xA1, 0x20], [0, 0xFF, 0x58, 4, 3, 2, 24, 8],          // 120 bpm, 3/4
      ON(0, 60), OFF(480, 60), ON(0, 64), OFF(480, 64), ON(0, 67), OFF(480, 67), [0, 0xFF, 0x2F, 0]], // C4 E4 G4 (bir ölçü)
    [ON(0, 48), OFF(1440, 48), [0, 0xFF, 0x2F, 0]]]);                                  // sol el: C3, 3 vuruş
  const s = c.midiToSong ? c.midiToSong(file) : null;
  assert.equal(s.right, 'C4:1 E4:1 G4:1'); assert.equal(s.left, 'C3:3'); assert.equal(s.bar, 3); assert.equal(s.bpm, 120);
});
test('MIDI: akorda sağda üst, solda alt nota; es; bozuk dosya reddedilir', () => {
  const file = midi(96, [[ON(0, 60), ON(0, 64), ON(0, 67), OFF(96, 60), OFF(0, 64), OFF(0, 67), ON(96, 72), OFF(96, 72), [0, 0xFF, 0x2F, 0]]]);
  const s = c.midiToSong(file);
  assert.ok(s.right.startsWith('G4:1 r:1 C5:1'), s.right); assert.ok(s.left === undefined || s.left.includes('C4') === false);
  assert.throws(() => c.midiToSong(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])), /MIDI/);
});
