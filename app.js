const $ = id => document.getElementById(id);
const NAMES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const name = m => NAMES[m % 12];
const FINGERS = { ...LH, ...RH };

// --- storage ---
const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} };
const stats = loadStats(read('piyano.stats'));
const progress = loadProgress(read('piyano.progress'));
const isDone = id => progress.done.includes(id);
function markDone(id) { if (!isDone(id)) { progress.done.push(id); write('piyano.progress', progress); } }
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
const stepKeys = l => steps(l).map(([s]) => `${l.id}:${s}`);
function complete(keys, stars) {
  for (const k of keys) setStars(progress, k, stars);
  bumpStreak(progress, localDay(new Date()));
  for (const l of LESSONS) if (stepKeys(l).every(isDone)) markDone(l.id);
  write('piyano.progress', progress);
}
function goStep(lessonId, s) {
  if (s === 'drill' || s === 'rhythm') go(s, lessonId);
  else go('play', { song: s, lesson: lessonId });
}
const resultHtml = (stars, lessonId) => `<p class="stars" role="img" aria-label="3 üzerinden ${stars} yıldız">${starText(stars)}</p>
  <div class="row"><button id="tekrar">Tekrar</button><button id="devam" class="primary">${lessonId ? 'Devam ›' : 'Parçalara dön'}</button></div>`;
function wireResult(lessonId, again) {
  $('tekrar').onclick = again;
  $('devam').onclick = () => {
    if (!lessonId) return go('songs');
    const l = LESSONS.find(x => x.id === lessonId), open = steps(l).find(([s]) => !stepStars(progress, `${l.id}:${s}`));
    if (open) return goStep(l.id, open[0]);
    const n = LESSONS[LESSONS.indexOf(l) + 1];
    if (n) go('lesson', n.id); else go('home');
  };
}

// --- drawing ---
// diatonic step: C4 = 28
const step = m => 7 * (Math.floor(m / 12) - 1) + [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6][m % 12];
const line = (x1, y1, x2, y2, w = 1) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${w}"/>`;
const label = (x, y, text, size = 11) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="currentColor">${text}</text>`;
const TREBLE = { top: 38, lines: [30, 32, 34, 36, 38], middle: 34, clef: '𝄞', size: 46, dy: 38 };
const BASS = { top: 26, lines: [18, 20, 22, 24, 26], middle: 22, clef: '𝄢', size: 34, dy: 26 };

function noteSvg(clef, top, x, m, beats) {
  const s = step(m), y = d => top + (clef.top - d) * 5, cy = y(s), up = s < clef.middle;
  let out = '';
  for (let d = clef.lines[0] - 2; d >= s; d -= 2) out += line(x - 10, y(d), x + 10, y(d));
  for (let d = clef.top + 2; d <= s; d += 2) out += line(x - 10, y(d), x + 10, y(d));
  out += `<ellipse cx="${x}" cy="${cy}" rx="6" ry="4.7" fill="${beats >= 2 ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="1.8"/>`;
  const sx = x + (up ? 6 : -6), end = cy + (up ? -30 : 30);
  if (beats < 4) out += line(sx, cy, sx, end, 1.5);
  if (beats === 0.5) out += line(sx, end, sx + 7, end + (up ? 10 : -10), 2.5);
  if (beats === 1.5) out += `<circle cx="${x + 10}" cy="${cy - 2}" r="2" fill="currentColor"/>`;
  return out;
}

