import gsap from 'gsap';
import { lenis } from './scroll.js';
import { touch } from './device.js';

// Bottom pill menu in liquid glass, ported from the ML dashboard. The pill is transparent and only bends what passes behind
// it (Chromium: an edge-refraction map used as backdrop-filter; other browsers keep the transparent pill with its rim).
// A liquid stadium in the page's accent travels to the active item, drawn as blurred blobs thresholded on a canvas at
// device resolution. The liquid is redrawn only while it moves, from the shared gsap.ticker; nothing runs at rest.
const NB = 5; // blobs of the liquid, each a little smaller and later than the one before
const LAG = 0.07; // share of the move a blob waits per index
const MOVE_S = 0.9; // s, one move of the liquid
const SMOOTH_LO = 92; // alpha band the blurred blobs are thresholded over
const SMOOTH_HI = 140;
const MAX_DPR = 2;

const root = document.documentElement;
const menu = document.getElementById('gmenu');
const links = [...menu.querySelectorAll('a')];
const canvas = document.getElementById('liquid');
const context = canvas.getContext('2d', { willReadFrequently: true });
const blurCanvas = document.createElement('canvas');
const blurContext = blurCanvas.getContext('2d', { willReadFrequently: true });
const defs = document.getElementById('lenses');
const colourProbe = document.createElement('canvas');
colourProbe.width = 1;
colourProbe.height = 1;
const probe = colourProbe.getContext('2d', { willReadFrequently: true });
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const chromium = !!navigator.userAgentData?.brands?.some((brand) => /Chromium/.test(brand.brand));

// Page ids set by sections.js on <html data-page>, mapped to the item they belong to.
const itemOf = (page) => (page.startsWith('projet-') ? 'projets' : page.startsWith('exp-') ? 'parcours' : page);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const smooth = (a) => (a <= SMOOTH_LO ? 0 : a >= SMOOTH_HI ? 1 : ((a - SMOOTH_LO) / (SMOOTH_HI - SMOOTH_LO)) ** 2 * (3 - (2 * (a - SMOOTH_LO)) / (SMOOTH_HI - SMOOTH_LO)));

/* 1. Lens: the displacement map of the pill, one SVG filter */
let lensCount = 0;
// Every glass pill of the site (menu, back and contact buttons) gets the same lens. The filter sits on a layer that is
// MARGIN px larger than the pill on every side and clipped back to the pill: a filter only sees what is behind its own
// box, so without that margin the rims would read past it and tear into hard dark or rainbow bands. With it, the rim
// shows what lies just outside the pill, bent and squeezed, red and blue slightly apart, like polished glass.
const MARGIN = 34; // px, more than the largest shift
const BEND = 40; // px, full scale of the displacement (half of it is the largest shift)
const SPLIT = 0.13; // how far red and blue stray from green
function lensPill(element) {
  if (!chromium) return;
  let layer = element.querySelector(':scope > .bend');
  if (!layer) {
    layer = document.createElement('i'); // not a span: the labels are spans, styled and moved as such
    layer.className = 'bend';
    layer.setAttribute('aria-hidden', 'true');
    element.prepend(layer);
  }
  const w = element.offsetWidth;
  const h = element.offsetHeight;
  const W = w + 2 * MARGIN;
  const H = h + 2 * MARGIN;
  const map = document.createElement('canvas');
  map.width = W;
  map.height = H;
  const g = map.getContext('2d');
  const image = g.createImageData(W, H);
  const r = h / 2;
  const bevel = h * 0.44;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const px = x + 0.5 - MARGIN;
      const py = y + 0.5 - MARGIN;
      const vx = px - Math.min(Math.max(px, r), w - r);
      const vy = py - r;
      const l = Math.hypot(vx, vy) || 1;
      const t = Math.min(1, Math.max(0, 1 - (r - l) / bevel));
      const bend = t * t * (0.55 + 0.45 * t); // starts gently inside, steepest at the rim
      const i = (y * W + x) * 4;
      image.data[i] = 127.5 + (vx / l) * bend * 127.5;
      image.data[i + 1] = 127.5 + (vy / l) * bend * 127.5;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  lensCount += 1;
  const id = `lens${lensCount}`;
  const only = (n) => [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((column) => (row === n && column === n ? 1 : 0)).join(' ')).join(' ') + ' 0 0 0 1 0';
  const channel = (n, scale) => `<feDisplacementMap in="SourceGraphic" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" values="${only(n)}" result="c${n}"/>`;
  defs.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${map.toDataURL()}" x="0" y="0" width="${W}" height="${H}" result="m" preserveAspectRatio="none"/>${channel(0, BEND * (1 - SPLIT))}${channel(1, BEND)}${channel(2, BEND * (1 + SPLIT))}<feComposite in="c0" in2="c1" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="c2" operator="arithmetic" k2="1" k3="1"/></filter>`);
  layer.style.inset = `${-MARGIN}px`;
  layer.style.clipPath = `inset(${MARGIN}px round ${r}px)`;
  layer.style.backdropFilter = `url(#${id})`;
}

