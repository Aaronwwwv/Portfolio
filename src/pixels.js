// The drawings beside the texts, in pixel art: one small grid per page, enlarged by the browser without smoothing.
// Decorative: they show no figure that the text does not give. Each one gathers from a swarm of its own pixels, then
// plays at 30 images a second, only while it is on screen.
const N = 132; // side of the grid
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const ease = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
const span = (t, a, b) => clamp((t - a) / (b - a));
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const noise = (i) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };

/* The grid: packed colours, 0 is empty */
const grid = new Uint32Array(N * N);
const pack = ([r, g, b], a = 255) => ((a << 24) | (b << 16) | (g << 8) | r) >>> 0;
const mix = (p, q, t) => p.map((v, i) => Math.round(v + (q[i] - v) * t));
const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < N && y < N) grid[y * N + x] = c; };
const box = (x, y, w, h, c) => { for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) set(x + i, y + j, c); };
const line = (x0, y0, x1, y1, c, size = 1) => {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i += 1) box(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), size, size, c);
};
const disc = (cx, cy, r, c) => { for (let y = -r; y <= r; y += 1) for (let x = -r; x <= r; x += 1) if (x * x + y * y <= r * r + r * 0.6) set(cx + x, cy + y, c); };
const sprite = (rows, x, y, colours) => rows.forEach((row, j) => [...row].forEach((k, i) => { if (colours[k]) set(x + i, y + j, colours[k]); }));

/* Letters, five pixels high */
const FONT = {
  P: ['###.', '#..#', '###.', '#...', '#...'], A: ['.##.', '#..#', '####', '#..#', '#..#'], R: ['###.', '#..#', '###.', '#.#.', '#..#'], I: ['#', '#', '#', '#', '#'], S: ['.###', '#...', '.##.', '...#', '###.'],
  B: ['###.', '#..#', '###.', '#..#', '###.'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], G: ['.###', '#...', '#.##', '#..#', '.###'], K: ['#..#', '#.#.', '##..', '#.#.', '#..#'], O: ['.##.', '#..#', '#..#', '#..#', '.##.'],
  E: ['####', '#...', '###.', '#...', '####'], U: ['#..#', '#..#', '#..#', '#..#', '.##.'], M: ['#...#', '##.##', '#.#.#', '#...#', '#...#'], ',': ['.', '.', '.', '#', '#'],
  0: ['.##.', '#..#', '#..#', '#..#', '.##.'], 1: ['.#', '##', '.#', '.#', '.#'], 2: ['###.', '...#', '.##.', '#...', '####'], 5: ['####', '#...', '###.', '...#', '###.'], 8: ['.##.', '#..#', '.##.', '#..#', '.##.'], 9: ['.##.', '#..#', '.###', '...#', '.##.'],
};
FONT['É'] = FONT.E;
const width = (word, k) => [...word].reduce((w, l) => w + (FONT[l][0].length + 1) * k, -k);
const write = (word, x, y, c, { k = 1, halo = 0 } = {}) => {
  x = Math.round(x); y = Math.round(y);
  if (halo) box(x - 2, y - 2, width(word, k) + 4, 5 * k + 4, halo);
  for (const letter of word) {
    FONT[letter].forEach((row, j) => [...row].forEach((dot, i) => { if (dot === '#') box(x + i * k, y + j * k, k, k, c); }));
    if (letter === 'É') { box(x + 2 * k, y - 2 * k, k, k, c); }
    x += (FONT[letter][0].length + 1) * k;
  }
};