// two measures per row; both hands share the beat positions so they line up
function sheet(song, at, names) {
  const hands = [['right', TREBLE], ['left', BASS]].filter(([h]) => song[h]);
  const list = events(song), total = Math.max(...hands.map(([h]) => parse(song[h]).reduce((t, n) => t + n.beats, 0)));
  const beatX = b => 44 + b * 41 + (b >= 4 ? 8 : 0), height = hands.length * 100 + 10;
  let html = '';
  for (let start = 0; start < total; start += 8) {
    let out = '';
    hands.forEach(([hand, clef], k) => {
      const top = 34 + k * 100, fingers = hand === 'right' ? RH : LH;
      const positioned = parse(song[hand]).every(n => n.m === null || fingers[n.m]);
      for (let i = 0; i < 5; i++) out += line(2, top + i * 10, 386, top + i * 10, 0.7);
      out += `<text x="4" y="${top + clef.dy}" font-size="${clef.size}" fill="currentColor">${clef.clef}</text>`;
      for (const b of [4, 8]) out += line(beatX(b) - (b === 8 ? -2 : 8), top, beatX(b) - (b === 8 ? -2 : 8), top + 40);
      let t = 0;
      for (const n of parse(song[hand])) {
        const beat = t; t += n.beats;
        if (beat < start || beat >= start + 8) continue;
        const x = beatX(beat - start) + 14;
        if (n.m === null) { out += `<rect x="${beatX(beat - start) + 70}" y="${top + 10}" width="16" height="5" fill="currentColor"/>`; continue; }
        const i = list.findIndex(e => e.beat === beat);
        out += `<g class="${i < at ? 'done' : i === at ? 'now' : ''}">` + noteSvg(clef, top, x, n.m, n.beats) +
          (positioned ? label(x, hand === 'right' ? top - 16 : top + 58, fingers[n.m], 10) : '') +
          (names ? label(x, top + (positioned && hand === 'left' ? 72 : 66), name(n.m)) : '') + '</g>';
      }
    });
    const current = list[at] && list[at].beat >= start && list[at].beat < start + 8;
    html += `<div class="card"${current ? ' id="current"' : ''}><svg viewBox="0 0 390 ${height}" role="img" aria-label="Nota satırı">${out}</svg></div>`;
  }
  return html;
}

function single(m) {
  const clef = m >= 60 ? TREBLE : BASS;
  let out = '';
  for (let i = 0; i < 5; i++) out += line(2, 30 + i * 10, 158, 30 + i * 10, 0.8);
  out += `<text x="6" y="${30 + clef.dy}" font-size="${clef.size}" fill="currentColor">${clef.clef}</text>` + noteSvg(clef, 30, 95, m, 1);
  return `<svg viewBox="0 0 160 100" style="max-width:300px" role="img" aria-label="Portede bir nota">${out}</svg>`;
}

// keyboard picture: highlighted keys, note names, finger numbers
function keyboard(marked, fingers = {}) {
  const lo = Math.min(...marked) < 60 ? 48 : 60;
  const hi = Math.max(...marked) >= 60 ? (Math.max(...marked) > 72 ? 79 : 72) : 60;
  const whites = [];
  for (let m = lo; m <= hi; m++) if (![1, 3, 6, 8, 10].includes(m % 12)) whites.push(m);
  const w = 34;
  let out = '', blacks = '';
  whites.forEach((m, i) => {
    const on = marked.includes(m);
    out += `<rect x="${i * w}" y="0" width="${w}" height="110" rx="3" fill="${on ? 'var(--accent)' : '#fff'}" stroke="#555"/>` +
      `<g style="color:${on ? '#fff' : '#333'}">` + label(i * w + w / 2, 102, name(m), 12) + (on && fingers[m] ? label(i * w + w / 2, 84, fingers[m], 16) : '') + '</g>';
    if (m === 60) out += `<circle cx="${i * w + w / 2}" cy="72" r="3" fill="${on ? '#fff' : '#2457d6'}"/>`;
    if (![4, 11].includes(m % 12) && i < whites.length - 1) blacks += `<rect x="${(i + 1) * w - 10}" y="0" width="20" height="65" rx="2" fill="#222"/>`;
  });
  return `<svg viewBox="-1 -1 ${whites.length * w + 2} 112" role="img" aria-label="Klavyede tuşun yeri">${out}${blacks}</svg>`;
}

// --- screens ---
let screen = { id: 'home' }, onNote = null, chord = null, leave = () => {};
const say = text => { $('msg').textContent = text; };
function go(id, arg) {
  leave(); leave = () => {}; onNote = null; chord = null; say('');
  screen = { id, arg };
  SCREENS[id](arg);
  resetListening();
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.go === id ? 'page' : 'false');
  window.scrollTo(0, 0);
}
function page(title, html, back) {
  $('title').textContent = title;
  $('view').innerHTML = html;
  $('back').hidden = !back;
  $('back').onclick = back ? () => go(...back) : null;
}

