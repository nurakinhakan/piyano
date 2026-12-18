// Course data. Notes: C3..C5, "r" = rest, ":n" = length in quarter beats.
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const STEPS = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };
// "C#4:1.5", "Bb3", "r:2", ":1/3". step/acc give the staff position (Bb sits on B, C# on C), so spelling survives.
function parse(text) {
  return text.trim().split(/\s+/).filter(t => t !== '|').map(t => {
    const [n, b] = t.split(':'), beats = b === undefined ? 1 : b.includes('/') ? b.split('/')[0] / b.split('/')[1] : +b;
    if (n === 'r') return { m: null, beats };
    const x = /^([A-G])([#b]?)(\d)$/.exec(n), acc = x[2] === '#' ? 1 : x[2] === 'b' ? -1 : 0;
    return { m: 12 * (+x[3] + 1) + NOTE[x[1]] + acc, beats, step: 7 * x[3] + STEPS[x[1]], acc };
  });
}
// onsets of both hands merged by time: [{beat, notes}]
function events(song) {
  const at = new Map();
  for (const hand of [song.left, song.right]) {
    let t = 0;
    for (const n of hand ? parse(hand) : []) {
      if (n.m !== null) { const k = Math.round(t * 1e6) / 1e6; at.set(k, [...(at.get(k) || []), n.m]); }
      t += n.beats;
    }
  }
  return [...at].sort((a, b) => a[0] - b[0]).map(([beat, notes]) => ({ beat, notes }));
}

const ODE = 'E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | E4:1.5 D4:.5 D4:2 | E4 E4 F4 G4 | G4 F4 E4 D4 | C4 C4 D4 E4 | D4:1.5 C4:.5 C4:2';
const LAMB = 'E4 D4 C4 D4 | E4 E4 E4:2 | D4 D4 D4:2 | E4 G4 G4:2 | E4 D4 C4 D4 | E4 E4 E4 E4 | D4 D4 E4 D4 | C4:4';
const STAR = 'C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | G4 G4 F4 F4 | E4 E4 D4:2 | C4 C4 G4 G4 | A4 A4 G4:2 | F4 F4 E4 E4 | D4 D4 C4:2';
const BELLS = 'E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | E4 D4 D4 E4 | D4:2 G4:2 | E4 E4 E4:2 | E4 E4 E4:2 | E4 G4 C4:1.5 D4:.5 | E4:4 | F4 F4 F4:1.5 F4:.5 | F4 E4 E4 E4:.5 E4:.5 | G4 G4 F4 D4 | C4:4';

const SONGS = [
  { id: 'c1', title: 'Orta Do Yürüyüşü', level: 'Sağ el', right: 'C4 C4 C4 C4 | C4 C4 C4:2 | C4:4' },
  { id: 'buns', title: 'Sıcak Çörekler', level: 'Sağ el', right: 'E4 D4 C4:2 | E4 D4 C4:2 | C4:.5 C4:.5 C4:.5 C4:.5 D4:.5 D4:.5 D4:.5 D4:.5 | E4 D4 C4:2' },
  { id: 'lamb', title: "Mary'nin Kuzusu", level: 'Sağ el', right: LAMB },
  { id: 'ode', title: 'Neşeye Övgü', level: 'Sağ el', right: ODE },
  { id: 'bells', title: 'Jingle Bells', level: 'Sağ el', right: BELLS },
  { id: 'star', title: 'Daha Dün Annemizin', level: 'Sağ el', right: STAR },
  { id: 'jacques', title: 'Frère Jacques', level: 'Sağ el', right: 'G4 A4 B4 G4 | G4 A4 B4 G4 | B4 C5 D5:2 | B4 C5 D5:2 | G4 D4 G4:2 | G4 D4 G4:2' },
  { id: 'lc1', title: 'Kalın Do Davulu', level: 'Sol el', left: 'C3 C3 C3 C3 | C3 C3 C3:2 | C3:4' },
  { id: 'lbuns', title: 'Çörekler (sol el)', level: 'Sol el', left: 'E3 D3 C3:2 | E3 D3 C3:2 | C3 C3 D3 D3 | E3 D3 C3:2' },
  { id: 'lwalk', title: 'Sol El Yürüyüşü', level: 'Sol el', left: 'C3 D3 E3 F3 | G3:2 G3:2 | A3 G3 F3 E3 | D3:2 C3:2 | C3 E3 G3 E3 | F3 A3 G3:2 | E3 D3 C3 D3 | C3:4' },
  { id: 'pass', title: 'Paslaşma', level: 'İki el sırayla', right: 'r:4 | C4 D4 E4:2 | r:4 | E4 F4 G4:2 | r:4 | G4 F4 E4:2 | r:4 | D4 D4 C4:2', left: 'C3 D3 E3:2 | r:4 | E3 F3 G3:2 | r:4 | G3 F3 E3:2 | r:4 | D3 D3 C3:2 | r:4' },
  { id: 'lamb2', title: "Mary'nin Kuzusu (iki el)", level: 'İki el', right: LAMB, left: 'C3:4 | C3:4 | G3:4 | C3:4 | C3:4 | C3:4 | G3:4 | E3:4' },
  { id: 'ode2', title: 'Neşeye Övgü (iki el)', level: 'İki el', right: ODE, left: 'C3:4 | E3:4 | E3:4 | G3:4 | C3:4 | E3:4 | E3:4 | E3:4' },
  { id: 'bells2', title: 'Jingle Bells (iki el)', level: 'İki el', right: BELLS, left: 'C3:4 | C3:4 | C3:4 | C3:4 | D3:4 | C3:4 | G3:4 | G3:2 E3:2 | C3:4 | C3:4 | C3:4 | C3:4 | D3:4 | C3:4 | D3:4 | E3:4' },
];

// drill: notes to practise; fingers: note -> finger number shown on the keyboard picture
const RH = { 60: 1, 62: 2, 64: 3, 65: 4, 67: 5 }, LH = { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1 };
const LESSONS = [
  { id: 'r1', part: 'Sağ el', title: 'Orta Do', fingers: { 60: 1 }, drill: [60], songs: ['c1'],
    text: ['Klavyede siyah tuşlar ikili ve üçlü gruplar hâlinde dizilir. Her ikili grubun hemen solundaki beyaz tuş Do’dur.', 'Klavyenin ortasındaki Do’ya “orta Do” denir. Sağ elinin başparmağını ona koy. Başparmak 1, serçe parmak 5 numaradır.', 'Bileğin düz, parmakların avucunda küçük bir top tutuyormuş gibi kıvrık olsun. Omuzların rahat.'] },
  { id: 'r2', part: 'Sağ el', title: 'Re ve Mi', fingers: { 60: 1, 62: 2, 64: 3 }, drill: [60, 62, 64], songs: ['buns'],
    text: ['Do’nun sağındaki iki beyaz tuş Re ve Mi’dir. Re’yi 2., Mi’yi 3. parmakla çal.', 'Portede orta Do’nun ortasından küçük bir ek çizgi geçer. Re çizgilerin hemen altında, Mi en alt çizgidedir.', 'Bayraklı notalar (sekizlik) diğerlerinden iki kat hızlı çalınır.'] },
  { id: 'r3', part: 'Sağ el', title: 'Fa ve Sol: beş parmak', fingers: RH, drill: [60, 62, 64, 65, 67], songs: ['lamb', 'ode'],
    text: ['Her parmağa bir tuş: 1 Do, 2 Re, 3 Mi, 4 Fa, 5 Sol. Buna “Do pozisyonu” denir; elin yerinden oynamaz.', 'Portede notalar yukarı çıktıkça ses incelir: çizgi, ara, çizgi, ara diye sırayla ilerler.'] },
  { id: 'v1', part: 'Sağ el', title: 'Tekrar: sağ el', review: true, songs: ['buns', 'lamb'],
    text: ['Bu derste yeni nota yok. Şimdiye kadar öğrendiklerini karışık çalacaksın.'] },
  { id: 't1', part: 'Ritim', title: 'Nota süreleri', rhythm: [[1, 1, 1, 1, 2, 2], [2, 1, 1, 4], [1, 1, 2, 1, 1, 2]], songs: ['bells'],
    text: ['Dörtlük nota (içi dolu) 1 vuruş, ikilik (içi boş, saplı) 2 vuruş, birlik (içi boş, sapsız) 4 vuruş sürer. Bir ölçüde 4 vuruş vardır.', 'Yanında nokta olan nota yarım kat daha uzundur; bayraklı sekizlik yarım vuruştur.', 'Tık seslerini ve sayıları izle. Dört sayımdan sonra her notanın başladığı anda büyük düğmeye dokun. Ses gelmezse sessiz modu kapat.'] },
  { id: 'r4', part: 'Sağ el', title: 'La, Si ve ince Do', fingers: { 67: 1, 69: 2, 71: 3, 72: 4, 74: 5 }, drill: [60, 62, 64, 65, 67, 69, 71, 72, 74], songs: ['star', 'jacques'],
    text: ['Sol’den sonra La, Si ve yeniden Do gelir; Do’dan Do’ya bu aralığa oktav denir. İnce Do’nun üstünde yine Re vardır.', 'Daha Dün Annemizin’de elin Do pozisyonunda kalır, La için 5. parmağını bir tuş uzat.', 'Frère Jacques için resimdeki “Sol pozisyonu”na geç: 1 Sol, 2 La, 3 Si, 4 Do, 5 Re. Sondaki Sol-Re-Sol’de elini sola kaydır: 1 Re, 4 Sol.'] },
  { id: 'v2', part: 'Sağ el', title: 'Tekrar: sağ el 2', review: true, songs: ['star'],
    text: ['Bu derste yeni nota yok. Şimdiye kadar öğrendiklerini karışık çalacaksın.'] },
  { id: 'l1', part: 'Sol el', title: 'Fa anahtarı ve kalın Do', fingers: { 48: 5 }, drill: [48], songs: ['lc1'],
    text: ['Sol el, orta Do’nun solundaki kalın sesleri çalar. Orta Do’dan bir önceki Do’yu bul ve sol serçe parmağını (5) koy.', 'Bu sesler fa anahtarıyla yazılır. Kalın Do, alttan ikinci aradadır.'] },
  { id: 'l2', part: 'Sol el', title: 'Sol el beş parmak', fingers: LH, drill: [48, 50, 52, 53, 55], songs: ['lbuns'],
    text: ['Sol elde numaralar ayna gibidir: 5 Do, 4 Re, 3 Mi, 2 Fa, 1 (başparmak) Sol.', 'Önce yavaş çal, nota adını içinden söyle.'] },
  { id: 'l3', part: 'Sol el', title: 'La ve Si (kalın)', fingers: { 48: 5, 50: 4, 52: 3, 53: 2, 55: 1, 57: 1, 59: 1 }, drill: [48, 50, 52, 53, 55, 57, 59], songs: ['lwalk'],
    text: ['Kalın La fa anahtarında en üst çizgide, Si onun hemen üstündedir.', 'La ve Si’ye uzanmak için başparmağını sağa aç.'] },
  { id: 'v3', part: 'Sol el', title: 'Tekrar: sol el', review: true, songs: ['lwalk'],
    text: ['Bu derste yeni nota yok. Şimdiye kadar öğrendiklerini karışık çalacaksın.'] },
  { id: 'b1', part: 'İki el', title: 'Eller sırayla', songs: ['pass'],
    text: ['İki porteden üstteki sağ el, alttaki sol el içindir. Sağ başparmak orta Do’da, sol serçe kalın Do’da.', 'Bu parçada eller aynı anda basmıyor: sol sorar, sağ cevaplar.'] },
  { id: 'b2', part: 'İki el', title: 'Birlikte: uzun bas', songs: ['lamb2'],
    text: ['Alt alta duran notalar aynı anda basılır. Sol el ölçü başında basar ve tuşu 4 vuruş tutar, sağ el ezgiyi sürdürür.', 'Önce her eli ayrı çalış, sonra birleştir. Çok yavaş başlamak en hızlı yoldur.', 'İki eli dinlemek tek eli dinlemek kadar güvenilir değil: doğru çaldığın hâlde ilerlemezse “Geç” düğmesine bas.'] },
  { id: 'b3', part: 'İki el', title: 'İlk iki el parçaların', songs: ['ode2', 'bells2'],
    text: ['Bunlar kursun son parçaları. Takıldığın ölçüyü tek tek, sonra baştan çal.', '“Dinle” düğmesiyle parçanın nasıl duyulacağını önce işitebilirsin.'] },
  { id: 'v4', part: 'İki el', title: 'Tekrar: iki el', review: true, songs: ['ode2'],
    text: ['Bu derste yeni nota yok. Şimdiye kadar öğrendiklerini karışık çalacaksın.'] },
];

// ---- Stage B/C content (2026-12-18): scales, sharps and flats, arpeggios, repertoire ----
// bar = beats per bar, pick = beats before the first bar line, bpm = quarter notes per minute,
// scale = px per beat on the strip (16th-note pieces need more room).
// Pieces marked "sadeleştirilmiş" are single-hand melodies written from memory; check them against a score.
SONGS.push(
  { id: 'scG', title: 'Sol majör gamı', level: 'Gamlar', bpm: 70, right: 'G4 A4 B4 C5 D5 E5 F#5 G5 F#5 E5 D5 C5 B4 A4 G4:2' },
  { id: 'scF', title: 'Fa majör gamı', level: 'Gamlar', bpm: 70, right: 'F4 G4 A4 Bb4 C5 D5 E5 F5 E5 D5 C5 Bb4 A4 G4 F4:2' },
  { id: 'scD', title: 'Re majör gamı', level: 'Gamlar', bpm: 70, right: 'D4 E4 F#4 G4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 E4 D4:2' },
  { id: 'scAm', title: 'La minör gamı (armonik)', level: 'Gamlar', bpm: 70, right: 'A4 B4 C5 D5 E5 F5 G#5 A5 G#5 F5 E5 D5 C5 B4 A4:2' },
  { id: 'sc2', title: 'İki oktav Do gamı', level: 'Gamlar', bpm: 80,
    right: 'C4:.5 D4:.5 E4:.5 F4:.5 G4:.5 A4:.5 B4:.5 C5:.5 D5:.5 E5:.5 F5:.5 G5:.5 A5:.5 B5:.5 C6' },
  { id: 'arp', title: 'Arpej: Do–Fa–Sol–Do', level: 'Gamlar', bpm: 70, right: 'C4 E4 G4 C5 F4 A4 C5 F5 G4 B4 D5 G5 C5:4' },
  { id: 'alb', title: 'Sol el: Alberti bası', level: 'Gamlar', bpm: 70,
    left: 'C3 G3 E3 G3 C3 G3 E3 G3 F3 C4 A3 C4 F3 C4 A3 C4 G3 D4 B3 D4 G3 D4 B3 D4 C3:4' },
  { id: 'amaz', title: 'Amazing Grace (sadeleştirilmiş)', level: 'Orta parçalar', bar: 3, pick: 1, bpm: 70,
    right: 'G4 C5:2 E5:.5 C5:.5 E5:2 D5 C5:2 A4 G4:2 G4 C5:2 E5:.5 C5:.5 E5:2 D5 G5:3' },
  { id: 'bday', title: 'İyi ki doğdun', level: 'Orta parçalar', bar: 3, pick: 1, bpm: 80,
    right: 'G4:.5 G4:.5 A4 G4 C5 B4:2 G4:.5 G4:.5 A4 G4 D5 C5:2 G4:.5 G4:.5 G5 E5 C5 B4 A4 F5:.5 F5:.5 E5 C5 D5 C5:3' },
  { id: 'minuet', title: 'Menuet in G (Petzold, sadeleştirilmiş)', level: 'Orta parçalar', bar: 3, bpm: 80,
    right: 'D5 G4:.5 A4:.5 B4:.5 C5:.5 D5 G4 G4 E5 C5:.5 D5:.5 E5:.5 F#5:.5 G5 G4 G4 C5 D5:.5 C5:.5 B4:.5 A4:.5 B4 C5:.5 B4:.5 A4:.5 G4:.5 F#4 G4:.5 A4:.5 B4:.5 G4:.5 A4:3' },
  { id: 'moon', title: 'Ay Işığı: arpej kalıbı (Beethoven, sadeleştirilmiş)', level: 'İleri parçalar', bpm: 52, scale: 114, // the two-hand follower cannot track 3 notes per beat, so only the right hand is checked
    right: Array(8).fill('G#3:1/3 C#4:1/3 E4:1/3').join(' ') },
  { id: 'elise', title: 'Für Elise (Beethoven, açılış)', level: 'İleri parçalar', bar: 1.5, pick: 0.5, bpm: 60, scale: 152,
    right: 'E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 r:.25 C4:.25 E4:.25 A4:.25 B4:.5 r:.25 E4:.25 G#4:.25 B4:.25 C5:.5 r:.25 E4:.25 E5:.25 D#5:.25 E5:.25 D#5:.25 E5:.25 B4:.25 D5:.25 C5:.25 A4:.5 r:.25 C4:.25 E4:.25 A4:.25 B4:.5 r:.25 E4:.25 C5:.25 B4:.25 A4:1.5' },
  { id: 'turca', title: 'Alla Turca (Mozart, açılış)', level: 'İleri parçalar', bar: 2, bpm: 60, scale: 152,
    right: 'B4:.25 A4:.25 G#4:.25 A4:.25 C5 D5:.25 C5:.25 B4:.25 C5:.25 E5 F5:.25 E5:.25 D#5:.25 E5:.25 B5:.25 A5:.25 G#5:.25 A5:.25 B5:.25 A5:.25 G#5:.25 A5:.25 C6 A5:.5 C6:.5 C6' },
);
LESSONS.push(
  { id: 'g1', part: 'Gamlar', title: 'Siyah tuşlar: Fa♯ ve Sol majör', drill: [66], songs: ['scG'],
    text: ['Siyah tuşlar bir beyaz tuşun yarım ses yukarısıdır ve diyez (♯) ile gösterilir. Fa’nın hemen sağındaki siyah tuş Fa♯’tır.',
      'Gam, seslerin belli bir sırayla dizilmesidir. Sol majör gamı Sol’den başlar ve Fa yerine Fa♯ kullanır. Portede Fa♯ notasının soluna ♯ işareti konur.'] },
  { id: 'g2', part: 'Gamlar', title: 'Bemol: Si♭ ve Fa majör', flat: true, drill: [70], songs: ['scF'],
    text: ['Bemol (♭) bir sesi yarım ses aşağı indirir. Si’nin hemen solundaki siyah tuş Si♭’tir; Fa majör gamında Si yerine bu çalınır.',
      'Aynı siyah tuşa hem La♯ hem Si♭ denir; hangisinin yazılacağını gamın içinde hangi harfin kullanıldığı belirler.'] },
  { id: 'g3', part: 'Gamlar', title: 'Do♯ ve Re majör', drill: [73], songs: ['scD'],
    text: ['Re majörde iki diyez vardır: Fa♯ ve Do♯. Do♯ Do’nun sağındaki siyah tuştur.',
      'Majör gamların hepsi aynı kalıbı izler: tam-tam-yarım-tam-tam-tam-yarım. Başladığın sesi değiştirirsen siyah tuşlar bu kalıbı korumak için gelir.'] },
  { id: 'g4', part: 'Gamlar', title: 'La minör', drill: [80], songs: ['scAm'],
    text: ['Minör gamlar daha “hüzünlü” duyulur. La minör gamı hep beyaz tuşlardır; armonik biçimde Sol sesi Sol♯’ya yükselir.',
      'Bu yükseltme sona doğru gamı çekici yapar. Do majör ve La minör aynı notaları paylaşır.'] },
  { id: 'v5', part: 'Gamlar', title: 'Tekrar: gamlar', review: true, songs: ['scG'],
    text: ['Bu derste yeni nota yok. Şimdiye kadar öğrendiklerini karışık çalacaksın.'] },
  { id: 'o1', part: 'Oktavlar ve akorlar', title: 'İki oktav gam', drill: [76, 77, 79, 81, 83, 84], songs: ['sc2'],
    text: ['İki oktav gam için elin tuşlar boyunca kayar. Başparmağını 3. ya da 4. parmağın altından geçirerek yeni pozisyona geç.',
      'Sekizlik notalar (yarım vuruş) iki kat hızlıdır. Önce yavaş çal; hız doğruluktan sonra gelir.'] },
  { id: 'o2', part: 'Oktavlar ve akorlar', title: 'Akor ve arpej', songs: ['arp'],
    text: ['Akor, aynı anda çalınan üç ya da daha çok sestir. Do majör akoru Do-Mi-Sol’dür: gamın 1., 3. ve 5. sesi.',
      'Arpej, akoru ses ses çalmaktır. Burada Do, Fa ve Sol akorlarını arpej yaparak çalacaksın.'] },
  { id: 'o3', part: 'Oktavlar ve akorlar', title: 'Sol el: Alberti bası', songs: ['alb'],
    text: ['Alberti bası eşlik kalıbıdır: akorun en alt sesi, en üst sesi, ortası, yine en üst sesi. Klasik dönemin piyano eşlikleri böyle akar.',
      'Sol elin 5-1-3-1 parmaklarıyla çal. Eller sakin kalsın, sadece parmaklar hareket etsin.'] },
  { id: 'p1', part: 'Repertuvar I', title: 'Amazing Grace', songs: ['amaz'],
    text: ['Üçlük ölçü: her ölçüde 3 vuruş vardır, ilk vuruş en güçlüdür. Parça ilk ölçüden önce tek bir notayla başlar (anakruz).'] },
  { id: 'p2', part: 'Repertuvar I', title: 'İyi ki doğdun', songs: ['bday'],
    text: ['Yine üçlük ölçü ve bir anakruz. Yarım vuruşluk kısa notaları eşit ve hızlı çal.'] },
  { id: 'p3', part: 'Repertuvar I', title: 'Menuet in G', songs: ['minuet'],
    text: ['Menuet üç vuruşluk bir barok danstır. Bu sadeleştirilmiş sürümde yalnız ezgiyi çalıyorsun; el değiştirme, Fa♯ ve Sol majör bilgin işine yarar.'] },
  { id: 'p4', part: 'Repertuvar II', title: 'Ay Işığı: arpej kalıbı', songs: ['moon'],
    text: ['Sağ el aynı üç sesi (Sol♯-Do♯-Mi) üçlemelerle tekrar eder: vuruş başına üç nota. Uygulama yalnız sağ eli dinler.',
      'Sol el ilk ölçüde Do♯3, ikinci ölçüde Si2 notasını uzun uzun tutar; bunu sen çal, uygulama kontrol etmez. Pedal yok, tuşları tutarak legato hissi ver.'] },
  { id: 'p5', part: 'Repertuvar II', title: 'Für Elise (açılış)', songs: ['elise'],
    text: ['Bu parça onaltılık notalarla yazılmıştır: dörtlüğün dörtte biri. Ritim çok hızlı gelirse hızı düşür.',
      'Mi-Re♯ sallantısı iki parmakla yapılır (4-3). İlk iki nota ölçüden önce gelir.'] },
  { id: 'p6', part: 'Repertuvar II', title: 'Alla Turca (açılış)', songs: ['turca'],
    text: ['Mozart’ın Türk Marşı. Hızlı onaltılık kalıpları yavaş çalmaya başla, doğruluk gelince hızı artır.'] },
);