function lens(element, cornerRadius, edgeWidth = 22, strength = 1, falloff = 2.2, spread = 1) {
  if (!chromium) return;
  // Layout size, not the bounding box: a card is rotated and the map must stay in its own frame
  const w = element.offsetWidth;
  const h = element.offsetHeight;
  if (w < 8 || h < 8) return;
  const map = document.createElement('canvas');
  map.width = w;
  map.height = h;
  const g = map.getContext('2d');
  const image = g.createImageData(w, h);
  const radius = cornerRadius ?? h / 2;
  const edge = Math.min(edgeWidth, h * 0.42);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const cx = Math.min(Math.max(x, radius), w - radius);
      const cy = Math.min(Math.max(y, radius), h - radius);
      let dx;
      let dy;
      let d;
      if (cx !== x && cy !== y) {
        const vx = x - cx;
        const vy = y - cy;
        const l = Math.hypot(vx, vy) || 1;
        d = radius - l;
        dx = -vx / l;
        dy = -vy / l;
      } else {
        const m = [x, w - 1 - x, y, h - 1 - y];
        const k = m.indexOf(Math.min(...m));
        d = m[k];
        dx = [1, -1, 0, 0][k];
        dy = [0, 0, 1, -1][k];
      }
      const s = Math.max(0, 1 - Math.max(0, d) / edge) ** falloff;
      const i = (y * w + x) * 4;
      image.data[i] = 128 + dx * s * 127;
      image.data[i + 1] = 128 + dy * s * 127;
      image.data[i + 2] = 128;
      image.data[i + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  lensCount += 1;
  const id = `lens${lensCount}`;
  const channel = (scale, c, matrix) => `<feDisplacementMap in="SourceGraphic" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${c}"/><feColorMatrix in="d${c}" result="c${c}" values="${matrix}"/>`;
  defs.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${w}" height="${h}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${map.toDataURL()}" x="0" y="0" width="${w}" height="${h}" result="m" preserveAspectRatio="none"/>${channel(-(30 - 4 * spread) * strength, 'r', '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0')}${channel(-30 * strength, 'g', '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0')}${channel(-(30 + 4 * spread) * strength, 'b', '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0')}<feComposite in="cr" in2="cg" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="cb" operator="arithmetic" k2="1" k3="1"/></filter>`);
  element.style.backdropFilter = `url(#${id})`;
  element.style.webkitBackdropFilter = `url(#${id})`;
}
// Relief of a glass pill, the look of the menu as it was drawn on the aurora: a bevel about 20 px wide that darkens a
// little toward the rim, a rim that catches light from the top left and a faint shade on the opposite rim. Painted once
// per size into a canvas inside the pill, so it is the same on every page and theme and costs nothing per frame.
function relief(element) {
  const w = element.offsetWidth;
  const h = element.offsetHeight;
  if (w < 8 || h < 8) return;
  let canvas = element.querySelector(':scope > canvas.relief');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'relief';
    canvas.setAttribute('aria-hidden', 'true');
    element.prepend(canvas);
  }
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(w * dpr);
  const H = Math.round(h * dpr);
  if (canvas.width === W && canvas.height === H) return;
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext('2d');
  const image = context.createImageData(W, H);
  const data = image.data;
  const r = H / 2;
  const bevel = Math.min(20, h * 0.36) * dpr;
  const lx = -0.55;
  const ly = -0.83;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const cx = Math.min(Math.max(px, r), W - r);
      const dx = px - cx;
      const dy = py - r;
      const len = Math.hypot(dx, dy) || 1;
      const dist = len - r;
      if (dist > 0) continue;
      const nx = dx / len;
      const ny = dy / len;
      const edge = 1 - Math.min(1, -dist / bevel);
      const rim = edge * edge * edge;
      const facing = nx * lx + ny * ly;
      // Polished, not frosted: no darkening inside, a soft sheen on the lit rim that fades over the whole bevel (no
      // drawn outline), and a faint gloss across the top of the pill
      const lit = Math.max(facing, 0) ** 1.4 * edge * edge * 0.28;
      const gloss = py < H * 0.42 ? 0.09 * (1 - py / (H * 0.42)) ** 2 * Math.min(1, -dist / (6 * dpr)) : 0;
      const shade = 0;
      const shine = Math.min(1, lit + gloss);
      const alpha = shine + shade * (1 - shine);
      const cover = Math.min(1, -dist / dpr); // antialiased outline
      const i = (y * W + x) * 4;
      const white = alpha > 0 ? shine / alpha : 0;
      data[i] = data[i + 1] = data[i + 2] = Math.round(255 * white);
      data[i + 3] = Math.round(255 * alpha * cover);
    }
  }
  context.putImageData(image, 0, 0);
}

