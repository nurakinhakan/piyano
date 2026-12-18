const $ = id => document.getElementById(id);
const NAMES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
const FLATS = ['Do', 'Re♭', 'Re', 'Mi♭', 'Mi', 'Fa', 'Sol♭', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
let spellFlat = false; // set by a lesson that teaches flats, so Si♭ is not shown as La♯
const name = m => (spellFlat ? FLATS : NAMES)[m % 12];
// with the octave number, to tell apart the same note in two octaves (middle C is Do4)
const noteLabel = m => name(m) + Math.floor(m / 12 - 1);
const octaveHint = (heard, want) => heard % 12 === want % 12 ? ` Nota doğru ama başka oktav: ${noteLabel(want)} olmalı.` : '';
const FINGERS = { ...LH, ...RH };

// --- storage ---
const read = key => { try { return localStorage.getItem(key); } catch (e) { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) {} };
const stats = loadStats(read('piyano.stats'));
const progress = loadProgress(read('piyano.progress'));
const isDone = id => progress.done.includes(id);
function markDone(id) { if (!isDone(id)) { progress.done.push(id); write('piyano.progress', progress); } }
// Imported pieces live only in this phone's storage (never in the public site): pop songs stay private.
const readCustom = () => {
  try {
    const a = JSON.parse(read('piyano.custom') || '[]');
    return (Array.isArray(a) ? a : []).filter(x => { try { return x && typeof x.id === 'string' && (x.right || x.left) && Number.isFinite(songBeats(x)); } catch (e) { return false; } });
  } catch (e) { return []; }
};
SONGS.push(...readCustom());
const starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
function complete(keys, stars) {
  for (const k of keys) setStars(progress, k, stars);
  bumpStreak(progress, localDay(new Date()));
  for (const l of LESSONS) if (stepKeys(l).every(isDone)) markDone(l.id);
  write('piyano.progress', progress);
}
const resultHtml = (stars, inLesson) => `<p class="stars" role="img" aria-label="3 üzerinden ${stars} yıldız">${starText(stars)}</p>
  <div class="row"><button id="tekrar">Tekrar</button><button id="devam" class="primary">${inLesson ? 'Devam ›' : 'Parçalara dön'}</button></div>`;
function wireResult(next, again) {
  $('tekrar').onclick = again;
  $('devam').onclick = next;
}

// --- drawing ---
// diatonic step: C4 = 28 (a black key sits on the letter below, or above when spelled flat)
const step = m => 7 * (Math.floor(m / 12) - 1) + (spellFlat ? [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6] : [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6])[m % 12];
const isBlack = m => [1, 3, 6, 8, 10].includes(m % 12);
const line = (x1, y1, x2, y2, w = 1) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="currentColor" stroke-width="${w}"/>`;
const label = (x, y, text, size = 11) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle" fill="currentColor">${text}</text>`;
const TREBLE = { top: 38, lines: [30, 32, 34, 36, 38], middle: 34, clef: '𝄞', size: 46, dy: 38 };
const BASS = { top: 26, lines: [18, 20, 22, 24, 26], middle: 22, clef: '𝄢', size: 34, dy: 26 };

// n = parsed note {step, acc} when the piece spells its own notes; otherwise spelled from the midi number
function noteSvg(clef, top, x, m, beats, n = {}) {
  const s = n.step ?? step(m), acc = n.acc ?? (isBlack(m) ? (spellFlat ? -1 : 1) : 0);
  const y = d => top + (clef.top - d) * 5, cy = y(s), up = s < clef.middle;
  let out = '';
  for (let d = clef.lines[0] - 2; d >= s; d -= 2) out += line(x - 10, y(d), x + 10, y(d));
  for (let d = clef.top + 2; d <= s; d += 2) out += line(x - 10, y(d), x + 10, y(d));
  if (acc) out += `<text x="${x - 16}" y="${cy + 6}" font-size="17" fill="currentColor" text-anchor="middle">${acc > 0 ? '♯' : '♭'}</text>`;
  out += `<ellipse cx="${x}" cy="${cy}" rx="6" ry="4.7" fill="${beats >= 2 ? 'none' : 'currentColor'}" stroke="currentColor" stroke-width="1.8"/>`;
  const sx = x + (up ? 6 : -6), end = cy + (up ? -30 : 30);
  if (beats < 4) out += line(sx, cy, sx, end, 1.5);
  const flags = beats < 1 ? (beats <= 0.25 ? 2 : 1) : 0; // 1/3 (triplet eighth) and .5 get one flag
  for (let f = 0; f < flags; f++) out += line(sx, end + (up ? 1 : -1) * f * 6, sx + 7, end + (up ? 10 : -10) + (up ? 1 : -1) * f * 6, 2.5);
  if ([0.75, 1.5, 3].includes(beats)) out += `<circle cx="${x + 10}" cy="${cy - 2}" r="2" fill="currentColor"/>`;
  return out;
}

// one long strip per song; the note to play sits on a fixed line a third from the left
const HEAD = 130;
function sheet(song, names) {
  const hands = [['right', TREBLE], ['left', BASS]].filter(([h]) => song[h]);
  const list = events(song), height = hands.length * 100 + 10, bar = song.bar || 4, pick = song.pick || 0, scale = song.scale || 38;
  let fixed = '', strip = '', clefs = '';
  hands.forEach(([hand, clef], k) => {
    const top = 34 + k * 100, fingers = hand === 'right' ? RH : LH;
    const positioned = parse(song[hand]).every(n => n.m === null || fingers[n.m]);
    for (let i = 0; i < 5; i++) fixed += line(0, top + i * 10, 390, top + i * 10, 0.7);
    clefs += `<text x="4" y="${top + clef.dy}" font-size="${clef.size}" fill="currentColor">${clef.clef}</text>`;
    for (const b of barBeats(songBeats(song), bar, pick)) strip += line(noteX(b, bar, pick, scale) - 28, top, noteX(b, bar, pick, scale) - 28, top + 40);
    let beat = 0;
    for (const n of parse(song[hand])) {
      const at = beat, x = noteX(at, bar, pick, scale); beat += n.beats;
      if (n.m === null) { strip += `<rect x="${x - 8}" y="${top + 10}" width="16" height="5" fill="currentColor"/>`; continue; }
      const i = list.findIndex(e => e.beat === at);
      strip += `<g data-i="${i}">` + noteSvg(clef, top, x, n.m, n.beats, n) +
        (positioned ? label(x, hand === 'right' ? top - 16 : top + 58, fingers[n.m], 10) : '') +
        (names ? label(x, top + (positioned && hand === 'left' ? 72 : 66), name(n.m)) : '') + '</g>';
    }
  });
  return `<svg viewBox="0 0 390 ${height}" role="img" aria-label="Nota şeridi">${fixed}
    <rect x="${HEAD - 16}" y="6" width="32" height="${height - 12}" rx="8" fill="var(--accent)" opacity=".15"/>
    <g id="strip">${strip}</g><rect width="34" height="${height}" fill="var(--card)"/>${clefs}</svg>`;
}

function single(m) {
  const clef = m >= 60 ? TREBLE : BASS;
  let out = '';
  for (let i = 0; i < 5; i++) out += line(2, 30 + i * 10, 158, 30 + i * 10, 0.8);
  out += `<text x="6" y="${30 + clef.dy}" font-size="${clef.size}" fill="currentColor">${clef.clef}</text>` + noteSvg(clef, 30, 95, m, 1);
  return `<svg viewBox="0 0 160 100" style="max-width:300px" role="img" aria-label="Portede bir nota">${out}</svg>`;
}

// keyboard picture: highlighted keys (black ones too), note names, finger numbers
function keyboard(marked, fingers = {}, range = marked) {
  const lo = 12 * Math.floor(Math.min(...range) / 12);
  let hi = Math.max(lo + 12, Math.max(...range)); if (isBlack(hi)) hi++;
  const whites = [];
  for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
  const w = whites.length > 15 ? 22 : 34, k = w / 34;
  let out = '', blacks = '';
  whites.forEach((m, i) => {
    const on = marked.includes(m);
    out += `<rect x="${i * w}" y="0" width="${w}" height="110" rx="3" fill="${on ? 'var(--accent)' : '#fff'}" stroke="#555"/>` +
      `<g style="color:${on ? '#fff' : '#333'}">` + label(i * w + w / 2, 102, name(m), 12 * k) + (on && fingers[m] ? label(i * w + w / 2, 84, fingers[m], 16 * k) : '') + '</g>';
    if (m === 60) out += `<circle cx="${i * w + w / 2}" cy="72" r="3" fill="${on ? '#fff' : '#2457d6'}"/>`;
    if (![4, 11].includes(m % 12) && i < whites.length - 1) {
      const on2 = marked.includes(m + 1);
      blacks += `<rect x="${(i + 1) * w - 10 * k}" y="0" width="${20 * k}" height="65" rx="2" fill="${on2 ? 'var(--accent)' : '#222'}" stroke="${on2 ? '#fff' : 'none'}"/>` +
        (on2 ? `<g style="color:#fff">` + label((i + 1) * w, 50, name(m + 1), 10 * k) + '</g>' : '');
    }
  });
  return `<svg viewBox="-1 -1 ${whites.length * w + 2} 112" role="img" aria-label="Klavyede tuşun yeri">${out}${blacks}</svg>`;
}

// --- screens ---
let screen = { id: 'home' }, onNote = null, chord = null, leave = () => {}, hush = () => {};
// set while a lesson screen is shown: {bar, next, again}
let flow = null;
const say = text => { $('msg').textContent = text; };
function go(id, arg) {
  leave(); leave = hush = () => {}; flow = null; onNote = null; chord = null; spellFlat = false; say('');
  screen = { id, arg };
  SCREENS[id](arg);
  resetListening();
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', b.dataset.go === id ? 'page' : 'false');
  window.scrollTo(0, 0);
}
function page(title, html, back) {
  $('title').textContent = title;
  $('view').innerHTML = (flow ? flow.bar : '') + html;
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

function lesson(arg) {
  const id = arg.id || arg, l = LESSONS.find(x => x.id === id), screens = lessonScreens(l, LESSONS);
  const i = arg.id ? arg.i : startScreen(screens, progress, l), s = screens[i];
  screen = { id: 'lesson', arg: { id, i } };
  spellFlat = !!l.flat;
  const next = () => go('lesson', { id, i: i + 1 });
  flow = { next, again: () => go('lesson', { id, i }),
    bar: `<div class="steps" role="img" aria-label="Ekran ${i + 1} / ${screens.length}">${screens.map((_, k) => `<span${k <= i ? ' class="on"' : ''}></span>`).join('')}</div>` };
  if (s.type === 'drill') return drill(id);
  if (s.type === 'mix') return mix(id);
  if (s.type === 'part') return play({ song: s.song, lesson: id, from: s.from, to: s.to, k: s.k, of: s.of });
  if (s.type === 'rhythm') return rhythm(id);
  if (s.type === 'song') return play({ song: s.song, lesson: id });
  if (s.type === 'press') return press(l, s.notes);
  if (s.type === 'learn') return learn(l, s.i);
  lessonEnd(l, screens);
}
const forceButton = l => isDone(l.id) ? '' : '<button id="force">Dersi bitti say</button>';
function wireForce(l) {
  if ($('force')) $('force').onclick = () => { markDone(l.id); afterLesson(l); };
}
function afterLesson(l) {
  const n = LESSONS[LESSONS.indexOf(l) + 1];
  if (n) go('lesson', n.id); else go('home');
}
function learn(l, i) {
  const picture = l.fingers ? `<div class="card">${keyboard(Object.keys(l.fingers).map(Number), l.fingers)}</div>` : '';
  page(l.title, `<div class="card"><p>${l.text[i]}</p></div>${picture}
    <div class="row">${forceButton(l)}<button id="next" class="primary">Devam ›</button></div>`, ['home']);
  $('next').onclick = flow.next;
  wireForce(l);
}
function press(l, notes) {
  let k = 0;
  const fingers = l.fingers || {};
  page('Tuşa bas', `<div class="card" id="card"></div><div id="keys"></div>
    <div class="row"><button id="skip">Geç</button><button id="next" class="primary" hidden>Devam ›</button></div>`, ['home']);
  const show = () => {
    if (k >= notes.length) {
      onNote = null; $('skip').hidden = true; $('next').hidden = false;
      return say('✓ Tuşları buldun.');
    }
    $('card').innerHTML = `<p style="text-align:center">${name(notes[k])} tuşuna bas.</p>` + single(notes[k]);
    $('keys').innerHTML = keyboard([notes[k]], fingers, notes);
  };
  onNote = m => {
    if (m !== notes[k]) return say(`Duyduğum: ${noteLabel(m)}.${octaveHint(m, notes[k])}`);
    say(`✓ ${name(m)}`); k++; show();
  };
  $('skip').onclick = () => { k++; show(); };
  $('next').onclick = flow.next;
  show();
}
function lessonEnd(l, screens) {
  const done = isDone(l.id), stars = lessonStars(progress, stepKeys(l));
  const missing = screens.findIndex(s => s.key && !stepStars(progress, s.key));
  page(l.title, `<div class="card">${done ? `<p class="stars">${stars ? starText(stars) : '✓'}</p><p style="text-align:center">Ders tamam!</p>`
    : '<p style="text-align:center">Bir adım eksik kaldı.</p>'}</div>
    <div class="row">${done ? '' : forceButton(l)}<button id="next" class="primary">${done ? 'Sıradaki ders ›' : 'Eksik adıma dön'}</button></div>`, ['home']);
  $('next').onclick = done ? () => afterLesson(l) : () => go('lesson', { id: l.id, i: missing });
  wireForce(l);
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
    say(`Duyduğum: ${noteLabel(m)}. ${m % 12 === target % 12 ? octaveHint(m, target).trim() : 'Mavi tuşa bas.'}`);
  };
  next();
  return { skip: next };
}

function drill(id) {
  const l = LESSONS.find(x => x.id === id), goal = l.drill.length === 1 ? 5 : 12;
  let count = 0, asked = 0;
  page('Alıştırma', `<progress id="bar" max="${goal}" value="0"></progress><div class="card" id="card"></div><div id="keys"></div>
    <div class="row">${forceButton(l)}<button id="skip">Geç</button></div>`, ['home']);
  // the drill cannot be skipped through, so a deaf mic needs a way out here too
  wireForce(l);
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
    $('card').innerHTML = `<p style="text-align:center">${goal} doğru cevap.</p>${resultHtml(stars, true)}`;
    $('keys').innerHTML = ''; $('skip').hidden = true; $('force')?.remove();
    wireResult(flow.next, flow.again);
    return false;
  });
  $('skip').onclick = () => { asked++; c.skip(); };
}