function home() {
  const open = i => isOpen(progress, LESSONS, i);
  const next = LESSONS.find((l, i) => open(i) && !isDone(l.id));
  const streak = streakNow(progress, localDay(new Date()));
  let html = `<p class="streak">${streak ? `🔥 ${streak} gün` : 'Bugün bir adım bitir, serin başlasın.'}</p>
    <div class="card"><p>Her gün 10-15 dakika çalış. Telefonu klavyenin yanına koy ve üstten 🎤 ile mikrofonu aç.</p><button id="mictest">Mikrofon testi</button></div>`, part;
  LESSONS.forEach((l, i) => {
    if (l.part !== part) html += `${part ? '</div>' : ''}<h2>${part = l.part}</h2><div class="path">`;
    const stars = lessonStars(progress, stepKeys(l));
    const state = !open(i) ? '🔒' : l === next ? '▶ Devam' : isDone(l.id) ? (stars ? starText(stars) : '✓') : '›';
    html += `<button class="item${l === next ? ' next' : ''}${isDone(l.id) ? ' finished' : ''}" data-lesson="${l.id}"${open(i) ? '' : ' disabled'}><span>${i + 1}</span><b>${l.title}</b><i>${state}</i></button>`;
  });
  html += '</div>';
  if (LESSONS.every(l => isDone(l.id))) html += `<div class="card"><p>🎉 Tüm dersleri bitirdin.</p></div>`;
  page('Dersler', html);
  $('mictest').onclick = () => go('test');
  for (const b of $('view').querySelectorAll('[data-lesson]')) b.onclick = () => go('lesson', b.dataset.lesson);
}

function steps(l) {
  return [l.drill && ['drill', 'Nota alıştırması'], l.rhythm && ['rhythm', 'Ritim alıştırması'],
    ...(l.songs || []).map(s => [s, 'Parça: ' + SONGS.find(x => x.id === s).title])].filter(Boolean);
}
function lesson(id) {
  const l = LESSONS.find(x => x.id === id);
  const picture = l.fingers ? `<div class="card">${keyboard(Object.keys(l.fingers).map(Number), l.fingers)}</div>` : '';
  page(l.title, `<div class="card">${l.text.map(t => `<p>${t}</p>`).join('')}</div>${picture}<h2>Adımlar</h2>` +
    steps(l).map(([s, t]) => `<button class="item" data-step="${s}"><b>${t}</b><i>${stepStars(progress, `${l.id}:${s}`) ? starText(stepStars(progress, `${l.id}:${s}`)) : '›'}</i></button>`).join('') +
    `<div class="row">${isDone(l.id) ? nextButton(l) : '<button id="force">Dersi bitti say</button>'}</div>`, ['home']);
  for (const b of $('view').querySelectorAll('[data-step]')) b.onclick = () => goStep(l.id, b.dataset.step);
  if ($('force')) $('force').onclick = () => { markDone(l.id); go('lesson', l.id); };
  if ($('next')) $('next').onclick = () => go('lesson', $('next').dataset.to);
}
function nextButton(l) {
  const n = LESSONS[LESSONS.indexOf(l) + 1];
  return n ? `<button id="next" class="primary" data-to="${n.id}">Sonraki ders ›</button>` : '';
}

// one note card, used by lesson drills and by the free reading trainer
function cards(pool, hint, answered) {
  let target, shownAt, missed;
  // finger numbers only make sense while every note fits one hand position
  const fingers = pool.every(m => FINGERS[m]) ? FINGERS : {};
  const next = () => {
    const choices = pool.length > 1 ? pool.filter(m => m !== target) : pool;
    const bag = choices.flatMap(m => Array(1 + Math.min(progress.weak[m] || 0, 4)).fill(m));
    target = bag[Math.floor(Math.random() * bag.length)];
    shownAt = Date.now(); missed = false;
    $('card').innerHTML = single(target);
    $('keys').innerHTML = hint() ? keyboard([target], fingers) : '';
  };
  const correct = () => {
    stats.right++; stats.totalMs += Math.min(Date.now() - shownAt, 30000); write('piyano.stats', stats);
    if (!missed && progress.weak[target]) { progress.weak[target]--; write('piyano.progress', progress); }
    say(`✓ Doğru: ${name(target)}`);
    if (answered(!missed) !== false) next();
  };
  onNote = m => {
    if (m === target) return correct();
    if (!missed) {
      missed = true; stats.wrong++; progress.weak[target] = (progress.weak[target] || 0) + 1;
      write('piyano.stats', stats); write('piyano.progress', progress);
      $('keys').innerHTML = keyboard([target], fingers);
    }
    say(`Duyduğum: ${name(m)}. ${m % 12 === target % 12 ? 'Nota doğru ama başka oktav.' : 'Mavi tuşa bas.'}`);
  };
  next();
  return { skip: next };
}

