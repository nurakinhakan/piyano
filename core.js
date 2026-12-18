// YIN pitch detection. Default 100-1000 Hz (C3-B5); detectPitchWide covers C2-C6.
function yin(buf, sampleRate, minHz, maxHz) {
  let energy = 0;
  for (const v of buf) energy += v * v;
  if (Math.sqrt(energy / buf.length) < 0.0007) return { hz: null, d: 1 };
  const min = Math.floor(sampleRate / maxHz), max = Math.ceil(sampleRate / minHz), size = buf.length - max - 1;
  const d = [1];
  for (let tau = 1, sum = 0; tau <= max + 1; tau++) {
    let diff = 0;
    for (let i = 0; i < size; i++) diff += (buf[i] - buf[i + tau]) ** 2;
    sum += diff;
    d[tau] = sum ? diff * tau / sum : 1;
  }
  for (let t = min; t <= max; t++) {
    if (d[t] >= 0.15) continue;
    while (t < max && d[t + 1] < d[t]) t++;
    const a = d[t - 1], b = d[t], c = d[t + 1], curve = a - 2 * b + c;
    return { hz: sampleRate / (t + (curve ? (a - c) / (2 * curve) : 0)), d: b };
  }
  return { hz: null, d: 1 };
}
function detectPitch(buf, sampleRate, minHz = 100, maxHz = 1000) { return yin(buf, sampleRate, minHz, maxHz).hz; }
// buf: newest 4096 samples. Normal stage 90-1100 Hz on the newest 2048; low stage 60-95 Hz (C2-F2) needs the long window.
// The low stage wins only when the normal one found nothing or doubted itself (d > .08) and its note is a multiple of the low one.
// shortcut: .08 tuned on synthetic tones plus one real log (C2-E3 scale was right); retune if low notes flip
function detectPitchWide(buf, sampleRate) {
  const H = yin(buf.subarray(buf.length - 2048), sampleRate, 90, 1100), L = yin(buf, sampleRate, 60, 95);
  if (!L.hz) return H.hz;
  if (!H.hz) return L.hz;
  const r = H.hz / L.hz, n = Math.round(r);
  return H.d > 0.08 && n >= 2 && n <= 5 && Math.abs(r - n) < 0.04 * n ? L.hz : H.hz;
}
function freqToMidi(hz) { return Math.round(69 + 12 * Math.log2(hz / 440)); }

// One strike = one note. The same note counts again only after real silence or a new rise in volume.
// shortcut: fixed volume and frame thresholds, tune on the real keyboard if notes double or drop
function createNoteGate() {
  let candidate = null, count = 0, last = null, age = 0, low = 0, struck = 0, quiet = 0;
  return (midi, rms) => {
    quiet = rms < 0.0004 ? quiet + 1 : 0;
    if (quiet >= 10) last = null;
    if (last !== null) {
      if (++age <= 4) low = rms;
      // a rise expires unless the pitch is confirmed soon after it, so a cough does not count
      else if (struck) { if (--struck === 0) low = rms; }
      else if (rms >= low * 1.4 && rms >= 0.001) { struck = 8; count = 0; }
      else low = Math.min(low, rms);
    }
    if (midi !== candidate) { candidate = midi; count = 0; }
    if (midi === null || ++count < 3) return null;
    // without a new strike, the same note or its octave is just the old sound decaying
    if (last !== null && !struck && (midi === last || (Math.abs(midi - last) === 12 && age > 10))) return null;
    last = midi; age = 0; low = rms; struck = 0;
    return midi;
  };
}

function loadStats(text) {
  try {
    const s = JSON.parse(text);
    if ([s.right, s.wrong, s.totalMs].every(n => Number.isFinite(n) && n >= 0))
      return { right: s.right, wrong: s.wrong, totalMs: s.totalMs };
  } catch (e) {}
  return { right: 0, wrong: 0, totalMs: 0 };
}