// mixed practice over every note learned so far; only review lessons keep its stars
function mix(id) {
  const l = LESSONS.find(x => x.id === id), pool = mixPool(l, LESSONS), goal = l.review ? 20 : 16;
  let count = 0, asked = 0;
  page('Karışık alıştırma', `<progress id="bar" max="${goal}" value="0"></progress><div class="card" id="card"></div><div id="keys"></div>
    <div class="row">${forceButton(l)}<button id="skip">${l.review ? 'Geç' : 'Bu adımı geç'}</button></div>`, ['home']);
  wireForce(l);
  const c = cards(pool, () => count < 2, firstTry => {
    asked++;
    if (firstTry) $('bar').value = ++count;
    if (count < goal) return true;
    const stars = ratioStars(goal, asked);
    if (l.review) complete([`${l.id}:mix`], stars);
    onNote = null;
    say('🎉 Karışık alıştırma tamam!');
    $('card').innerHTML = `<p style="text-align:center">${goal} doğru cevap.</p>${resultHtml(stars, true)}`;
    $('keys').innerHTML = ''; $('skip').hidden = true; $('force')?.remove();
    wireResult(flow.next, flow.again);
    return false;
  });
  $('skip').onclick = l.review ? () => { asked++; c.skip(); } : flow.next;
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
    const item = `<button class="item" data-song="${s.id}"><b>${s.title}</b><i>${stepStars(progress, 'song:' + s.id) ? starText(stepStars(progress, 'song:' + s.id)) : '›'}</i></button>`;
    html += s.level === 'Benim parçalarım' ? `<div class="row" style="flex-wrap:nowrap;margin:0">${item}<button data-del="${s.id}" aria-label="Sil">✕</button></div>` : item;
  }
  html += `<h2>Kendi parçanı ekle</h2><div class="card"><p>Bir MIDI dosyası (.mid) seç; sağ ve sol el otomatik sadeleştirilir (akorlardan tek nota kalır, ilk ~96 vuruş). Dosya yalnız bu telefonda saklanır, siteye gönderilmez.</p>
    <input type="file" id="midi" accept=".mid,.midi,audio/midi,audio/x-midi"></div>`;
  page('Parçalar', html);
  for (const b of $('view').querySelectorAll('[data-song]')) b.onclick = () => go('play', { song: b.dataset.song });
  for (const b of $('view').querySelectorAll('[data-del]')) b.onclick = () => {
    write('piyano.custom', readCustom().filter(x => x.id !== b.dataset.del));
    SONGS.splice(SONGS.findIndex(x => x.id === b.dataset.del), 1); go('songs');
  };
  $('midi').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const song = midiToSong(new Uint8Array(await file.arrayBuffer())), { trimmed, ...rest } = song;
      const added = { id: 'u' + Date.now().toString(36), title: file.name.replace(/\.[^.]+$/, '').slice(0, 50) + (trimmed ? ' (ilk bölüm)' : ''), level: 'Benim parçalarım', ...rest };
      write('piyano.custom', [...readCustom(), added]); SONGS.push(added);
      go('songs'); say(`Eklendi: ${added.title}. Otomatik sadeleştirme hatalı olabilir; “Dinle” ile kontrol et.`);
    } catch (err) { say(err.message || 'Dosya okunamadı.'); }
  };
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

