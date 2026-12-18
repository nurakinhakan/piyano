// Course data. Notes: C3..C5, "r" = rest, ":n" = length in quarter beats.
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
function parse(text) {
  return text.trim().split(/\s+/).filter(t => t !== '|').map(t => {
    const [n, b] = t.split(':');
    return { m: n === 'r' ? null : 12 * (+n[1] + 1) + NOTE[n[0]], beats: +(b || 1) };
  });
}
// onsets of both hands merged by time: [{beat, notes}]
function events(song) {
  const at = new Map();
  for (const hand of [song.left, song.right]) {
    let t = 0;
    for (const n of hand ? parse(hand) : []) {
      if (n.m !== null) at.set(t, [...(at.get(t) || []), n.m]);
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