// Is an expected note sounding? Used for two hands, where one-pitch detection cannot work.
function hear(buf, sampleRate, midi) {
  const f = 440 * 2 ** ((midi - 69) / 12), n = buf.length;
  const amps = [];
  for (let h = 1; h <= 3; h++) {
    const k = 2 * Math.cos(2 * Math.PI * f * h / sampleRate);
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const v = buf[i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / n)) + k * a - b;
      b = a; a = v;
    }
    amps.push(4 * Math.sqrt(Math.max(0, a * a + b * b - k * a * b)) / n);
  }
  let energy = 0;
  for (const v of buf) energy += v * v;
  const rms = Math.sqrt(energy / buf.length), second = [...amps].sort((x, y) => y - x)[1];
  // "on" needs two harmonics: one alone can belong to another note (G3 and D4 share one).
  // "level" is the fundamental, so another note's shared overtone cannot look like a new strike.
  return { level: amps[0], on: rms >= 0.0007 && second >= 0.2 * rms };
}

// heard = {midi: hear(...)} for every note of the song, one call per frame.
// A note "rose" when it is louder than a quarter second ago; the expected notes may rise up to half a second apart.
// shortcut: 1.5x rise and frame windows (15 memory, 30 apart, 12 hold), tune on the real keyboard
function createFollower() {
  const past = {}, streak = {}, rose = {};
  let t = 0, hold = 0;
  return (notes, heard) => {
    t++;
    if (hold) hold--;
    for (const m in heard) {
      const { on, level } = heard[m], floor = past[m]?.length ? Math.min(...past[m]) : 0;
      streak[m] = !hold && on && level >= floor * 1.5 ? (streak[m] || 0) + 1 : 0;
      if (streak[m] >= 3) rose[m] = t;
    }
    const done = notes.every(m => heard[m].on && t - rose[m] < 30);
    // after a strike every level is still climbing inside the analysis window, shared overtones included
    if (done) hold = 12;
    for (const m in heard) {
      if (done) delete rose[m];
      past[m] = hold ? [heard[m].level] : [...(past[m] || []), heard[m].level].slice(-15);
    }
    return done;
  };
}

function scoreTaps(expected, taps, tolerance) {
  const free = [...taps];
  return expected.filter(t => {
    const i = free.findIndex(x => Math.abs(x - t) <= tolerance);
    if (i < 0) return false;
    free.splice(i, 1);
    return true;
  }).length;
}

function loadProgress(text) {
  const fresh = { done: [], weak: {}, stars: {}, lastDay: '', streak: 0 };
  try {
    const p = JSON.parse(text);
    if (Array.isArray(p.done) && p.weak && typeof p.weak === 'object')
      return {
        done: p.done.filter(x => typeof x === 'string'), weak: p.weak,
        stars: Object.fromEntries(Object.entries(p.stars || {}).filter(([, n]) => [1, 2, 3].includes(n))),
        lastDay: typeof p.lastDay === 'string' ? p.lastDay : '',
        streak: Number.isInteger(p.streak) && p.streak > 0 ? p.streak : 0,
      };
  } catch (e) {}
  return fresh;
}

const ratioStars = (good, total) => good >= total * 0.9 ? 3 : good >= total * 0.7 ? 2 : 1;
const rhythmStars = fails => fails === 0 ? 3 : fails <= 2 ? 2 : 1;
// a step finished before stars existed counts as one star
const stepStars = (progress, key) => progress.stars[key] || (progress.done.includes(key) ? 1 : 0);
function setStars(progress, key, n) {
  progress.stars[key] = Math.max(n, progress.stars[key] || 0);
  if (!progress.done.includes(key)) progress.done.push(key);
}
const lessonStars = (progress, keys) => Math.min(...keys.map(k => stepStars(progress, k)));
// a lesson that was ever started stays open, so old progress is never locked away
const isOpen = (progress, lessons, i) => i === 0 || progress.done.includes(lessons[i - 1].id) ||
  progress.done.some(k => k === lessons[i].id || k.startsWith(lessons[i].id + ':'));