function drill(id) {
  const l = LESSONS.find(x => x.id === id), goal = l.drill.length === 1 ? 5 : 12;
  let count = 0, asked = 0;
  page('Alıştırma', `<progress id="bar" max="${goal}" value="0"></progress><div class="card" id="card"></div><div id="keys"></div>
    <div class="row"><button id="skip">Geç</button></div>`, ['lesson', id]);
  // the keyboard hint disappears after the first few answers
  // only answers found at the first try count, so guessing keys does not pass
  const c = cards(l.drill, () => count < 4, firstTry => {
    asked++;
    if (firstTry) $('bar').value = ++count;
    if (count < goal) return true;
    const stars = ratioStars(goal, asked);
    complete([`${l.id}:drill`], stars);
    onNote = null;
    say('🎉 Alıştırma tamam!');
    $('card').innerHTML = `<p style="text-align:center">${goal} doğru cevap.</p>${resultHtml(stars, id)}`;
    $('keys').innerHTML = ''; $('skip').hidden = true;
    wireResult(id, () => go('drill', id));
    return false;
  });
  $('skip').onclick = () => { asked++; c.skip(); };
}

let clefChoice = 'right', alwaysHint = false;
function readTrainer() {
  const learned = [...new Set(LESSONS.filter(l => l.drill && (isDone(l.id) || isDone(`${l.id}:drill`))).flatMap(l => l.drill))];
  const hand = (filter, basics) => [...new Set([...basics, ...learned.filter(filter)])];
  const right = hand(m => m >= 60, [60, 62, 64]), left = hand(m => m < 60, [48, 50, 52]);
  const pool = { right, left, both: [...right, ...left] }[clefChoice];
  const score = () => `Doğru: ${stats.right} · Yanlış: ${stats.wrong}` + (stats.right ? ` · Ortalama: ${(stats.totalMs / stats.right / 1000).toFixed(1)} sn` : '');
  page('Nota oku', `<div class="row">${[['right', 'Sağ el'], ['left', 'Sol el'], ['both', 'Karışık']].map(([v, t]) =>
    `<button data-clef="${v}" aria-pressed="${v === clefChoice}">${t}</button>`).join('')}</div>
    <div class="card" id="card"></div><div id="keys"></div>
    <div class="row"><button id="hint" aria-pressed="${alwaysHint}">İpucu</button><button id="skip">Geç</button></div>
    <p id="score" style="text-align:center">${score()}</p>`);
  const c = cards(pool, () => alwaysHint, () => { $('score').textContent = score(); });
  $('skip').onclick = c.skip;
  $('hint').onclick = () => { alwaysHint = !alwaysHint; go('read'); };
  for (const b of $('view').querySelectorAll('[data-clef]')) b.onclick = () => { clefChoice = b.dataset.clef; go('read'); };
}

function songs() {
  let html = '', level;
  for (const s of SONGS) {
    if (s.level !== level) html += `<h2>${level = s.level}</h2>`;
    html += `<button class="item" data-song="${s.id}"><b>${s.title}</b><i>${stepStars(progress, 'song:' + s.id) ? starText(stepStars(progress, 'song:' + s.id)) : '›'}</i></button>`;
  }
  page('Parçalar', html);
  for (const b of $('view').querySelectorAll('[data-song]')) b.onclick = () => go('play', { song: b.dataset.song });
}

// a soft struck-string tone: each overtone is quieter and dies sooner than the one below
function pianoNote(ctx, freq, t, length) {
  [1, 0.45, 0.2, 0.1].forEach((level, h) => {
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.frequency.value = freq * (h + 1);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(level * 0.22, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, t + (length + 0.3) / (1 + h * 0.8));
    osc.connect(gain).connect(ctx.destination);
    osc.start(t); osc.stop(t + length + 0.35);
  });
}

