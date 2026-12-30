// Liquid glass for the two things that never scroll, the menu and the way back. The lens is redrawn by the browser every
// time something passes behind it, so a device that cannot keep up loses it for good. With a mouse the pill is clear, lens or not; on a phone it keeps a tint.
const MARGIN = 34; // px the lens layer reaches past the element: more than the largest shift
const BEND = 40;   // px, full scale of the displacement (half of it is the largest shift)
const SPLIT = 0.13; // how far red and blue stray from green: the chromatic fringe
const chromium = !!navigator.userAgentData?.brands?.some((b) => /Chromium/.test(b.brand));
let light = false;
const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg');
svg.setAttribute('width', 0); svg.setAttribute('height', 0); svg.style.position = 'absolute';
svg.setAttribute('aria-hidden', 'true');
document.body.prepend(svg);
let count = 0;

const radiusOf = (el) => Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, el.offsetWidth / 2, el.offsetHeight / 2);
function layer(el, selector, tag, name) {
  let node = el.querySelector(`:scope > ${selector}`);
  if (!node) { node = document.createElement(tag); node.className = name; node.setAttribute('aria-hidden', 'true'); el.prepend(node); }
  return node;
}

// 1. Lens: bends and slightly splits what lies under and just outside the rim. No blur.
function bend(el, w, h, r) {
  if (!light) return;
  const node = layer(el, '.bend', 'i', 'bend'); // an <i>, so that rules for the label's span never touch it
  const W = w + 2 * MARGIN, H = h + 2 * MARGIN;
  const map = document.createElement('canvas'); map.width = W; map.height = H;
  const g = map.getContext('2d'), image = g.createImageData(W, H), d = image.data;
  const bevel = Math.min(h * 0.44, r); // on a card, r is what sets the width of the bent rim
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const px = x + 0.5 - MARGIN, py = y + 0.5 - MARGIN;
    const vx = px - Math.min(Math.max(px, r), w - r), vy = py - Math.min(Math.max(py, r), h - r);
    const l = Math.hypot(vx, vy) || 1;
    const t = Math.min(1, Math.max(0, 1 - (r - l) / bevel));
    const k = t * t * (0.55 + 0.45 * t); // starts gently inside, steepest at the rim
    const i = (y * W + x) * 4;
    d[i] = 127.5 + (vx / l) * k * 127.5; d[i + 1] = 127.5 + (vy / l) * k * 127.5; d[i + 2] = 128; d[i + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  const only = (n) => [0, 1, 2].map((row) => [0, 1, 2, 3, 4].map((c) => +(row === n && c === n)).join(' ')).join(' ') + ' 0 0 0 1 0';
  const channel = (n, scale) => `<feDisplacementMap in="SourceGraphic" in2="m" scale="${scale}" xChannelSelector="R" yChannelSelector="G" result="d${n}"/><feColorMatrix in="d${n}" values="${only(n)}" result="c${n}"/>`;
  document.getElementById(node.dataset.lens)?.remove();
  const id = node.dataset.lens = `bend${count += 1}`;
  svg.insertAdjacentHTML('beforeend', `<filter id="${id}" x="0" y="0" width="${W}" height="${H}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" color-interpolation-filters="sRGB"><feImage href="${map.toDataURL()}" x="0" y="0" width="${W}" height="${H}" result="m" preserveAspectRatio="none"/>${channel(0, BEND * (1 - SPLIT))}${channel(1, BEND)}${channel(2, BEND * (1 + SPLIT))}<feComposite in="c0" in2="c1" operator="arithmetic" k2="1" k3="1" result="rg"/><feComposite in="rg" in2="c2" operator="arithmetic" k2="1" k3="1"/></filter>`);
  node.style.inset = `${-MARGIN}px`;
  node.style.clipPath = `inset(${MARGIN}px round ${r}px)`;
  node.style.backdropFilter = `url(#${id})`;
}

// 2. Relief: a soft sheen on the rim lit from the top left and a faint gloss at the top. No drawn outline.
function relief(el, w, h, r) {
  const canvas = layer(el, 'canvas.relief', 'canvas', 'relief');
  const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.width = Math.round(w * dpr), H = canvas.height = Math.round(h * dpr);
  const g = canvas.getContext('2d'), image = g.createImageData(W, H), d = image.data;
  const R = Math.max(r * dpr, 1), bevel = Math.max(1, Math.min(20, h * 0.36, r) * dpr), top = Math.min(H * 0.42, 30 * dpr);
  for (let y = 0; y < H; y += 1) for (let x = 0; x < W; x += 1) {
    const px = x + 0.5, py = y + 0.5;
    const dx = px - Math.min(Math.max(px, R), W - R), dy = py - Math.min(Math.max(py, R), H - R);
    const l = Math.hypot(dx, dy) || 1, dist = l - R;
    if (dist > 0) continue;
    const edge = 1 - Math.min(1, -dist / bevel);
    const facing = Math.max(0, (dx / l) * -0.55 + (dy / l) * -0.83);
    const lit = facing ** 1.4 * edge * edge * 0.28;
    const gloss = py < top ? 0.09 * (1 - py / top) ** 2 * Math.min(1, -dist / (6 * dpr)) : 0;
    const i = (y * W + x) * 4;
    d[i] = d[i + 1] = d[i + 2] = 255;
    d[i + 3] = 255 * Math.min(1, lit + gloss) * Math.min(1, -dist / dpr);
  }
  g.putImageData(image, 0, 0);
}

function glass(el) {
  const build = () => { const w = el.offsetWidth, h = el.offsetHeight; if (w < 8 || h < 8) return; const r = radiusOf(el); relief(el, w, h, r); bend(el, w, h, r); };
  let timer = 0;
  build();
  new ResizeObserver(() => { clearTimeout(timer); timer = setTimeout(build, 120); }).observe(el); // also covers late fonts and elements shown later
}

light = chromium && !matchMedia('(pointer: coarse)').matches; // on a phone, the tint alone
const panes = document.querySelectorAll('.glass');
panes.forEach(glass);
panes.forEach((pane) => pane.classList.toggle('clear', !matchMedia('(pointer: coarse)').matches));
if (light) {
  let last = 0; let mean = 16; let slow = 0; let until = 0;
  const judge = (now) => {
    const gap = now - last; last = now;
    if (gap < 200) { mean += (gap - mean) * 0.08; slow = mean > 24 ? slow + 1 : 0; }
    if (slow > 30) {
      light = false;
      panes.forEach((pane) => { pane.querySelector(':scope > .bend')?.remove(); });
      return;
    }
    if (now < until) requestAnimationFrame(judge); else until = 0;
  };
  addEventListener('scroll', () => { const now = performance.now(); if (light && !until) { last = now; requestAnimationFrame(judge); } until = now + 300; }, { passive: true });
}