function reliefAll() {
  document.querySelectorAll('.gmenu, button.back, .pill').forEach((element) => { if (element.offsetWidth) relief(element); });
}

// The menu's lens is redrawn by the browser for every image of a scroll. A phone that cannot follow loses it for good:
// the pill keeps its relief on a dark tint. Judged on the images of the first scrolls.
let heavy = false;
if (touch && chromium) {
  let last = 0;
  let mean = 12;
  let count = 0;
  const judge = (time) => {
    const gap = (time - last) * 1000;
    last = time;
    if (!lenis.isScrolling || gap > 200) return;
    mean += (gap - mean) * 0.08;
    count += 1;
    if (mean > 21 && count > 30) {
      heavy = true;
      menu.querySelector(':scope > .bend')?.remove();
      root.classList.add('no-lens');
      gsap.ticker.remove(judge);
    }
  };
  gsap.ticker.add(judge);
}

function buildLens() {
  reliefAll();
  defs.innerHTML = '';
  lensCount = 0;
  // The pill bends across its whole height, like a glass rod: what passes under it is pulled toward the rims
  if (!heavy) lensPill(menu);
  if (touch) return; // one lens at most on a phone, the menu's
  document.querySelectorAll('.pill, .detail-page .back').forEach((pill) => { if (pill.offsetWidth) lensPill(pill); });
  if (!document.documentElement.classList.contains('gl-on')) document.querySelectorAll('.fan-card').forEach((card) => lens(card, 26, 58, -2.4, 1.35));
}

/* 2. Liquid */
let width = 0;
let height = 0;
let ratio = 1;
let fill = [201, 169, 106];
let output = null;
const blobs = Array.from({ length: NB }, () => ({ x: 0, y: 0, w: 0, h: 0 }));
const origin = Array.from({ length: NB }, () => ({ x: 0, y: 0, w: 0, h: 0 }));
const target = { x: 0, y: 0, w: 0, h: 0 };
let moveStart = 0;
let moving = false;
let active = -1;

// The accent as the liquid's fill, read through a canvas so any CSS colour syntax gives exact RGB
function readFill() {
  const value = getComputedStyle(root).getPropertyValue('--glass-fill').trim();
  if (!value) return;
  probe.clearRect(0, 0, 1, 1);
  probe.fillStyle = '#000';
  probe.fillStyle = value;
  probe.fillRect(0, 0, 1, 1);
  const d = probe.getImageData(0, 0, 1, 1).data;
  fill = [d[0], d[1], d[2]];
}

function sizeLiquid() {
  const box = menu.getBoundingClientRect();
  ratio = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  width = Math.round(box.width * ratio);
  height = Math.round(box.height * ratio);
  canvas.width = width;
  canvas.height = height;
  blurCanvas.width = width;
  blurCanvas.height = height;
  output = context.createImageData(width, height);
}

function rectOf(index) {
  const m = menu.getBoundingClientRect();
  const r = links[index].getBoundingClientRect();
  return { x: r.left - m.left + r.width / 2, y: r.top - m.top + r.height / 2, w: r.width + 4, h: r.height - 6 };
}

