// YIN pitch detection, limited to 100-1000 Hz (C3-G5)
function detectPitch(buf, sampleRate) {
  let energy = 0;
  for (const v of buf) energy += v * v;
  if (Math.sqrt(energy / buf.length) < 0.0007) return null;
  const min = Math.floor(sampleRate / 1000), max = Math.ceil(sampleRate / 100), size = buf.length - max - 1;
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
    return sampleRate / (t + (curve ? (a - c) / (2 * curve) : 0));
  }
  return null;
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

// x position of a note on the strip; a bar line adds a 12 px gap every 4 beats
// shortcut: bar lines every 4 beats, 3/4 and 6/8 need a meter on the song (stage B)
function noteX(beat) { return beat * 38 + Math.floor(beat / 4) * 12; }
// where the strip sits at a moment in time: straight lines between half-beat note positions,
// so it passes every note exactly but never jumps at a bar line
function slideX(beat) {
  const h = Math.floor(beat * 2) / 2;
  return noteX(h) + (noteX(h + 0.5) - noteX(h)) * (beat - h) * 2;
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
