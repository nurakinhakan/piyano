const test = require('node:test'), assert = require('node:assert'), fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(__dirname + '/../index.html', 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(html.match(/<script id="core">([\s\S]*?)<\/script>/)[1], ctx);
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
  assert.deepEqual(run(null, [0]).concat(run(64, [.1,.1,.1])), [64]);
  assert.deepEqual(run(65, [.1,.1]), []);
});
test('bozuk kayıt sıfırlanır', () => {
  for (const t of [null, '{', '{"right":"a"}'])
    assert.equal(JSON.stringify(ctx.loadStats(t)), '{"right":0,"wrong":0,"totalMs":0}');
});
