import gsap from 'gsap';
import { lenis } from './scroll.js';

// Three skies, chosen with the sun button beside the menu:
//   aurores  the auroras all the way down
//   nuit     the auroras, then a violet dusk once "Autres réalisations" has passed over them
//   sunset   a sunset that moves with the scroll, from golden to violet, then the auroras
// The band "Autres réalisations" is the border between the two skies of a theme: as it climbs it presses the sky above
// it flat and uncovers the other one below. glass-gl.js reads `sky` each frame; a new choice opens as a circle that
// grows from the button.
const root = document.documentElement;
const button = document.getElementById('sky-btn');
const panel = document.getElementById('skies');
const band = document.querySelector('#projets-liste .veil');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'ciel';
const PAIRS = { aurores: [0, 0], nuit: [0, 1], sunset: [1, 0] }; // sky above the band, sky below: 0 auroras, 1 sunset

// from, to: the pairs being replaced and shown; phase: 0 golden to 1 violet, above the band; border: top of the band on
// screen in CSS px; reveal: centre and radius of the opening circle, CSS px, radius -1 when there is none
export const sky = { from: PAIRS.aurores, to: PAIRS.aurores, phase: 0, phaseBelow: 0.86, border: 1e5, reveal: { x: 0, y: 0, r: -1 } };

let bandTop = 0; // page position of the band, measured rarely
const measure = () => { bandTop = band && band.offsetWidth ? band.getBoundingClientRect().top + window.scrollY : 0; };

export function readSky() {
  const longPage = root.classList.contains('one-page') && band && band.offsetWidth;
  if (longPage) {
    sky.border = band.getBoundingClientRect().top;
    if (!bandTop) measure();
    sky.phase = Math.min(1, Math.max(0, lenis.scroll / Math.max(1, bandTop - window.innerHeight * 0.6)));
  } else {
    sky.border = 1e5;
    sky.phase = 0.45;
  }
}

function choose(name, origin) {
  const next = PAIRS[name] ? name : 'aurores';
  root.dataset.sky = next;
  panel.querySelectorAll('button').forEach((option) => option.setAttribute('aria-pressed', String(option.dataset.sky === next)));
  panel.dataset.name = panel.querySelector(`[data-sky="${next}"]`).textContent;
  gsap.killTweensOf(sky.reveal);
  sky.from = sky.to;
  sky.to = PAIRS[next];
  if (!origin || reducedMotion) {
    sky.from = sky.to;
    sky.reveal.r = -1;
  } else {
    Object.assign(sky.reveal, origin, { r: 0 });
    gsap.to(sky.reveal, { r: Math.hypot(window.innerWidth, window.innerHeight) * 1.15, duration: 1.5, ease: 'power2.inOut', onComplete: () => { sky.from = sky.to; sky.reveal.r = -1; } });
  }
  window.dispatchEvent(new CustomEvent('sky:change'));
}

if (button && panel) {
  const options = [...panel.querySelectorAll('button')];
  // The choices sit on an arc from 15 to 75 degrees to the right of the button; a phone has no room there, so the same
  // arc leans to the left
  const place = () => {
    const narrow = window.innerWidth < 760;
    const [first, last, radius] = narrow ? [146, 92, 130] : [15, 75, 140];
    options.forEach((option, index) => {
      const angle = ((first + ((last - first) * index) / (options.length - 1)) * Math.PI) / 180;
      option.style.setProperty('--x', `${(Math.cos(angle) * radius).toFixed(1)}px`);
      option.style.setProperty('--y', `${(-Math.sin(angle) * radius).toFixed(1)}px`);
    });
    measure();
  };
  const open = (on) => {
    panel.classList.toggle('open', on);
    panel.inert = !on;
    button.setAttribute('aria-expanded', String(on));
  };
  open(false);
  place();
  button.addEventListener('click', () => open(!panel.classList.contains('open')));
  options.forEach((option) => option.addEventListener('click', () => {
    const box = button.getBoundingClientRect();
    if (option.getAttribute('aria-pressed') !== 'true') choose(option.dataset.sky, { x: box.left + box.width / 2, y: box.top + box.height / 2 });
    try { localStorage.setItem(KEY, option.dataset.sky); } catch { /* private window: the choice lasts for the visit */ }
    window.setTimeout(() => { open(false); }, 700);
    button.focus({ preventScroll: true });
  }));
  window.addEventListener('pointerdown', (event) => { if (!event.target.closest('#skies, #sky-btn')) open(false); });
  window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || !panel.classList.contains('open')) return;
    event.preventDefault(); // Escape closes the choice first, not the page
    open(false);
    button.focus({ preventScroll: true });
  }, true);
  window.addEventListener('resize', place);
  window.addEventListener('section:change', () => requestAnimationFrame(measure));
  window.addEventListener('load', measure);
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* none */ }
  choose(saved || 'aurores');
}