function draw() {
  if (!width || !output) return;
  const D = ratio;
  const blur = 5 * D;
  // Only the strip the blobs cover (and the blur around it) is blurred, read and thresholded
  let minX = width;
  let maxX = 0;
  for (let k = 0; k < NB; k += 1) {
    const s = blobs[k];
    if (s.w <= 0) continue;
    minX = Math.min(minX, (s.x - s.w / 2) * D);
    maxX = Math.max(maxX, (s.x + s.w / 2) * D);
  }
  const margin = Math.ceil(blur * 3);
  const x0 = Math.max(0, Math.floor(minX) - margin);
  const x1 = Math.min(width, Math.ceil(maxX) + margin);
  const bw = x1 - x0;
  if (bw <= 0) return;
  blurContext.setTransform(1, 0, 0, 1, 0, 0);
  blurContext.clearRect(0, 0, width, height);
  blurContext.filter = `blur(${blur}px)`;
  blurContext.fillStyle = '#fff';
  for (let k = 0; k < NB; k += 1) {
    const s = blobs[k];
    const w = s.w * (k ? 1 - k * 0.16 : 1) * D;
    const h = s.h * (k ? 1 - k * 0.1 : 1) * D;
    if (w <= 0 || h <= 0) continue;
    blurContext.beginPath();
    blurContext.roundRect(s.x * D - w / 2, s.y * D - h / 2, w, h, h / 2);
    blurContext.fill();
  }
  blurContext.filter = 'none';
  const src = blurContext.getImageData(x0, 0, bw, height).data;
  const o = output.data;
  const stride = bw * 4;
  const offset = Math.round(2 * D) * stride;
  const R = fill[0];
  const G = fill[1];
  const B = fill[2];
  for (let i = 3; i < src.length; i += 4) {
    const a = src[i];
    // Row and column of this pixel in the full-width output
    const at = i - 3;
    const row = (at / stride) | 0;
    const j = (row * width + x0 + ((at - row * stride) >> 2)) * 4;
    if (a <= SMOOTH_LO) { o[j + 3] = 0; continue; }
    const m = smooth(a);
    const up = i - offset >= 0 ? smooth(src[i - offset]) : 0;
    const down = i + offset < src.length ? smooth(src[i + offset]) : 0;
    const hi = Math.max(0, m - up) * 0.55;
    const lo = Math.max(0, m - down) * 0.32;
    o[j] = R + (255 - R) * hi - R * lo;
    o[j + 1] = G + (255 - G) * hi - G * lo;
    o[j + 2] = B + (255 - B) * hi - B * lo;
    o[j + 3] = 255 * m;
  }
  context.clearRect(0, 0, width, height);
  context.putImageData(output, 0, 0, x0, 0, bw, height);
}

function tick(time) {
  const raw = (time - moveStart) / MOVE_S;
  const u = Math.min(1, raw);
  for (let k = 0; k < NB; k += 1) {
    const lag = Math.max(0, Math.min(1, (u - k * LAG) / (1 - k * LAG)));
    const e = easeInOut(lag);
    const f = origin[k];
    const s = blobs[k];
    s.x = f.x + (target.x - f.x) * e;
    s.y = f.y + (target.y - f.y) * e;
    s.w = f.w + (target.w - f.w) * e;
    s.h = f.h + (target.h - f.h) * e;
  }
  draw();
  if (raw >= 1) stop(); // every blob has landed at u = 1
}
function stop() {
  moving = false;
  gsap.ticker.remove(tick);
}

// A move starts from the blobs where they are now, so a move cut short by another one flows on
function setActive(index) {
  if (index === active || index < 0) return;
  active = index;
  links.forEach((link, k) => {
    link.classList.toggle('on', k === index);
    if (k === index) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  Object.assign(target, rectOf(index));
  readFill();
  if (reducedMotion.matches || !width) {
    blobs.forEach((s) => Object.assign(s, target));
    draw();
    return;
  }
  for (let k = 0; k < NB; k += 1) Object.assign(origin[k], blobs[k]);
  moveStart = gsap.ticker.time;
  if (!moving) {
    moving = true;
    gsap.ticker.add(tick);
  }
}

function currentIndex() {
  const page = itemOf(root.dataset.page || 'accueil');
  return Math.max(0, links.findIndex((link) => link.dataset.page === page));
}

// Place the liquid under the active item at once (start and resize)
function snap() {
  stop();
  sizeLiquid();
  buildLens();
  readFill();
  const index = Math.max(0, active);
  Object.assign(target, rectOf(index));
  blobs.forEach((s) => Object.assign(s, target));
  draw();
}

window.addEventListener('section:change', () => {
  requestAnimationFrame(reliefAll);
  // Rebuild the lenses for what this page shows: the menu, the home cards, and the back button of a detail page
  if (chromium) requestAnimationFrame(() => {
    buildLens();
  });
  readFill();
  setActive(currentIndex());
  if (!moving) draw(); // a theme change recolours a liquid at rest
});

window.addEventListener('section:enter', () => setActive(currentIndex()));

let resizeTimer = 0;
window.addEventListener('resize', () => {
  window.clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(snap, 200);
});

// Item widths depend on the font, so everything is measured once it has loaded
const start = () => {
  reliefAll();
  active = currentIndex();
  links.forEach((link, k) => link.classList.toggle('on', k === active));
  links[active]?.setAttribute('aria-current', 'page');
  snap();
};
if (document.fonts?.ready) document.fonts.ready.then(() => requestAnimationFrame(start));
else start();
