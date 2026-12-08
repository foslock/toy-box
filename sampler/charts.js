// The charts: what each hoop's printed cloth shows, cell by cell, plus the 5×7 letters used both
// in the charts and for every stitched heading in the UI.

export const N = 36;                 // cells across the hoop
export const RING = 16;              // cells further than this from the centre start stitched (the border band)

// Thread colours, keyed by the letters the sprites use. Roughly a stranded-cotton card.
export const THREADS = {
  K: '#2e231d', R: '#ab2a31', r: '#de7d83', G: '#2e6634', g: '#84ab50', B: '#2a4d8c', b: '#86a8d0',
  Y: '#c4851c', y: '#ebc95e', N: '#7d522c', n: '#bf8d5c', P: '#6a4683', p: '#a98bc0', O: '#cf6429', W: '#f8f4ea', S: '#95a4ae',
};
const KEYS = Object.keys(THREADS);
export const COLOURS = ['ground', ...KEYS];           // index 0 is the hoop's ground thread
export const idx = k => KEYS.indexOf(k) + 1;

// ---------------------------------------------------------------- 5×7 letters
const F = {
  A: [14,17,17,31,17,17,17], B: [30,17,17,30,17,17,30], C: [14,17,16,16,16,17,14], D: [28,18,17,17,17,18,28],
  E: [31,16,16,30,16,16,31], F: [31,16,16,30,16,16,16], G: [14,17,16,23,17,17,15], H: [17,17,17,31,17,17,17],
  I: [14,4,4,4,4,4,14], J: [7,2,2,2,2,18,12], K: [17,18,20,24,20,18,17], L: [16,16,16,16,16,16,31],
  M: [17,27,21,21,17,17,17], N: [17,17,25,21,19,17,17], O: [14,17,17,17,17,17,14], P: [30,17,17,30,16,16,16],
  Q: [14,17,17,17,21,18,13], R: [30,17,17,30,20,18,17], S: [15,16,16,14,1,1,30], T: [31,4,4,4,4,4,4],
  U: [17,17,17,17,17,17,14], V: [17,17,17,17,17,10,4], W: [17,17,17,21,21,21,10], X: [17,17,10,4,10,17,17],
  Y: [17,17,17,10,4,4,4], Z: [31,1,2,4,8,16,31],
  0: [14,17,19,21,25,17,14], 1: [4,12,4,4,4,4,14], 2: [14,17,1,2,4,8,31], 3: [31,2,4,2,1,17,14],
  4: [2,6,10,18,31,2,2], 5: [31,16,30,1,1,17,14], 6: [6,8,16,30,17,17,14], 7: [31,1,2,4,8,8,8],
  8: [14,17,17,14,17,17,14], 9: [14,17,17,15,1,2,12],
  '!': [4,4,4,4,4,0,4], '.': [0,0,0,0,0,12,12], ',': [0,0,0,0,12,4,8], '%': [24,25,2,4,8,19,3],
  '-': [0,0,0,31,0,0,0], "'": [12,4,8,0,0,0,0], '&': [12,18,20,8,21,18,13], '?': [14,17,1,2,4,0,4],
  '/': [1,1,2,4,8,16,16], ':': [0,12,12,0,12,12,0], '♥': [0,10,31,31,14,4,0], ' ': [0,0,0,0,0,0,0],
};
// Narrow glyphs keep stitched words from looking gappy.
const W3 = { '!': 3, '.': 2, ',': 2, "'": 2, ':': 2, ' ': 3, I: 5, 1: 5 };

// Cells of a string set in the 5×7 letters: [{x, y}], plus its width.
export function textCells(str) {
  const out = []; let x = 0;
  for (const ch of String(str).toUpperCase()) {
    const g = F[ch] || F['?'];
    const w = W3[ch] || 5;
    const shift = (ch === '.' || ch === ',' || ch === "'" || ch === ':') ? -2 : (ch === '!' ? -1 : 0);
    for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) if (g[r] & (16 >> c)) out.push({ x: x + c + shift, y: r });
    x += w + 1;
  }
  return { cells: out, w: Math.max(0, x - 1) };
}

