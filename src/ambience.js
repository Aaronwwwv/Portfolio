import gsap from 'gsap';
import { lenis } from './scroll.js';

// Quiet effects taken from the ML dashboard: the orb's irregular brightness, the fade at the top of the screen while the
// page scrolls, the elastic end of the page, and the entrances that play again on every pass. All of it is CSS
// transitions driven by a few style writes; the only loop is the shared gsap.ticker, and only for the orb.
const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* Orb: the CSS spins it; its brightness drifts here, to a new value every 0.3 to 2.9 s */
const orb = document.getElementById('orb');
const ORB_MIN = 0.12; // the brightest, 0.24, keeps muted text at 7:1 on every dark theme (measured, see style.css)
const ORB_MAX = 0.24;
let nextTwinkle = 0;
function twinkle(time) {
  if (time < nextTwinkle || document.hidden) return;
  nextTwinkle = time + 0.3 + Math.random() * 2.6;
  orb.style.transitionDuration = `${(0.4 + Math.random() * 1.8).toFixed(2)}s`;
  orb.style.opacity = (ORB_MIN + Math.random() * (ORB_MAX - ORB_MIN)).toFixed(2);
}
if (orb) {
  if (reducedMotion.matches) orb.style.opacity = String((ORB_MIN + ORB_MAX) / 2);
  else gsap.ticker.add(twinkle);
}

/* The orb's two layers are painted and blurred once per pair of theme colours, on small canvases the CSS scales up, so the
   frames only rotate and fade a finished bitmap (a live blur on a layer this size cost 10 ms a frame in software rendering) */