let showNames = true, speed = 1, playMode = 'wait';
const tempoBpm = {};
// ms between a key strike and the note gate confirming it (3 frames + analysis window); tempo-mode timing is shifted back by this
const LATENCY = 90;
const feedbackHtml = r => `<div class="card"><p><b>%${r.acc}</b> doğruluk${r.bias !== null ? ` · zamanlama ${r.bias > 0 ? '+' : ''}${r.bias} ms (${r.bias > 0 ? 'geç' : 'erken'}), ±${r.spread} ms` : ''}${r.cv !== null ? ` · akış: ${r.cv < 0.2 ? 'çok eşit' : r.cv < 0.35 ? 'iyi' : 'dalgalı'}` : ''}</p>
  <ul style="margin:6px 0;padding-left:20px">${r.tips.map(t => `<li>${t}</li>`).join('')}</ul></div>`;

function play({ song: id, lesson: lessonId, from, to, k, of }) {
  const song = SONGS.find(s => s.id === id), list = events(song);
  const twoAtOnce = list.some(e => e.notes.length > 1);
  const all = [...new Set(list.flatMap(e => e.notes))];
  const total = songBeats(song), bar = song.bar || 4, pick = song.pick || 0, scale = song.scale || 38;
  // a section plays only the events from..to (beats); without from/to it is the whole piece
  const isPart = from !== undefined, first = b => { const k = list.findIndex(e => e.beat >= b); return k < 0 ? list.length : k; };
  const lo = isPart ? first(from) : 0, hi = isPart ? first(to) : list.length;
  // finger numbers only where a hand never leaves its position
  const fingers = Object.assign({}, ...[[song.left, LH], [song.right, RH]]
    .map(([text, map]) => text && parse(text).every(n => n.m === null || map[n.m]) ? map : {}));
  let at = lo, player = null, frame = null, hold = null, run = null, bpm = tempoBpm[id] || song.bpm || 60;
  let rec = { hits: [], wrong: [], miss: [], clean: false };
  const mode = () => (isPart ? 'wait' : playMode);
  const missed = new Set(), inLesson = !!flow, again = flow && flow.again, next = flow ? flow.next : () => go('songs');
  page(isPart ? `${song.title} · bölüm ${k}/${of}` : song.title, `<div class="row"><button id="listen">▶ Dinle</button>${[0.5, 0.75, 1].map(v =>
    `<button data-speed="${v}" aria-pressed="${v === speed}">%${v * 100}</button>`).join('')}</div>
    ${isPart ? '' : `<div class="row"><button data-mode="wait">Bekle</button><button data-mode="tempo">Tempo</button></div>
    <div class="row" id="trow"><button id="bm">−</button><b id="bv"></b><button id="bp">+</button><button id="go" class="primary">Başla</button></div>`}
    <div id="cnt" style="text-align:center;font-size:40px;min-height:50px"></div>
    <div id="result"></div><div class="card" id="sheet"></div><div id="keys"></div>
    <div class="row"><button id="again">⟲ Baştan</button><button id="skip">Geç</button><button id="names" aria-pressed="${showNames}">Nota adları</button></div>`,
    inLesson ? ['home'] : ['songs']);
  const slide = beat => { $('strip').style.transform = `translateX(${HEAD - slideX(beat, bar, pick, scale)}px)`; };
  const light = notes => { $('keys').innerHTML = keyboard(notes, fingers, all); };
  const mark = now => {
    for (const g of $('sheet').querySelectorAll('[data-i]')) {
      const i = +g.dataset.i;
      g.setAttribute('class', i < lo ? '' : missed.has(i) && i <= at ? 'bad' : i < at ? 'ok' : i === now ? 'now' : '');
    }
  };
  // the wait-for-me view: strip parked on the note to play (in a tempo run the strip follows the clock instead)
  const update = () => {
    if (!run) { $('strip').style.transition = ''; slide(at < hi ? list[at].beat : at < list.length ? list[at].beat : total); }
    mark(at < hi ? at : -1);
    light(at < hi ? list[at].notes : []);
  };
  const draw = () => { $('sheet').innerHTML = sheet(song, showNames); update(); };
  const stopRun = () => {
    if (run) { cancelAnimationFrame(run.frame); run = null; }
    if ($('cnt')) $('cnt').textContent = '';
    if ($('go')) $('go').textContent = 'Başla';
  };
  // kind 'hit' = the expected note was heard at time t; 'miss' = skipped or the tempo clock ran past it
  const advance = (kind = 'hit', t = performance.now() - LATENCY) => {
    if (at >= hi) return;
    if (kind === 'hit') {
      rec.hits.push({ i: at, t, off: run ? t - (run.t0 + list[at].beat * run.spb) : 0, clean: rec.clean }); rec.clean = true;
    } else { rec.miss.push(at); rec.clean = false; missed.add(at); }
    at++; say('');
    if (!player) update();
    if (at < hi) return;
    const tempo = !!run;
    stopRun();
    if (isPart) {
      // no button to press: let the last note fade, then the next section (or the whole piece) opens by itself
      say('✓ Bölüm tamam, devam…');
      return void (hold = setTimeout(next, 900));
    }
    const stars = ratioStars(list.length - missed.size, list.length);
    // a review lesson earns its own song step only when played inside it
    complete(['song:' + id, ...LESSONS.filter(l => l.songs?.includes(id) && !l.review).map(l => `${l.id}:${id}`),
      ...(lessonId ? [`${lessonId}:${id}`] : [])], stars);
    say('🎉 Parça bitti!');
    const fb = analyzePlay({ beats: list.map(e => e.beat), hits: rec.hits, wrong: rec.wrong, miss: rec.miss, tempo, stars,
      label: i => list[i].notes.map(noteLabel).join('+') });
    $('result').innerHTML = `<div class="card">${resultHtml(stars, inLesson)}</div>${feedbackHtml(fb)}`;
    wireResult(next, again || restart);
    $('result').scrollIntoView({ block: 'center', behavior: 'smooth' });
  };
  const silence = () => {
    if (!player) return;
    cancelAnimationFrame(frame);
    player.close(); player = null;
    $('listen').textContent = '▶ Dinle';
    update();
  };
  const restart = () => {
    silence(); stopRun(); at = lo; missed.clear(); rec = { hits: [], wrong: [], miss: [], clean: false };
    $('result').innerHTML = ''; say(''); update(); resetListening();
  };
  const skip = () => { silence(); if (at < hi) advance('miss'); };
  const waiting = () => mode() === 'tempo' && !run;                       // tempo chosen, Başla not pressed
  const counting = t => run && t < run.t0 - run.spb * 0.6;               // before the first beat
  if (twoAtOnce) chord = {
    expected: () => at < hi && !waiting() ? list[at].notes : undefined, all,
    advance: () => { if (!waiting() && !counting(performance.now() - LATENCY)) advance(); },
  };
  else onNote = (m, t = performance.now() - LATENCY) => {
    if (at >= hi || waiting() || counting(t)) return;
    const want = list[at].notes[0];
    if (m === want) return advance('hit', t);
    rec.wrong.push({ i: at, m }); rec.clean = false;
    // the right note in another octave is not held against the player
    if (m % 12 !== want % 12) { missed.add(at); mark(at); }
    say(`Duyduğum: ${noteLabel(m)}. Beklenen: ${noteLabel(want)}.`);
  };
  const startRun = () => {
    if (!audio) return say('Önce üstten 🎤 ile mikrofonu aç.');
    restart();
    const spb = 60000 / bpm, t0 = performance.now() + 4 * spb;
    run = { t0, spb, frame: 0 };
    $('go').textContent = 'Durdur'; $('strip').style.transition = 'none';
    const tick = () => {
      if (!run) return;
      const now = performance.now(), beat = (now - t0) / spb;
      $('cnt').textContent = beat < 0 ? String(Math.ceil(-beat)) : '';
      slide(Math.max(0, beat));
      // the clock runs past a note nobody played: it counts as missed
      while (run && at < hi) {
        const gap = (list[at + 1] ? list[at + 1].beat : total) - list[at].beat;
        if (now <= t0 + list[at].beat * spb + (gap >= 1 ? 0.5 * spb : 0.6 * gap * spb + 100)) break;
        advance('miss');
      }
      if (run) run.frame = requestAnimationFrame(tick);
    };
    run.frame = requestAnimationFrame(tick);
  };
  const controls = () => {
    if (isPart) return;
    for (const b of $('view').querySelectorAll('[data-mode]')) b.setAttribute('aria-pressed', b.dataset.mode === playMode);
    $('trow').hidden = playMode !== 'tempo'; $('bv').textContent = bpm + ' bpm';
  };
  if (!isPart) {
    for (const b of $('view').querySelectorAll('[data-mode]')) b.onclick = () => { playMode = b.dataset.mode; restart(); controls(); };
    $('bm').onclick = () => { bpm = tempoBpm[id] = Math.max(30, bpm - 5); controls(); };
    $('bp').onclick = () => { bpm = tempoBpm[id] = Math.min(160, bpm + 5); controls(); };
    $('go').onclick = () => (run ? restart() : startRun());
    controls();
  }
  $('again').onclick = restart;
  $('skip').onclick = skip;
  $('names').onclick = () => { showNames = !showNames; $('names').setAttribute('aria-pressed', showNames); silence(); draw(); };
  for (const b of $('view').querySelectorAll('[data-speed]')) b.onclick = () => {
    speed = +b.dataset.speed; silence();
    for (const o of $('view').querySelectorAll('[data-speed]')) o.setAttribute('aria-pressed', o === b);
  };
  $('listen').onclick = () => {
    if (player) return silence();
    stopRun();
    stopMic();
    const ctx = player = new (window.AudioContext || window.webkitAudioContext)();
    const beatTime = 60 / (song.bpm || 100) / speed, start = ctx.currentTime + 0.6;
    for (const hand of [song.left, song.right]) {
      let t = 0;
      for (const n of hand ? parse(hand) : []) {
        if (n.m !== null) pianoNote(ctx, 440 * 2 ** ((n.m - 69) / 12), start + t * beatTime, n.beats * beatTime);
        t += n.beats;
      }
    }
    $('listen').textContent = '■ Durdur';
    $('strip').style.transition = 'none';
    say('Ses gelmezse telefonun sessiz modunu kapat.');
    let lit = '';
    (function tick() {
      const beat = (ctx.currentTime - start) / beatTime;
      if (beat >= total) { silence(); return say('Şimdi sen çal: 🎤 ile mikrofonu aç.'); }
      slide(Math.max(0, beat));
      const notes = soundingAt(song, beat);
      let now = -1;
      while (list[now + 1] && list[now + 1].beat <= beat) now++;
      for (const g of $('sheet').querySelectorAll('[data-i]')) g.setAttribute('class', +g.dataset.i === now ? 'now' : '');
      // redraw the keyboard only when the keys change
      if (lit !== `${now}:${notes}`) { lit = `${now}:${notes}`; light(notes); }
      frame = requestAnimationFrame(tick);
    })();
  };
  hush = silence;
  leave = () => { clearTimeout(hold); silence(); stopRun(); };
  draw();
}