// ---------------------------------------------------------------- sprites
const S = {
  heart: [
    '.RR.RR.',
    'RRRRRRR',
    'RRRrRRR',
    '.RRRRR.',
    '..RRR..',
    '...R...'],
  house: [
    '.........K.......',
    '.....R...K.......',
    '....RRR..K.......',
    '...RRRRR.........',
    '..RRRRRRR........',
    '.RRRRRRRRR.......',
    'RRRRRRRRRRR......'],
  houseBody: [
    'nnnnnnnnn',
    'nbbnnnbbn',
    'nbbnnnbbn',
    'nnnnKnnnn',
    'nnnnKnnnn',
    'nnnnKnnnn'],
  tree: [
    '..G..',
    '.GGG.',
    'GGgGG',
    '.GGG.',
    'GgGGG',
    'GGGgG',
    '..N..',
    '..N..'],
  bird: [
    'K...K',
    '.K.K.',
    '..K..'],
  sun: [
    '.y.y.',
    'yyyyy',
    '.yYy.',
    'yyyyy',
    '.y.y.'],
  berry: [
    'G.G.G',
    '.GGG.',
    'RRRRR',
    'RyRRR',
    'RRRyR',
    '.RyR.',
    '..R..'],
  flower: [
    '.r.',
    'ryr',
    '.r.'],
  ship: [
    '.........RR.........',
    '.........K..........',
    '.......W.K.W........',
    '......WW.K.WW.......',
    '.....WWW.K.WWW......',
    '....WWWW.K.WWWW.....',
    '...WWWWW.K.WWWWW....',
    '..WWWWWW.K.WWWWWW...',
    '.........K..........',
    'NNNNNNNNNNNNNNNNNNNN',
    '.NyNNNyNNNyNNNyNNNN.',
    '..NNNNNNNNNNNNNNNN..'],
  gull: [
    'K.K',
    '.K.'],
  tulip: [
    'X.X.X',
    'XXXXX',
    'XXXXX',
    'XXXXX',
    '.XXX.'],
  pot: [
    'OOOOOOOOOOOOO',
    '.OOOOOOOOOOO.',
    '..OOOyOyOOO..',
    '..OOOOOOOOO..',
    '...OOOOOOO...',
    '...OOOOOOO...'],
  owl: [
    '.N.......N.',
    '.NN.....NN.',
    '.NNNNNNNNN.',
    'NWWWNNNWWWN',
    'WyKyWNWyKyW',
    'NWWWNONWWWN',
    'NNNnnOnnNNN',
    'NnnnNnNnnnN',
    'NnNnnnnnNnN',
    'NnnnNnNnnnN',
    '.NnnnnnnnN.',
    '..NNNNNNN..',
    '..y.....y..'],
  moon: [
    '.WWW.',
    'WWWW.',
    'WWW..',
    'WWWW.',
    '.WWW.'],
  star: [
    '.y.',
    'yyy',
    '.y.'],
};

// ---------------------------------------------------------------- the hoops
export function inHoop(x, y) {
  const dx = x + .5 - N / 2, dy = y + .5 - N / 2;
  return dx * dx + dy * dy <= (N / 2) * (N / 2);
}
export function ringDist(x, y) { return Math.hypot(x + .5 - N / 2, y + .5 - N / 2); }

function canvas() {
  const c = new Uint8Array(N * N);
  const set = (x, y, k) => { if (x >= 0 && y >= 0 && x < N && y < N) c[y * N + x] = typeof k === 'number' ? k : idx(k); };
  const sprite = (name, x, y, swap = {}) => S[name].forEach((row, r) => [...row].forEach((ch, i) => { if (ch !== '.') set(x + i, y + r, swap[ch] || ch); }));
  const text = (str, x, y, k) => { for (const p of textCells(str).cells) set(x + p.x, y + p.y, k); };
  const ctext = (str, y, k) => text(str, Math.round(N / 2 - textCells(str).w / 2), y, k);
  return { c, set, sprite, text, ctext };
}

// The border band: a repeating motif going round the hoop.
function ring(cv, fn) {
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    if (!inHoop(x, y) || ringDist(x, y) <= RING) continue;
    const a = (Math.atan2(y + .5 - N / 2, x + .5 - N / 2) / (Math.PI * 2) + 1) % 1;
    const outer = ringDist(x, y) > RING + 1;
    const k = fn(a, outer, x, y);
    if (k) cv.set(x, y, k);
  }
}