const localDay = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
const dayBefore = day => new Date(Date.parse(day) - 864e5).toISOString().slice(0, 10);
function bumpStreak(progress, today) {
  if (progress.lastDay === today) return;
  progress.streak = progress.lastDay === dayBefore(today) ? progress.streak + 1 : 1;
  progress.lastDay = today;
}
const streakNow = (progress, today) => [today, dayBefore(today)].includes(progress.lastDay) ? progress.streak : 0;

const stepKeys = l => [l.review && 'mix', l.drill && 'drill', l.rhythm && 'rhythm', ...(l.songs || [])].filter(Boolean).map(s => `${l.id}:${s}`);
// every note learned up to and including the lesson (review lessons carry no notes of their own), sorted
function mixPool(lesson, lessons) {
  const upto = lessons.slice(0, lessons.indexOf(lesson) + 1);
  return [...new Set(upto.flatMap(l => l.drill || []))].sort((a, b) => a - b);
}
// one job per screen; only the screens with a key give stars
function lessonScreens(lesson, lessons) {
  const known = new Set(lessons.slice(0, lessons.indexOf(lesson)).flatMap(l => l.drill || []));
  const fresh = (lesson.drill || []).filter(m => !known.has(m));
  return [
    ...lesson.text.map((_, i) => ({ type: 'learn', i })),
    ...(fresh.length ? [{ type: 'press', notes: fresh }] : []),
    ...stepKeys(lesson).flatMap(key => {
      const step = key.split(':')[1];
      if (step === 'mix') return [{ type: 'mix', key }];
      if (step === 'drill') return [{ type: 'drill', key }, ...(mixPool(lesson, lessons).length >= 3 ? [{ type: 'mix' }] : [])];
      if (step === 'rhythm') return [{ type: step, key }];
      // only the first piece of a lesson is practised in short sections; review lessons go straight to the pieces
      const parts = !lesson.review && step === lesson.songs[0] ? sections(songBeats(SONGS.find(x => x.id === step))) : [];
      return [...parts.map((p, i) => ({ type: 'part', song: step, from: p.from, to: p.to, k: i + 1, of: parts.length })), { type: 'song', song: step, key }];
    }),
    { type: 'end' },
  ];
}
// a half-finished lesson resumes at its first step without stars
function startScreen(screens, progress, lesson) {
  const open = stepKeys(lesson).filter(k => !stepStars(progress, k));
  if (!open.length || open.length === stepKeys(lesson).length) return 0;
  let i = screens.findIndex(s => s.key === open[0]);
  while (i > 0 && screens[i - 1].type === 'part') i--;
  return i;
}
function soundingAt(song, beat) {
  const out = [];
  for (const hand of [song.right, song.left]) {
    let t = 0;
    for (const n of hand ? parse(hand) : []) {
      if (n.m !== null && beat >= t && beat < t + n.beats) out.push(n.m);
      t += n.beats;
    }
  }
  return out;
}

// x position of a note on the strip; a bar line adds a 12 px gap every `bar` beats (after `pick` beats of pick-up).
// `scale` = pixels per beat (38; pieces with sixteenth notes use more).
function noteX(beat, bar = 4, pick = 0, scale = 38) {
  const e = 1e-9, n = pick > 0 ? (beat < pick - e ? 0 : Math.floor((beat - pick) / bar + e) + 1) : Math.floor(beat / bar + e);
  return beat * scale + n * 12;
}
// where the strip sits at a moment in time: straight lines between quarter-beat note positions,
// so it passes every note exactly but never jumps at a bar line
function slideX(beat, bar = 4, pick = 0, scale = 38) {
  const h = Math.floor(beat * 4) / 4;
  return noteX(h, bar, pick, scale) + (noteX(h + 0.25, bar, pick, scale) - noteX(h, bar, pick, scale)) * (beat - h) * 4;
}
// bar line positions (in beats) inside a piece
function barBeats(total, bar = 4, pick = 0) {
  const out = [];
  for (let b = pick > 0 ? pick : bar; b < total - 1e-9; b += bar) out.push(b);
  return out;
}