/* Colours of the theme, as a few flat tones */
let C;
const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
const read = (style, name) => { probe.clearRect(0, 0, 1, 1); probe.fillStyle = style.getPropertyValue(name).trim(); probe.fillRect(0, 0, 1, 1); return [...probe.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
const colours = (canvas) => {
  const style = getComputedStyle(canvas);
  const [ink, fill, paper, sea] = ['--ink', '--fill', '--paper', '--sea'].map((name) => read(style, name));
  const dark = document.documentElement.dataset.theme !== 'blanc';
  const deep = [6, 8, 12];
  C = {
    ink: pack(ink), paper: pack(paper), night: pack(deep), white: pack([250, 248, 242]), grey: pack([170, 174, 184]),
    gold: pack(dark ? fill : [201, 142, 40]), light: pack(mix(fill, [255, 255, 255], 0.55)), low: pack(mix(fill, dark ? deep : [90, 56, 0], 0.45)), faint: pack(mix(paper, ink, 0.2)), soft: pack(mix(paper, ink, 0.45)),
    land: [0.62, 0.36, 0.12, 0].map((t) => pack(mix(fill, [40, 24, 10], t))).concat(pack(mix(fill, [255, 255, 255], 0.45))),
    sea: [0.72, 0.45, 0.2, 0].map((t) => pack(mix(sea, dark ? deep : [70, 100, 150], t))).concat(pack(mix(sea, [255, 255, 255], 0.22))),
    air: pack(mix(sea, [255, 255, 255], 0.35)),
  };
};

/* ---------- Kasetsart: a globe, and a plane between Paris and Bangkok ---------- */
// The plane is a shape rather than a stamp, so that it stays sharp whatever its heading: nose, swept wings, tail
const hull = (x, y) => { const a = Math.abs(x); return (a <= (y < -7 ? 1.7 * Math.sqrt(Math.max(0, (y + 11) / 4)) : y > 6 ? 1.2 : 1.7) && y > -11 && y < 10) || (a < 11.5 && y > -3.2 + a * 0.62 && y < 2 + a * 0.36) || (a < 5 && y > 6 + a * 0.6 && y < 9 + a * 0.35); };
const vector = (lat, lon) => { const a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180; return [Math.cos(a) * Math.sin(o), Math.sin(a), Math.cos(a) * Math.cos(o)]; };
const PARIS = vector(48.86, 2.35), BANGKOK = vector(13.75, 100.5);
const ARC = Math.acos(PARIS[0] * BANGKOK[0] + PARIS[1] * BANGKOK[1] + PARIS[2] * BANGKOK[2]);
const along = (u) => { const a = Math.sin((1 - u) * ARC) / Math.sin(ARC), b = Math.sin(u * ARC) / Math.sin(ARC); return PARIS.map((v, i) => v * a + BANGKOK[i] * b); };
const R = 56, MID = N / 2;
function globe(LAND) {
  const cells = [];
  for (let y = -R; y <= R; y += 1) for (let x = -R; x <= R; x += 1) {
    const d = (x * x + y * y) / ((R + 0.4) ** 2);
    if (d <= 1) { const nx = x / (R + 0.4), ny = -y / (R + 0.4), nz = Math.sqrt(1 - d); cells.push([x + MID, y + MID, nx, ny, nz, (nx * -0.5 + ny * 0.55 + nz * 0.67) * 4.3 + BAYER[(y & 3) * 4 + (x & 3)] * 0.9 - 0.2]); }
  }
  return (t) => {
    const u = t % 17;
    const back = u > 8.5;
    const go = back ? 1 - ease(span(u, 9.5, 16)) : ease(span(u, 1, 7.5));
    const lon = ((36 + go * 32) * Math.PI) / 180, lat = (24 * Math.PI) / 180; // the camera follows, both cities stay in view
    const cl = Math.cos(lat), sl = Math.sin(lat), co = Math.cos(lon), so = Math.sin(lon);
    const see = ([x, y, z]) => { const a = x * co - z * so, b = x * so + z * co; return [a, y * cl - b * sl, y * sl + b * cl]; };
    const put = (p, h = 1) => { const [x, y, z] = see(p); return [MID + x * R * h, MID - y * R * h, z]; };
    for (let i = 0; i < 46; i += 1) if (Math.sin(t * (0.6 + noise(i + 90)) + i) > -0.5) set(noise(i) * N, noise(i + 40) * N, i % 5 ? C.faint : C.soft);
    for (let a = 0; a < TAU; a += 0.008) set(MID + Math.cos(a) * (R + 1), MID + Math.sin(a) * (R + 1), C.air);
    for (const [px, py, nx, ny, nz, light] of cells) {
      const y = ny * cl + nz * sl, b = nz * cl - ny * sl, x = nx * co + b * so, z = b * co - nx * so;
      const row = clamp(Math.floor(90 - (Math.asin(clamp(y, -1, 1)) * 180) / Math.PI), 0, 179), column = (Math.floor((Math.atan2(x, z) * 180) / Math.PI + 180) + 360) % 360;
      const at = row * 360 + column, land = (LAND[at >> 3] >> (at & 7)) & 1;
      grid[py * N + px] = (land ? C.land : C.sea)[clamp(Math.floor(light), 0, 4)];
    }
    // the route on the ground, lit behind the plane
    const RISE = 0.2, height = (v) => 1 + RISE * Math.sin(Math.PI * v);
    for (let i = 0; i <= 46; i += 1) { const v = i / 46, done = back ? v >= go : v <= go, [x, y] = put(along(v), height(v)); if (done) box(Math.round(x), Math.round(y), 2, 2, C.white); else if (i % 2) set(x, y, C.white); }
    [[PARIS, 'PARIS', -10, -11, u < 1.4 || u > 15.6], [BANGKOK, 'BANGKOK', -22, 8, u > 7 && u < 10]].forEach(([city, name, dx, dy, here]) => {
      const [x, y] = put(city).map(Math.round);
      if (here) { const r = 3 + ((t * 9) % 8); for (let a = 0; a < TAU; a += 0.12) set(x + Math.cos(a) * r, y + Math.sin(a) * r, C.white); }
      disc(x, y, 3, C.night); disc(x, y, 2, C.white);
      write(name, x + dx - (name === 'PARIS' ? 12 : 0), y + dy, C.white, { halo: C.night });
    });
    // the plane, turned towards where it goes
    const [x, y] = put(along(go), height(go)), [ax, ay] = put(along(clamp(go - 0.02)), height(clamp(go - 0.02))), [bx, by] = put(along(clamp(go + 0.02)), height(clamp(go + 0.02)));
    const turn = Math.round((Math.atan2(by - ay, bx - ax) + Math.PI / 2 + (back ? Math.PI : 0)) / (TAU / 32)) * (TAU / 32), c = Math.cos(turn), s = Math.sin(turn);
    const [gx, gy] = put(along(go), 1.0);
    for (let j = -2; j <= 2; j += 1) for (let i = -4; i <= 4; i += 1) if ((i + j) & 1 && (height(go) > 1.03)) set(gx + i, gy + j, C.night);
    const big = 0.72 + 0.4 * Math.sin(Math.PI * go), at = (i, j) => hull((i * c + j * s) / big, (-i * s + j * c) / big);
    for (let j = -15; j <= 15; j += 1) for (let i = -15; i <= 15; i += 1) {
      const inside = at(i, j);
      if (inside || at(i + 1, j) || at(i - 1, j) || at(i, j + 1) || at(i, j - 1)) set(Math.round(x) + i, Math.round(y) + j, !inside ? C.night : Math.abs((i * c + j * s) / big) > 1.9 && (-i * s + j * c) / big > 0.4 + Math.abs((i * c + j * s) / big) * 0.42 ? C.grey : C.white);
    }
  };
}

/* ---------- RUGTRAAK: a price that climbs, breaks and falls through its stop ---------- */
const PRICES = [34, 38, 36, 43, 49, 46, 55, 63, 60, 71, 80, 76, 88, 84, 66, 70, 48, 30, 34, 20, 13, 15, 9];
function rugtraak(t) {
  const u = t % 9, shown = Math.min(PRICES.length - 1, u * 3.6), floor = 116, y = (v) => floor - v, stop = 58;
  for (let i = 0; i < 5; i += 1) for (let x = 6; x < 126; x += 4) set(x, 20 + i * 24, C.faint);
  let fired = false;
  for (let i = 1; i <= Math.ceil(shown) && i < PRICES.length; i += 1) {
    const from = PRICES[i - 1], part = clamp(shown - i + 1), to = from + (PRICES[i] - from) * part, up = to >= from, x = 8 + (i - 1) * 5.2;
    const top = Math.round(y(Math.max(from, to))), h = Math.max(1, Math.round(Math.abs(to - from)));
    const c = up ? C.gold : C.ink;
    box(Math.round(x) + 1, top - 3, 1, h + 6, c); box(Math.round(x), top, 4, h, c); if (h > 3) box(Math.round(x), top, 1, h, up ? C.light : C.soft);
    if (i > 13 && to < stop) fired = true;
  }
  const blink = fired && u < 8.4 && Math.floor(t * 5) % 2;
  for (let x = 4; x < 128; x += fired ? 1 : 5) box(x, y(stop), fired ? 1 : 3, fired ? 2 : 1, blink ? C.light : C.gold);
  if (fired) { const r = Math.round(Math.min(1, (u - 4.5) * 2) * 9); sprite(['.....##.....', '....####....', '....#oo#....', '...##oo##...', '...##oo##...', '..###oo###..', '..########..', '.####oo####.', '.####oo####.', '############'], 100, 34 - r + 9, { '#': blink ? C.light : C.gold, o: C.night }); }
}

/* ---------- Cointegration: two series that wander together, and the gap between them ---------- */
function cointegration(t) {
  const common = (x) => 14 * Math.sin(x * 0.045) + 9 * Math.sin(x * 0.11 + 1) + 4 * Math.sin(x * 0.29), gap = (x) => 9 * Math.sin(x * 0.083 + 2) + 5 * Math.sin(x * 0.21);
  const s = Math.floor(t * 14);
  for (let x = 4; x < 128; x += 1) {
    const w = x + s, a = 40 + common(w) - gap(w) / 2, b = 40 + common(w) + gap(w) / 2;
    if (w % 3 === 0) for (let y = Math.round(Math.min(a, b)) + 2; y < Math.max(a, b); y += 2) set(x, y, C.faint);
    box(x, Math.round(a), 1, 3, C.gold); box(x, Math.round(b), 1, 3, C.ink);
    if (w % 4 !== 3) { const g = Math.round(gap(w) * 1.5), wide = Math.abs(gap(w)) > 9; box(x, g < 0 ? 104 + g : 104, 1, Math.abs(g) || 1, wide ? C.gold : C.low); }
  }
  for (let x = 4; x < 128; x += 4) { set(x, 90, C.soft); set(x, 118, C.soft); }
}

/* ---------- SQKeys: three keys, two of them open the lock ---------- */
const KEY = ['..#####......................', '.##LLL##.....................', '##L...###....................', '#L.....######################', '#L.....######################', '##.....###LLLLLL###LL###LLL##', '.##...##........###..###..##.', '..#####.........###..###.....'];
function sqkeys(t) {
  const u = t % 12, turn = Math.floor(t / 12) % 3, used = [0, 1, 2].filter((k) => k !== turn);
  const open = ease(span(u, 5.6, 6.3)) * (1 - ease(span(u, 10.4, 11.1)));
  const lift = Math.round(open * 12), X = 84;
  for (let a = 0; a <= 1; a += 0.01) { const o = Math.PI * (1 + a); box(Math.round(X + 14 + Math.cos(o) * 12), Math.round(50 - lift + Math.sin(o) * 14), 4, 4, C.soft); }
  box(X + 2, 50 - lift, 4, 12, C.soft); box(X + 26, 50 - lift, 4, 12 - lift, C.soft);
  box(X - 4, 60, 40, 34, C.gold); box(X - 4, 60, 40, 2, C.light); box(X - 4, 60, 2, 34, C.light); box(X - 4, 92, 40, 2, C.low); box(X + 34, 60, 2, 34, C.low);
  [0, 1].forEach((i) => { const lit = u > 2.2 + i * 2.2 && u < 10.6; box(X + 5 + i * 14, 70, 8, 8, C.night); if (lit) { box(X + 6 + i * 14, 71, 6, 6, C.white); } });
  box(X + 4, 84, 24, 2, C.low);
  [0, 1, 2].forEach((k) => {
    const order = used.indexOf(k), y = 24 + k * 36;
    const go = order < 0 ? 0 : ease(span(u, 0.8 + order * 2.2, 2.2 + order * 2.2)) * (1 - ease(span(u, 10.6, 11.8)));
    const colour = order < 0 ? { '#': C.faint, L: C.faint } : { '#': C.gold, L: C.light };
    sprite(KEY, Math.round(8 + go * 42), Math.round(y + (70 - y) * go + (go > 0.9 ? order * 9 - 4 : 0) + (order < 0 ? 0 : Math.sin(t * 2 + k) * 1.4 * (1 - go))), colour);
  });
  if (open > 0.4) for (let i = 0; i < 14; i += 1) { const a = (i / 14) * TAU, r = 24 + ((t * 16 + i * 5) % 14); set(X + 16 + Math.cos(a) * r * 1.1, 76 + Math.sin(a) * r, i % 2 ? C.light : C.gold); }
}

/* ---------- ADMP: shares of a portfolio, moved block by block ---------- */
const WEIGHTS = [[3, 6, 5, 8, 4], [6, 4, 7, 3, 6], [5, 8, 3, 5, 5], [8, 3, 6, 6, 3]]; // same total every time
function admp(t) {
  const u = (t / 3.4) % WEIGHTS.length, i = Math.floor(u), k = ease(span(u - i, 0.35, 0.95)), a = WEIGHTS[i], b = WEIGHTS[(i + 1) % WEIGHTS.length];
  box(6, 112, 120, 2, C.soft);
  for (let c = 0; c < 5; c += 1) {
    const x = 9 + c * 24, h = a[c] + (b[c] - a[c]) * k, full = Math.floor(h + 0.001), rest = h - full;
    for (let j = 0; j < 9; j += 1) for (let d = 0; d < 18; d += 3) set(x + d, 111 - j * 11, C.faint);
    for (let j = 0; j <= full && j < 9; j += 1) {
      const falling = j === full; if (falling && rest < 0.02) break;
      const y = 102 - j * 11 - (falling ? Math.round((1 - rest) * 26) : 0);
      box(x, y, 18, 9, c % 2 ? C.ink : C.gold); box(x, y, 18, 2, c % 2 ? C.white : C.light); box(x, y + 7, 18, 2, c % 2 ? C.soft : C.low); box(x + 7, y + 4, 4, 1, c % 2 ? C.soft : C.low);
    }
  }
}

/* ---------- Mercor: answers read line by line, then judged ---------- */
const VERDICT = [1, 0, 1, 1, 0];
function mercor(t) {
  const u = t % 11;
  box(12, 10, 108, 112, C.faint); box(14, 12, 104, 108, C.paper);
  VERDICT.forEach((good, i) => {
    const y = 22 + i * 20, p = span(u, 0.4 + i * 1.7, 1.7 + i * 1.7);
    [0, 1].forEach((row) => { const w = [60, 44, 54, 38, 58, 50, 62, 30, 48, 56][i * 2 + row]; for (let x = 0; x < w; x += 1) if ((x * 7 + i * 3 + row) % 11 > 1) { const seen = x < p * 2 * w - row * w; box(22 + x, y + row * 6, 1, 3, seen ? C.ink : C.faint); } });
    if (p > 0 && p < 1) { const row = p < 0.5 ? 0 : 1, x = 22 + ((p * 2) % 1) * 56; box(Math.round(x), y + row * 6 - 1, 2, 5, C.gold); }
    if (p >= 1) { const pop = u - 1.7 - i * 1.7 < 0.14 ? 1 : 0; box(94 - pop, y - 2 - pop, 13 + pop * 2, 13 + pop * 2, good ? C.gold : C.faint); sprite(good ? ['........#', '.......##', '#.....##.', '##...##..', '.##.##...', '..###....', '...#.....'] : ['##...##', '.##.##.', '..###..', '..###..', '.##.##.', '##...##'], good ? 96 : 97, y + 1 + (good ? 0 : 0), { '#': good ? C.night : C.ink }); }
  });
}

/* ---------- Auxiga: thirty minutes on a clock, then a button does it ---------- */
function auxiga(t) {
  const u = t % 9, m = u < 5 ? ease(span(u, 0.4, 4.6)) * 0.5 : 0.5 * (1 - ease(span(u, 6.1, 6.6))), cx = 66, cy = 50, press = u > 5.5 && u < 6.1;
  for (let y = -44; y <= 44; y += 1) for (let x = -44; x <= 44; x += 1) {
    const d = Math.hypot(x, y); if (d > 44) continue;
    const a = ((Math.atan2(x, -y) / TAU) + 1) % 1;
    set(cx + x, cy + y, d > 41 ? C.gold : d > 39 ? C.low : a < m && d < 33 ? ((x + y) & 1 ? C.gold : C.low) : C.paper);
  }
  for (let i = 0; i < 12; i += 1) { const a = (i / 12) * TAU, big = i % 3 === 0; box(Math.round(cx + Math.sin(a) * 36 - (big ? 1 : 0)), Math.round(cy - Math.cos(a) * 36 - (big ? 1 : 0)), big ? 3 : 1, big ? 3 : 1, C.ink); }
  const a = m * TAU; line(cx, cy, cx + Math.sin(a) * 30, cy - Math.cos(a) * 30, C.ink, 2); disc(cx, cy, 3, C.light);
  const d = press ? 3 : 0;
  box(42, 106 + 4, 48, 14, C.low); box(42, 104 + d, 48, 14, C.gold); box(42, 104 + d, 48, 2, C.light);
  sprite(['#...', '##..', '###.', '####', '###.', '##..', '#...'], 54, 107 + d, { '#': C.night });
  const hy = press ? 0 : Math.round(6 * (1 - span(u, 4.8, 5.5)) + 6 * span(u, 6.2, 7));
  sprite(['#.......', '##......', '#o#.....', '#oo#....', '#ooo#...', '#oooo#..', '#ooooo#.', '#oooooo#', '#oooo###', '#oo#oo#.', '#o#.#oo#', '##...##.'], 72, 112 + hy, { '#': C.night, o: C.white });
}

/* ---------- Tutoring: a curve on a blackboard and its tangent ---------- */
function tutorat(t) {
  const f = (x) => 30 + ((x - 66) ** 2) / 32, u = 0.5 - 0.5 * Math.cos((t / 11) * TAU), x = 28 + u * 76, slope = (x - 66) / 16;
  box(4, 10, 124, 106, C.low); box(7, 13, 118, 100, pack([18, 44, 38])); box(4, 116, 124, 3, C.gold); box(20, 114, 10, 2, C.white); box(34, 114, 6, 2, C.light);
  const chalk = pack([214, 226, 218]), dim = pack([70, 104, 94]);
  for (let i = 1; i < 11; i += 1) for (let j = 1; j < 10; j += 1) set(7 + i * 11, 13 + j * 10, dim);
  line(12, 100, 120, 100, chalk); line(18, 18, 18, 107, chalk); sprite(['#..', '##.', '###', '##.', '#..'], 119, 98, { '#': chalk }); sprite(['..#..', '.###.', '#####'], 16, 16, { '#': chalk });
  for (let i = 23; i < 109; i += 0.5) if (f(i) < 97) box(Math.round(i), Math.round(f(i)), 2, 2, chalk);
  const k = 26 / Math.hypot(1, slope), gold = pack([244, 200, 110]);
  line(x - k, f(x) - slope * k, x + k, f(x) + slope * k, gold, 2);
  for (let y = f(x) + 4; y < 100; y += 3) set(x, y, gold);
  disc(Math.round(x), Math.round(f(x)), 3, C.white);
}

/* ---------- ESILV and EMLV: two streams of pixels that become one ---------- */
function esilv(t) {
  for (let i = 0; i < 260; i += 1) {
    const top = i % 2, u = (noise(i) + t * (0.07 + noise(i + 500) * 0.035)) % 1, x = u * 136 - 2, join = ease(span(x, 26, 84));
    const lane = (noise(i + 900) - 0.5) * (20 - join * 6), y = 68 + (top ? -36 : 36) * (1 - join) + lane + Math.sin(t * 1.4 + i) * 1.2, size = noise(i + 77) > 0.6 ? 3 : 2;
    box(Math.round(x), Math.round(y), size, size, top ? (i % 3 ? C.gold : C.light) : (i % 3 ? C.ink : C.soft));
  }
  write('INGÉNIEUR', 4, 8, C.gold, { k: 1 }); write('MANAGER', 4, 122, C.ink, { k: 1 });
}

/* ---------- Baccalauréat: the three marks, out of twenty ---------- */
function bac(t) {
  const u = Math.min(t, 60);
  [['20', 20], ['19', 19], ['18,5', 18.5]].forEach(([label, mark], row) => {
    const y = 14 + row * 40, p = ease(span(u, 0.5 + row * 0.5, 2 + row * 0.5)) * mark, shine = Math.floor((t * 9) % 60) - row * 3;
    write(label, 6, y, C.ink, { k: 2 });
    for (let i = 0; i < 20; i += 1) {
      const x = 6 + i * 6, part = clamp(p - i), lit = i === shine;
      box(x, y + 15, 5, 11, C.faint);
      if (part > 0) { const w = Math.round(part * 5); box(x, y + 15, w, 11, lit ? C.white : C.gold); box(x, y + 15, w, 2, C.light); box(x, y + 24, w, 2, C.low); }
    }
  });
}

const SCENES = { rugtraak, cointegration, sqkeys, admp, mercor, auxiga, tutorat, esilv, bac };
const STILL = { kasetsart: 4.6, rugtraak: 7, cointegration: 3, sqkeys: 7, admp: 0, mercor: 10, auxiga: 4.8, tutorat: 3, esilv: 4, bac: 20 };

export async function play(canvas, calm) {
  const name = canvas.dataset.draw;
  const scene = name === 'kasetsart' ? globe((await import('./land.js')).LAND) : SCENES[name];
  const g = canvas.getContext('2d'), image = g.createImageData(N, N), out = new Uint32Array(image.data.buffer);
  const fit = () => { const d = devicePixelRatio || 1, room = Math.min(canvas.parentElement.clientWidth, innerHeight * 0.7); canvas.style.width = `${Math.max(1, Math.floor((room * d) / N)) * N / d}px`; }; // whole pixels only
  const swarm = Array.from({ length: N * N }, (_, i) => { const a = noise(i) * TAU, r = 30 + noise(i + 7) * 90; return [Math.cos(a) * r, Math.sin(a) * r, noise(i + 3) * 0.45]; });
  const render = (t) => {
    grid.fill(0); scene(t);
    if (t < 1.5 && !calm) {
      out.fill(0);
      for (let i = 0; i < grid.length; i += 1) if (grid[i]) {
        const [dx, dy, late] = swarm[i], k = (1 - clamp((t / 1.5 - late) / 0.55)) ** 3, x = Math.round((i % N) + dx * k), y = Math.round(Math.floor(i / N) + dy * k);
        if (x >= 0 && y >= 0 && x < N && y < N && (k < 0.02 || Math.hypot(x - MID, y - MID) < MID - noise(i + 21) * 14)) out[y * N + x] = grid[i];
      }
    } else out.set(grid);
    g.putImageData(image, 0, 0);
  };
  let time = calm ? STILL[name] : 0, last = 0, frame = 0;
  const tick = (now) => {
    frame = requestAnimationFrame(tick);
    const gap = now - last; if (gap < 30) return;
    time += Math.min(gap, 100) / 1000; last = now; render(time);
  };
  const paint = () => { colours(canvas); render(time); };
  fit(); paint();
  addEventListener('resize', fit); document.addEventListener('themechange', paint);
  if (!calm) new IntersectionObserver(([entry]) => { cancelAnimationFrame(frame); if (entry.isIntersecting) { last = performance.now(); frame = requestAnimationFrame(tick); } }, { threshold: 0.15 }).observe(canvas);
}
