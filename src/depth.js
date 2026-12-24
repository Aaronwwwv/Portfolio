import gsap from 'gsap';
import { lenis } from './scroll.js';

// Depth of field on scroll. Each block comes up from below out of focus and sharpens as it reaches reading height,
// then softens a little as it leaves at the top, so what is being read is always the sharpest thing on the page.
// On the home section the statement recedes (rises slower, fades, blurs) while the fan rises a touch slower than the
// page: three planes at three speeds. Positions are measured once per layout (no layout read per frame) and each
// style is written only when its value changes. Blur only with a fine pointer: on phones opacity and movement only.
// Reduced motion: nothing moves.
import { touch } from './device.js';

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const BLOCKS = '.detail .card, .entry, .exp-step, .small, .section-head h2, .reach';
const RISE = 46; // px a block travels while it comes into focus
const ENTER = 0.34; // share of the screen height over which it sharpens
const LEAVE = 0.2; // share of the screen height over which it softens at the top
const BLUR_IN = 10; // px
const BLUR_OUT = 4; // px

const easeOut = (t) => 1 - (1 - t) ** 3;

function pageTop(element) {
  let top = 0;
  for (let node = element; node; node = node.offsetParent) top += node.offsetTop;
  return top;
}

if (touch && !reducedMotion) {
  // On touch a block arrives once, by itself, instead of being moved by every pixel of scroll
  const blocks = document.querySelectorAll('.detail .card, .exp-step, .small, .contact-pills > *, .reach > *');
  const watcher = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    entry.target.classList.add('arrived');
    watcher.unobserve(entry.target);
  }), { rootMargin: '0px 0px 40px 0px' });
  blocks.forEach((block) => { block.classList.add('arrives'); watcher.observe(block); });
} else if (!reducedMotion) {
  const items = [...document.querySelectorAll(BLOCKS)].filter((element) => !element.closest('.road.on')).map((element) => ({ element, top: 0, height: 0, shown: false, key: '' }));
  const lede = document.querySelector('.hero .lede');
  const roll = document.querySelector('.hero .roll');
  const fan = document.querySelector('.fan');
  let viewport = window.innerHeight;
  let lastY = -1;
  let dirty = true;

  const measure = () => {
    viewport = window.innerHeight;
    for (const item of items) {
      item.shown = item.element.offsetParent !== null;
      item.top = item.shown ? pageTop(item.element) : 0;
      item.height = item.element.offsetHeight;
    }
    dirty = true;
  };

  const write = (item, key, transform, opacity, filter) => {
    if (item.key === key) return;
    item.key = key;
    const { style } = item.element;
    style.transform = transform;
    style.opacity = opacity;
    if (finePointer) style.filter = filter;
  };

  const frame = () => {
    const y = lenis.scroll;
    if (!dirty && Math.abs(y - lastY) < 0.5) return;
    dirty = false;
    lastY = y;
    for (const item of items) {
      if (!item.shown) continue;
      const top = item.top - y;
      const bottom = top + item.height;
      if (bottom < -200 || top > viewport + 200) continue;
      const enter = easeOut(Math.min(1, Math.max(0, (viewport - top) / (viewport * ENTER))));
      const leave = Math.min(1, Math.max(0, (viewport * LEAVE - bottom) / (viewport * LEAVE)));
      const shift = (1 - enter) * RISE;
      const blur = (1 - enter) * BLUR_IN + leave * BLUR_OUT;
      const opacity = enter * (1 - 0.55 * leave);
      const key = `${shift.toFixed(1)}|${opacity.toFixed(3)}|${blur.toFixed(1)}`;
      write(item, key, shift > 0.05 ? `translate3d(0, ${shift.toFixed(1)}px, 0) scale(${(1 - (1 - enter) * 0.03).toFixed(4)})` : '', opacity > 0.995 ? '' : opacity.toFixed(3), blur > 0.1 ? `blur(${blur.toFixed(1)}px)` : '');
    }
    // Home: three planes
    if (lede && y < viewport * 1.2) {
      const p = Math.min(1, y / (viewport * 0.55));
      lede.style.transform = p > 0 ? `translate3d(0, ${(y * 0.32).toFixed(1)}px, 0) scale(${(1 - 0.06 * p).toFixed(4)})` : '';
      lede.style.opacity = p > 0 ? (1 - p).toFixed(3) : '';
      if (finePointer) lede.style.filter = p > 0 ? `blur(${(p * 8).toFixed(1)}px)` : '';
      if (roll) { roll.style.transform = lede.style.transform; roll.style.opacity = lede.style.opacity; }
      if (fan) fan.style.transform = p > 0 ? `translate3d(0, ${(y * 0.12).toFixed(1)}px, 0)` : '';
    }
  };

  document.documentElement.classList.add('depth-on');
  measure();
  gsap.ticker.add(frame);
  window.addEventListener('resize', measure);
  window.addEventListener('section:change', () => requestAnimationFrame(measure));
  window.addEventListener('load', measure);
  document.fonts?.ready.then(measure);
  // Layout can shift after images or late measurements: measure again now and then while idle
  window.setInterval(() => { if (!document.hidden) measure(); }, 4000);
}
