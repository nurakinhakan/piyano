const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm');
const core = fs.readFileSync(__dirname + '/../core.js', 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(core, ctx);
const hz = m => 440 * 2 ** ((m - 69) / 12);
const tone = (m, sr) => Float32Array.from({length: 2048}, (_, i) =>
  [1, .8, .5].reduce((s, a, h) => s + a * .2 * Math.sin(2 * Math.PI * hz(m) * (h + 1) * i / sr), 0));

test('C4-G5 natürelleri, harmonikli, 44.1k ve 48k', () => {
  for (const sr of [44100, 48000]) for (const m of [60,62,64,65,67,69,71,72,74,76,77,79])
    assert.equal(ctx.freqToMidi(ctx.detectPitch(tone(m, sr), sr)), m);
});
test('sessizlik ve gürültü nota değildir', () => {
  assert.equal(ctx.detectPitch(new Float32Array(2048), 48000), null);
  let x = 1; const noise = Float32Array.from({length: 2048}, () => ((x = x * 16807 % 2147483647) / 2147483647 - .5) * .3);
  assert.equal(ctx.detectPitch(noise, 48000), null);
});
test('tutulan ses bir kez, yeni vuruş tekrar sayılır', () => {
  const g = ctx.createNoteGate();
  const run = (m, levels) => levels.map(r => g(m, r)).filter(v => v !== null);
  assert.deepEqual(run(64, [.2,.2,.2,.18,.15,.12,.1]), [64]);
  assert.deepEqual(run(64, [.25,.24,.22]), [64]);
  assert.deepEqual(run(null, Array(12).fill(0)).concat(run(64, [.1,.1,.1])), [64]);
  assert.deepEqual(run(65, [.1,.1]), []);
});
test('bozuk kayıt sıfırlanır', () => {
  for (const t of [null, '{', '{"right":"a"}'])
    assert.equal(JSON.stringify(ctx.loadStats(t)), '{"right":0,"wrong":0,"totalMs":0}');
});

// plays [midi, rms] frames through a fresh gate and returns the counted notes
const heard = frames => { const g = ctx.createNoteGate(); return frames.map(([m, r]) => g(m, r)).filter(v => v !== null); };
const times = (n, m, r) => Array.from({length: n}, () => [m, r]);
const struckE = [...times(6, 64, .2), ...times(6, 64, .05)];

test('sessizlik eşiğinde dalgalanan kuyruk tekrar sayılmaz', () => {
  const hover = Array.from({length: 20}, () => [[null, .00056], ...times(3, 64, .00084)]).flat();
  assert.deepEqual(heard([...struckE, ...times(6, 64, .00084), ...hover]), [64]);
});
test('sönerken oktav sıçraması yeni nota değildir', () => {
  assert.deepEqual(heard([...struckE, ...times(6, 76, .045), ...times(6, 64, .04)]), [64]);
});
test('tek bir gürültü patlaması sonradan notayı tekrar saydırmaz', () => {
  assert.deepEqual(heard([...struckE, ...times(3, null, .12), ...times(10, null, .05), ...times(6, 64, .045)]), [64]);
});

test('atakta bir anlık oktav hatası doğru notayı kilitlemez', () => {
  assert.deepEqual(heard([...times(3, 60, .1), ...times(12, 48, .1)]), [60, 48]);
});
test('yumuşak yeniden basış sayılır', () => {
  assert.deepEqual(heard([...times(6, 64, .05), ...times(8, 64, .012), ...times(6, 64, .017)]), [64, 64]);
});

test('telefondan uzaktaki kısık piyano sesi de duyulur', () => {
  const quiet = tone(64, 48000).map(v => v * .02); // rms about 0.004
  assert.equal(ctx.freqToMidi(ctx.detectPitch(quiet, 48000)), 64);
  assert.deepEqual(heard([...times(6, 64, .004), ...times(12, null, 0), ...times(6, 64, .004)]), [64, 64]);
});

test('telefonda görülen en zayıf seviye (binde 1) de duyulur', () => {
  const faint = tone(62, 48000).map(v => v * .005); // rms about 0.001
  assert.equal(ctx.freqToMidi(ctx.detectPitch(faint, 48000)), 62);
  assert.deepEqual(heard([...times(6, 62, .001), ...times(12, null, 0), ...times(6, 62, .001)]), [62, 62]);
});