function rhythm(id) {
  const l = LESSONS.find(x => x.id === id), BEAT = 750, TITLE = { 1: '♩ 1', 2: '𝅗𝅥 2', 4: '𝅝 4' };
  let round = 0, fails = 0, frame = null, start = 0, taps = [], clicks = null;
  page('Ritim', `<div class="card"><p id="round"></p><div class="values" id="values"></div><div id="beat"></div></div>
    <button id="tap" class="primary">Başlat</button><div id="result"></div><div class="row"><button id="skip">Geç</button></div>`, ['home']);
  const { next, again } = flow;
  $('skip').onclick = next;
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
    $('skip').hidden = true;
    $('result').innerHTML = `<div class="card">${resultHtml(stars, true)}</div>`;
    wireResult(next, again);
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

const SCREENS = { test: micTest, home, lesson, songs, play, read: readTrainer };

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
  hush();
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
      if (screen.id === 'test') showTest(rms, detectPitchWide(buf.subarray(buf.length - 4096), context.sampleRate), media.getAudioTracks()[0], context);
      if (chord) {
        const expected = chord.expected();
        if (!expected) return;
        const levels = {};
        for (const m of chord.all) levels[m] = hear(buf, context.sampleRate, m);
        $('heard').textContent = 'Beklenen: ' + expected.map(name).join(' + ');
        if (follow(expected, levels)) chord.advance();
        return;
      }
      const hz = detectPitchWide(buf.subarray(buf.length - 4096), context.sampleRate);
      const midi = gate(hz === null ? null : freqToMidi(hz), rms);
      if (midi === null) return;
      $('heard').textContent = 'Duyduğum: ' + noteLabel(midi);
      onNote?.(midi, performance.now() - LATENCY);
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