const ORB_GAIN = 0.55; // default brightness of both layers; a theme sets --orb-gain, tuned so the muted text keeps 7:1 at the orb's brightest
const ORB_SIZE = 480; // px, the canvases; the orb is up to 1250 CSS px wide, so the blur radii below are scaled by 480/1250
const probe = document.createElement('canvas');
probe.width = 1;
probe.height = 1;
const probeContext = probe.getContext('2d', { willReadFrequently: true });
function rgbOf(value) {
  probeContext.clearRect(0, 0, 1, 1);
  probeContext.fillStyle = '#000';
  probeContext.fillStyle = value;
  probeContext.fillRect(0, 0, 1, 1);
  const d = probeContext.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2]];
}
const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`;
const dim = (c, f) => [Math.round(c[0] * f), Math.round(c[1] * f), Math.round(c[2] * f)]; // mixed toward black
let paintedFor = '';
function paintOrb() {
  const style = getComputedStyle(root);
  const gain = parseFloat(style.getPropertyValue('--orb-gain')) || ORB_GAIN;
  const key = `${style.getPropertyValue('--accent').trim()}|${style.getPropertyValue('--accent-2').trim()}|${gain}`;
  if (key === paintedFor) return;
  paintedFor = key;
  const a = rgbOf(style.getPropertyValue('--accent').trim());
  const a2 = rgbOf(style.getPropertyValue('--accent-2').trim());
  const half = ORB_SIZE / 2;
  const reach = ORB_SIZE * Math.SQRT1_2; // 100% of a CSS "circle" gradient is the farthest corner
  const scale = ORB_SIZE / 1250;
  const core = orb.querySelector('.core').getContext('2d');
  const rim = orb.querySelector('.rim').getContext('2d');
  [core, rim].forEach((g) => { g.canvas.width = ORB_SIZE; g.canvas.height = ORB_SIZE; g.clearRect(0, 0, ORB_SIZE, ORB_SIZE); });
  // Core: a dim glow, bright toward its edge
  const glow = core.createRadialGradient(half, half, 0, half, half, reach);
  glow.addColorStop(0, rgba(dim(a2, 0.26), 1));
  glow.addColorStop(0.38, rgba(dim(a, 0.3), 1));
  glow.addColorStop(0.52, rgba(a, 0.45));
  glow.addColorStop(0.78, rgba(a, 0));
  core.globalAlpha = gain;
  core.filter = `blur(${70 * scale}px)`;
  core.fillStyle = glow;
  core.fillRect(0, 0, ORB_SIZE, ORB_SIZE);
  // Rim: a conic ring of the two colours, masked to a soft annulus
  const ring = rim.createConicGradient(0, half, half);
  [[0, a, 0.35], [0.06, a, 0.35], [0.18, a, 1], [0.32, a2, 0.4], [0.46, a2, 1], [0.6, a, 0.3], [0.74, a, 1], [0.88, a2, 0.35], [1, a, 0.35]]
    .forEach(([at, c, alpha]) => ring.addColorStop(at, rgba(c, alpha)));
  rim.globalAlpha = gain;
  rim.filter = `blur(${56 * scale}px)`;
  rim.fillStyle = ring;
  rim.fillRect(0, 0, ORB_SIZE, ORB_SIZE);
  rim.filter = 'none';
  rim.globalAlpha = 1;
  rim.globalCompositeOperation = 'destination-in';
  const mask = rim.createRadialGradient(half, half, 0, half, half, reach);
  [[0, 0.1], [0.3, 0.25], [0.46, 0.6], [0.56, 1], [0.64, 0.55], [0.73, 0.2], [0.84, 0]].forEach(([at, alpha]) => mask.addColorStop(at, `rgba(0, 0, 0, ${alpha})`));
  rim.fillStyle = mask;
  rim.fillRect(0, 0, ORB_SIZE, ORB_SIZE);
  rim.globalCompositeOperation = 'source-over';
}

if (orb) {
  paintOrb();
  window.addEventListener('section:change', paintOrb);
}

/* Top fade: the paper closes over the top of the screen as the page scrolls away from its start */
const fade = document.getElementById('topfade');
function onScroll() {
  fade.style.opacity = (Math.min(1, lenis.scroll / 260) * 0.9).toFixed(3);
}
lenis.on('scroll', onScroll);
window.addEventListener('section:change', onScroll);
onScroll();

/* Elastic end of the page: wheeling past the last line pulls the page up a little and it springs back */
const wrap = document.querySelector('.wrap');
const RELEASE_S = 0.14; // s without a wheel tick before the page lets go
let pull = 0;
let lastWheel = 0;
function release(time) {
  if (time - lastWheel < RELEASE_S) return;
  gsap.ticker.remove(release);
  wrap.style.transition = 'transform 0.9s cubic-bezier(0.16, 1, 0.3, 1)';
  wrap.style.transform = '';
  pull = 0;
}
window.addEventListener('wheel', (event) => {
  if (reducedMotion.matches || event.deltaY <= 0 || lenis.scroll < lenis.limit - 2) return;
  if (pull === 0) gsap.ticker.add(release);
  pull = Math.min(160, pull + event.deltaY * 0.25);
  lastWheel = gsap.ticker.time;
  wrap.style.transition = 'none';
  wrap.style.transform = `translateY(${(-Math.sqrt(pull) * 9).toFixed(1)}px)`;
}, { passive: true });

/* Entrances: a block rises into place each time it comes into view and is put back when it leaves, so it plays on every
   pass. A page that is hidden reports as out of view, so each page also plays when it is shown. */
// Replaced by the scroll depth of field in depth.js; kept only for the word reveal of the home statement
root.classList.add('rv-on');
if (false) {
  const BLOCKS = '.detail .card, .entry, .exp-step, .small, .contact-list > div';
  const blocks = [...document.querySelectorAll(BLOCKS)];
  blocks.forEach((block) => block.classList.add('rv'));
  root.classList.add('rv-on');
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => entry.target.classList.toggle('in', entry.isIntersecting));
  }, { rootMargin: '0px 0px -6% 0px', threshold: 0.1 });
  blocks.forEach((block) => observer.observe(block));
}