// length of a piece in beats: the longer of its hands
function songBeats(song) {
  return Math.max(...[song.right, song.left].filter(Boolean).map(h => parse(h).reduce((t, n) => t + n.beats, 0)));
}
// a piece of 16 beats or more is split into at most 4 sections of whole beats that cover it without gaps
function sections(total) {
  if (total < 16) return [];
  const size = Math.max(8, Math.ceil(total / 4 / 4) * 4), out = [];
  for (let from = 0; from < total; from += size) out.push({ from, to: Math.min(from + size, total) });
  return out;
}

// Feedback for one play-through. beats[i] = start beat of event i; hits {i, t, off, clean}; wrong {i}; miss [i].
// off = ms from the expected moment (tempo mode only); clean = the previous event was a clean hit.
const SOLFEGE = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
function analyzePlay({ beats, hits, wrong, miss, tempo, label, stars }) {
  const good = hits.length, acc = Math.round(100 * good / Math.max(1, good + wrong.length + miss.length));
  const rs = [];
  for (let k = 1; k < hits.length; k++) {
    const a = hits[k - 1], b = hits[k], db = beats[b.i] - beats[a.i];
    if (b.clean && b.i === a.i + 1 && db > 0) rs.push((b.t - a.t) / db);
  }
  let cv = null, bias = null, spread = null;
  if (rs.length >= 4) { const mu = rs.reduce((x, y) => x + y) / rs.length; cv = Math.sqrt(rs.reduce((x, y) => x + (y - mu) ** 2, 0) / rs.length) / mu; }
  if (tempo && good) {
    bias = Math.round(hits.reduce((x, y) => x + y.off, 0) / good);
    spread = Math.round(Math.sqrt(hits.reduce((x, y) => x + (y.off - bias) ** 2, 0) / good));
  }
  const bad = {};
  for (const i of [...wrong.map(w => w.i), ...miss]) bad[i] = (bad[i] || 0) + 1;
  const worst = [...new Set(Object.entries(bad).sort((x, y) => y[1] - x[1]).slice(0, 3).filter(e => e[1] >= 2 || beats.length < 20).map(e => label(+e[0])))];
  const tips = [];
  if (acc < 60) tips.push('Çok hata var: hızı düşür, önce “Dinle”yi dinle, sonra Bekle modunda çal.');
  if (worst.length) tips.push(`En çok zorlandığın yerler: ${worst.join(', ')}. Bunları tek başına tekrar çal.`);
  if (bias !== null && Math.abs(bias) > 60) tips.push(bias > 0 ? `Ortalama ${bias} ms geç çalıyorsun. Notayı vuruştan önce hazırla.` : `Ortalama ${-bias} ms erken çalıyorsun. Çizgiyi bekle, acele etme.`);
  if (spread !== null && spread > 120) tips.push(`Zamanlaman dalgalı (±${spread} ms). Her vuruşu içinden say, uzun notalarda say ve bekle.`);
  if (cv !== null && cv > 0.35) tips.push('Notalar arası süreler eşit değil. Takıldığın ölçüyü yavaş tekrar et, akışı bozma.');
  if (!tips.length) tips.push(stars === 3 ? 'Temiz ve eşit çaldın. Hızı biraz artır ya da sıradakine geç.' : 'İyi gidiyorsun. Bir tur daha, bu sefer hiç durmadan.');
  return { acc, bias, spread, cv, worst, tips };
}