let showNames = true;
function play({ song: id, lesson: lessonId }) {
  const song = SONGS.find(s => s.id === id), list = events(song);
  const twoAtOnce = list.some(e => e.notes.length > 1);
  let at = 0, player = null;
  const missed = new Set();
  page(song.title, `<div class="row"><button id="listen">▶ Dinle</button><button id="again">⟲ Baştan</button>
    <button id="skip">Geç</button><button id="names" aria-pressed="${showNames}">Nota adları</button></div><div id="result"></div><div id="sheet"></div>`,
    lessonId ? ['lesson', lessonId] : ['songs']);
  const draw = () => {
    $('sheet').innerHTML = sheet(song, at, showNames);
    $('current')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const advance = () => {
    if (at >= list.length) return;
    at++; draw(); say('');
    if (at < list.length) return;
    const stars = ratioStars(list.length - missed.size, list.length);
    complete(['song:' + id, ...LESSONS.filter(l => l.songs?.includes(id)).map(l => `${l.id}:${id}`)], stars);
    say('🎉 Parça bitti!');
    $('result').innerHTML = `<div class="card">${resultHtml(stars, lessonId)}</div>`;
    wireResult(lessonId, restart);
    $('result').scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const restart = () => { at = 0; missed.clear(); $('result').innerHTML = ''; say(''); draw(); resetListening(); };
  const skip = () => { if (at < list.length) missed.add(at); advance(); };
  const silence = () => { if (player) { player.close(); player = null; $('listen').textContent = '▶ Dinle'; } };
  if (twoAtOnce) chord = { expected: () => list[at]?.notes, all: [...new Set(list.flatMap(e => e.notes))], advance };
  else onNote = m => {
    if (at >= list.length) return;
    const want = list[at].notes[0];
    if (m === want) return advance();
    // the right note in another octave is not held against the player
    if (m % 12 !== want % 12) missed.add(at);
    say(`Duyduğum: ${name(m)}. Beklenen: ${name(want)}${m % 12 === want % 12 ? ' (başka oktav)' : ''}.`);
  };
  $('again').onclick = restart;
  $('skip').onclick = skip;
  $('names').onclick = () => { showNames = !showNames; $('names').setAttribute('aria-pressed', showNames); draw(); };
  $('listen').onclick = () => {
    if (player) return silence();
    stopMic();
    const ctx = player = new (window.AudioContext || window.webkitAudioContext)();
    let end = 0;
    for (const hand of [song.left, song.right]) {
      let t = 0.1;
      for (const n of hand ? parse(hand) : []) {
        const length = n.beats * 0.6;
        if (n.m !== null) pianoNote(ctx, 440 * 2 ** ((n.m - 69) / 12), t, length);
        t += length;
      }
      end = Math.max(end, t);
    }
    $('listen').textContent = '■ Durdur';
    say('Ses gelmezse telefonun sessiz modunu kapat.');
    setTimeout(() => { if (player === ctx) { silence(); say('Şimdi sen çal: 🎤 ile mikrofonu aç.'); } }, end * 1000);
  };
  leave = silence;
  draw();
}

function rhythm(id) {
  const l = LESSONS.find(x => x.id === id), BEAT = 750, TITLE = { 1: '♩ 1', 2: '𝅗𝅥 2', 4: '𝅝 4' };
  let round = 0, fails = 0, frame = null, start = 0, taps = [], clicks = null;
  page('Ritim', `<div class="card"><p id="round"></p><div class="values" id="values"></div><div id="beat"></div></div>
    <button id="tap" class="primary">Başlat</button><div id="result"></div>`, ['lesson', id]);
  const show = () => {
    $('round').textContent = `Tur ${round + 1} / ${l.rhythm.length}. Her kutu bir nota; sayı kaç vuruş sürdüğü.`;
    $('values').innerHTML = l.rhythm[round].map(b => `<span style="width:${b * 44}px">${TITLE[b]}</span>`).join('');
    $('beat').textContent = '';
  };
  const finish = expected => {
    frame = null;
    clicks?.close(); clicks = null;
    const hits = scoreTaps(expected, taps, 250), ok = hits === expected.length && taps.length <= expected.length + 1;
    $('tap').textContent = 'Başlat';
    say(ok ? '✓ Harika, tam zamanında!' : `${expected.length} notanın ${hits} tanesi zamanında. Bir daha dene.`);
    if (!ok) return fails++;
    if (++round < l.rhythm.length) return show();
    const stars = rhythmStars(fails);
    complete([`${l.id}:rhythm`], stars);
    say('🎉 Ritim alıştırması tamam!');
    $('tap').hidden = true;
    $('result').innerHTML = `<div class="card">${resultHtml(stars, id)}</div>`;
    wireResult(id, () => go('rhythm', id));
  };
  $('tap').onpointerdown = () => {
    if (round >= l.rhythm.length) return;
    if (frame !== null) { taps.push(performance.now() - start); return; }
    say(''); taps = [];
    const pattern = l.rhythm[round], onsets = pattern.map((_, i) => 4 + pattern.slice(0, i).reduce((a, b) => a + b, 0));
    const expected = onsets.map(b => b * BEAT), total = 4 + pattern.reduce((a, b) => a + b, 0);
    start = performance.now();
    $('tap').textContent = 'Dokun';
    // created inside the tap so iOS lets it play
    clicks = new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < total; i++) {
      const osc = clicks.createOscillator(), gain = clicks.createGain(), t = clicks.currentTime + i * BEAT / 1000;
      osc.frequency.value = i % 4 ? 1000 : 1500;
      gain.gain.setValueAtTime(0.3, t); gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      osc.connect(gain).connect(clicks.destination); osc.start(t); osc.stop(t + 0.07);
    }
    (function tick() {
      const beat = Math.floor((performance.now() - start) / BEAT);
      if (beat >= total) return finish(expected);
      $('beat').textContent = beat < 4 ? `Hazır: ${beat + 1}` : (beat % 4) + 1;
      [...$('values').children].forEach((el, i) => el.classList.toggle('now', beat >= onsets[i] && beat < onsets[i] + pattern[i]));
      frame = requestAnimationFrame(tick);
    })();
  };
  leave = () => { cancelAnimationFrame(frame); clicks?.close(); };
  show();
}

let peak = 0, heardLog = [];
// consecutive frames with the same reading, so a flickering note shows up
function logReading(rms, hz) {
  if (rms < 0.0007) { if (heardLog.at(-1)?.note !== '—') heardLog.push({ note: '—', frames: 0, hz: 0, max: 0 }); }
  else {
    const note = hz ? name(freqToMidi(hz)) + (Math.floor(freqToMidi(hz) / 12) - 1) : 'yok';
    if (heardLog.at(-1)?.note !== note) heardLog.push({ note, frames: 0, hz: 0, max: 0 });
  }
  const last = heardLog.at(-1);
  last.frames++; last.hz += hz || 0; last.max = Math.max(last.max, rms);
  heardLog = heardLog.slice(-60);
}
const logText = () => heardLog.filter(e => e.note !== '—')
  .map(e => `${e.note} ${e.hz ? (e.hz / e.frames).toFixed(0) + 'Hz' : ''} x${e.frames} s${(e.max * 1000).toFixed(1)}`).join('\n');
let filtered = read('piyano.filter') === 'true', micInfo = '';
function micTest() {
  peak = 0; heardLog = [];
  page('Mikrofon testi', `<div class="card"><p>Üstten mikrofonu aç, telefonu klavyenin hoparlörüne yaklaştır ve sorunlu tuşa (ör. Re) 3 kez ara vererek bas. Sonra “Dökümü kopyala” deyip sohbete yapıştır.</p></div>
    <div class="card" id="readout">Mikrofon kapalı</div>
    <div class="row"><button id="filter" aria-pressed="${filtered}">Filtre: ${filtered ? 'açık' : 'kapalı'}</button><button id="copy">Dökümü kopyala</button><button id="clear">Temizle</button></div><div class="card"><pre id="log"></pre></div>`, ['home']);
  $('filter').onclick = () => { filtered = !filtered; write('piyano.filter', filtered); stopMic(); go('test'); say('Mikrofonu yeniden aç.'); };
  $('copy').onclick = () => navigator.clipboard.writeText(micInfo + logText()).then(() => say('Kopyalandı.'), () => say('Kopyalanamadı; ekran görüntüsü al.'));
  $('clear').onclick = () => { heardLog = []; peak = 0; $('log').textContent = ''; };
}
function showTest(rms, hz, track, context) {
  peak = Math.max(peak, rms);
  logReading(rms, hz);
  $('log').textContent = logText();
  const s = track.getSettings?.() || {};
  micInfo = `filtre=${filtered} yanki=${s.echoCancellation} gurultu=${s.noiseSuppression} kazanc=${s.autoGainControl} hz=${context.sampleRate} en=${(peak * 1000).toFixed(1)}\n`;
  $('readout').innerHTML = [['Seviye', (rms * 1000).toFixed(1)], ['En yüksek', (peak * 1000).toFixed(1)],
    ['Frekans', hz ? hz.toFixed(0) + ' Hz (' + name(freqToMidi(hz)) + ')' : 'yok'], ['Yankı engelleme', s.echoCancellation],
    ['Gürültü engelleme', s.noiseSuppression], ['Otomatik kazanç', s.autoGainControl], ['Örnekleme', context.sampleRate]]
    .map(([k, v]) => `<p>${k}: <b>${v ?? 'bilinmiyor'}</b></p>`).join('');
}

const SCREENS = { test: micTest, home, lesson, drill, rhythm, songs, play, read: readTrainer };

// --- microphone ---
let audio, stream, micFrame, wake, gate = createNoteGate(), follow = createFollower();
function resetListening() { gate = createNoteGate(); follow = createFollower(); }
function stopMic() {
  cancelAnimationFrame(micFrame);
  stream?.getTracks().forEach(t => t.stop());
  if (audio) { audio.onstatechange = null; audio.close(); }
  wake?.release().catch(() => {});
  audio = stream = wake = null;
  $('mic').textContent = '🎤 Aç'; $('mic').setAttribute('aria-pressed', 'false');
  $('level').value = 0;
  $('heard').textContent = 'Mikrofon kapalı';
}
async function startMic() {
  stopMic();
  if (screen.id === 'play') leave();
  $('mic').textContent = '🎤 Kapat'; $('mic').setAttribute('aria-pressed', 'true');
  say('');
  try {
    // created inside the tap, before any await, or iOS keeps it suspended
    const context = audio = new (window.AudioContext || window.webkitAudioContext)();
    const media = await navigator.mediaDevices.getUserMedia(
      { audio: { echoCancellation: filtered, noiseSuppression: filtered, autoGainControl: filtered } });
    if (audio !== context) { media.getTracks().forEach(t => t.stop()); return; }
    stream = media;
    await context.resume();
    const analyser = context.createAnalyser();
    // long window for telling two notes apart; single notes use only its newest 2048 samples
    analyser.fftSize = 8192;
    const source = context.createMediaStreamSource(media);
    source.connect(analyser);
    const lost = () => { stopMic(); say('Mikrofon durdu. Devam için 🎤 düğmesine dokun.'); };
    context.onstatechange = () => { if (context.state !== 'running') lost(); };
    media.getAudioTracks()[0].onended = lost;
    navigator.wakeLock?.request('screen').then(w => { if (audio === context) wake = w; else w.release(); }).catch(() => {});
    const buf = new Float32Array(analyser.fftSize), recent = buf.subarray(buf.length - 2048);
    resetListening();
    $('heard').textContent = 'Dinliyorum…';
    (function listen() {
      micFrame = requestAnimationFrame(listen);
      analyser.getFloatTimeDomainData(buf);
      const rms = Math.sqrt(recent.reduce((s, v) => s + v * v, 0) / recent.length);
      $('level').value = Math.sqrt(rms);
      if (screen.id === 'test') showTest(rms, detectPitch(recent, context.sampleRate), media.getAudioTracks()[0], context);
      if (chord) {
        const expected = chord.expected();
        if (!expected) return;
        const levels = {};
        for (const m of chord.all) levels[m] = hear(buf, context.sampleRate, m);
        $('heard').textContent = 'Beklenen: ' + expected.map(name).join(' + ');
        if (follow(expected, levels)) chord.advance();
        return;
      }
      const hz = detectPitch(recent, context.sampleRate);
      const midi = gate(hz === null ? null : freqToMidi(hz), rms);
      if (midi === null) return;
      $('heard').textContent = 'Duyduğum: ' + name(midi);
      onNote?.(midi);
    })();
  } catch (e) {
    stopMic();
    say(e.name === 'NotAllowedError'
      ? 'Mikrofon izni gerekli. Safari\'de adres çubuğundaki menüden Web Sitesi Ayarları > Mikrofon > İzin Ver. Sonra sayfayı yenile; ana ekran uygulamasıysa kapatıp yeniden aç.'
      : `Mikrofon açılamadı (${e.name}). Tekrar dene.`);
  }
}

$('mic').onclick = () => audio ? stopMic() : startMic();
for (const b of document.querySelectorAll('nav button')) b.onclick = () => go(b.dataset.go);
document.addEventListener('visibilitychange', () => {
  if (document.hidden && audio) { stopMic(); say('Mikrofon durdu. Devam için 🎤 düğmesine dokun.'); }
});
go('home');