export const HOOPS = [
  {
    key: 'lesson', name: 'First Lesson', sub: 'Old Ada teaches the running stitch', ground: '#dfe5c9', target: 60,
    moths: [], bears: [], lesson: true,
    chart() {
      const cv = canvas();
      ring(cv, (a, o) => (Math.floor(a * 48) % 2 ? 'R' : 'r'));
      cv.ctext('ABC', 8, 'B');
      cv.sprite('heart', 15, 18);
      cv.sprite('flower', 8, 20); cv.sprite('flower', 25, 20);
      cv.ctext('ADA', 26, 'G');
      return cv.c;
    },
  },
  {
    key: 'home', name: 'Home', sub: 'two moths in the linen press', ground: '#cfe0e6', target: 75,
    moths: [4.6, 5.2], bears: [],
    chart() {
      const cv = canvas();
      ring(cv, (a, o) => ((Math.floor(a * 40) + (o ? 1 : 0)) % 2 ? 'G' : 'g'));
      cv.sprite('sun', 7, 5);
      cv.sprite('bird', 20, 5); cv.sprite('bird', 25, 7);
      cv.sprite('house', 12, 7);
      cv.sprite('houseBody', 13, 14);
      cv.sprite('tree', 5, 12); cv.sprite('tree', 26, 12);
      for (let x = 3; x < 33; x++) cv.set(x, 20, 'G');
      for (let x = 4; x < 32; x += 3) cv.set(x, 21, 'g');
      cv.ctext('HOME', 24, 'R');
      return cv.c;
    },
  },
  {
    key: 'berries', name: 'Strawberries', sub: 'three moths and a sunny sill', ground: '#f2dcd2', target: 75,
    moths: [4.8, 5.4, 6.0], bears: [],
    chart() {
      const cv = canvas();
      ring(cv, (a, o) => { const t = Math.floor(a * 60); return o ? (t % 3 ? 'R' : 'G') : (t % 3 === 1 ? 'g' : 0); });
      for (const [x, y] of [[8, 7], [16, 5], [24, 7], [12, 14], [20, 14], [8, 21], [16, 23], [24, 21]]) cv.sprite('berry', x, y);
      for (const [x, y] of [[14, 11], [21, 11], [6, 15], [28, 15], [13, 21], [21, 21]]) cv.sprite('flower', x, y);
      cv.ctext('1846', 29, 'G');
      return cv.c;
    },
  },
  {
    key: 'ship', name: 'The Brig Ann', sub: 'moths below decks, and a woolly bear', ground: '#d5dde8', target: 75,
    moths: [5.0, 5.6, 6.2], bears: [3.4],
    chart() {
      const cv = canvas();
      ring(cv, (a, o) => (o ? 'B' : (Math.floor(a * 44) % 2 ? 'b' : 0)));
      cv.sprite('gull', 6, 7); cv.sprite('gull', 10, 5); cv.sprite('gull', 27, 8);
      cv.sprite('ship', 8, 7);
      for (let y = 20; y < 33; y++) for (let x = 0; x < N; x++) {
        const w = (x + (y % 2 ? 2 : 0)) % 4;
        cv.set(x, y, y % 3 === 0 ? (w < 2 ? 'b' : 'B') : (w === 0 ? 'B' : 'b'));
      }
      cv.ctext('ANN', 23, 'W');
      return cv.c;
    },
  },
  {
    key: 'tulips', name: 'Tulips', sub: 'four moths, one of them quick', ground: '#efe3bf', target: 75,
    moths: [4.8, 5.4, 6.0, 7.4], bears: [3.6],
    chart() {
      const cv = canvas();
      ring(cv, (a, o) => { const t = Math.floor(a * 50); return o ? (t % 2 ? 'G' : 'Y') : (t % 4 === 0 ? 'G' : 0); });
      const stem = (x, y0, y1) => { for (let y = y0; y <= y1; y++) cv.set(x, y, 'G'); };
      stem(17, 11, 23); stem(11, 13, 22); stem(23, 13, 22);
      for (const [x, y] of [[12, 20], [13, 19], [16, 18], [15, 17], [18, 19], [19, 18], [22, 20], [21, 19], [10, 18], [24, 18], [9, 17], [25, 17]]) cv.set(x, y, 'g');
      cv.sprite('tulip', 15, 6, { X: 'R' }); cv.sprite('tulip', 9, 8, { X: 'Y' }); cv.sprite('tulip', 21, 8, { X: 'P' });
      cv.sprite('pot', 11, 23);
      cv.sprite('flower', 6, 26); cv.sprite('flower', 27, 26);
      return cv.c;
    },
  },
  {
    key: 'owl', name: 'Night Owl', sub: 'five moths and two woolly bears', ground: '#34405e', target: 70,
    moths: [5.0, 5.4, 5.8, 6.4, 7.2], bears: [3.4, 4.0],
    chart() {
      const cv = canvas();
      ring(cv, (a, o) => { const t = Math.floor(a * 56); return o ? (t % 2 ? 'P' : 'p') : (t % 7 === 0 ? 'y' : 0); });
      cv.sprite('moon', 24, 5);
      for (const [x, y] of [[7, 8], [12, 4], [19, 6], [29, 14], [5, 16]]) cv.sprite('star', x, y);
      cv.sprite('owl', 13, 9);
      for (let x = 4; x < 32; x++) cv.set(x, 22, 'N');
      for (const [x, y] of [[6, 23], [9, 21], [27, 21], [30, 23], [8, 23], [28, 23]]) cv.set(x, y, 'G');
      cv.ctext('HUSH', 25, 'p');
      return cv.c;
    },
  },
];