// Standard MIDI file -> a song for this app: hands split at middle C, one voice each (top note for the right
// hand, bottom note for the left), times rounded to quarter beats, first `maxBeats` beats only.
// This is an automatic reduction, not an engraving: chords, grace notes and swing are lost.
function midiToSong(bytes, maxBeats = 96) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 0;
  const str = n => String.fromCharCode(...bytes.subarray(p, p += n));
  if (str(4) !== 'MThd') throw new Error('Bu bir MIDI dosyası değil.');
  p += 4; const tracks = dv.getUint16(p + 2), div = dv.getUint16(p + 4); p += 6;
  if (!div || div & 0x8000) throw new Error('Bu MIDI zaman biçimi desteklenmiyor.');
  const notes = []; let bpm = 0, bar = 0;
  for (let t = 0; t < tracks; t++) {
    if (str(4) !== 'MTrk') throw new Error('MIDI dosyası bozuk.');
    const end = dv.getUint32(p) + (p += 4);
    let tick = 0, running = 0; const on = {};
    const vl = () => { let v = 0, b; do { b = bytes[p++]; v = v * 128 + (b & 127); } while (b & 128 && p < end); return v; };
    while (p < end) {
      tick += vl();
      let st = bytes[p];
      if (st < 128) st = running; else { p++; if (st < 0xF0) running = st; }
      if (st === 0xFF) {
        const type = bytes[p++], len = vl();
        if (type === 0x51 && !bpm) bpm = Math.round(6e7 / ((bytes[p] << 16) | (bytes[p + 1] << 8) | bytes[p + 2]));
        if (type === 0x58 && !bar) bar = bytes[p] * 4 / 2 ** bytes[p + 1];
        p += len;
      } else if (st === 0xF0 || st === 0xF7) p += vl();
      else {
        const kind = st >> 4, ch = st & 15;
        if (kind === 9 || kind === 8) {
          const n = bytes[p], v = bytes[p + 1]; p += 2;
          if (ch === 9) continue; // drums
          const key = ch * 128 + n;
          if (kind === 9 && v > 0) on[key] = tick;
          else if (on[key] !== undefined) { notes.push({ s: on[key] / div, e: tick / div, n }); delete on[key]; }
        } else p += kind === 0xC || kind === 0xD ? 1 : 2;
      }
    }
    p = end;
  }
  if (!notes.length) throw new Error('Dosyada nota bulunamadı.');
  bar = bar || 4; bpm = bpm || 90;
  const q = x => Math.round(x * 4) / 4, first = Math.min(...notes.map(x => x.s)), shift = Math.floor(first / bar) * bar;
  const kept = notes.map(x => ({ s: q(x.s - shift), e: q(x.e - shift), n: x.n })).filter(x => x.s < maxBeats && x.e > x.s);
  const fit = n => { while (n < 36) n += 12; while (n > 84) n -= 12; return n; };
  const NAMES_ = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const spell = n => NAMES_[n % 12] + (Math.floor(n / 12) - 1);
  const total = Math.ceil(Math.max(...kept.map(x => x.e)) / bar) * bar;
  const hand = (pick, top) => {
    const by = new Map();
    for (const x of kept.filter(pick)) { const cur = by.get(x.s); if (!cur || (top ? x.n > cur.n : x.n < cur.n)) by.set(x.s, x); }
    const seq = [...by.values()].sort((a, b) => a.s - b.s), out = [];
    let t = 0;
    seq.forEach((x, i) => {
      if (x.s > t) out.push(`r:${x.s - t}`);
      const len = (seq[i + 1] ? seq[i + 1].s : Math.max(x.e, total)) - x.s, held = Math.min(len, Math.max(x.e - x.s, 0.25));
      out.push(`${spell(fit(x.n))}:${len - held >= 0.5 ? held : len}`);
      if (len - held >= 0.5) out.push(`r:${len - held}`);
      t = x.s + len;
    });
    if (t < total) out.push(`r:${total - t}`);
    return seq.length ? out.join(' ') : '';
  };
  const right = hand(x => x.n >= 60, true), left = hand(x => x.n < 60, false);
  const shortest = Math.min(...kept.map(x => x.e - x.s));
  return { right: right || undefined, left: left || undefined, bar, pick: 0, bpm, scale: shortest < 0.5 ? 76 : 38, trimmed: Math.max(...notes.map(x => x.e - shift)) > maxBeats };
}
