import './glass.js';
import './video.js';
import { liquid } from './liquid.js';

// Nothing here follows the scroll: the page, its pinned shots and their dimming belong to the browser.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* The film: chosen for the shape of the screen, silent, and stopped whenever the city is hidden behind the page */
const film = document.querySelector('.city video');
if (film && !calm && !navigator.connection?.saveData) {
  const seen = new Set();
  const play = () => {
    if (!seen.size || document.hidden || document.documentElement.dataset.theme === 'crepuscule') { film.pause(); return; }
    if (!film.src) film.src = window.innerWidth < window.innerHeight ? film.dataset.tall : film.dataset.wide;
    film.play().catch(() => {}); // refused (battery saver): the still picture stays
  };
  film.addEventListener('playing', () => film.classList.add('on'), { once: true });
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? seen.add(entry.target) : seen.delete(entry.target)));
    play();
  });
  document.querySelectorAll('.opening, .closing').forEach((section) => watcher.observe(section));
  document.addEventListener('visibilitychange', play);
  document.addEventListener('themechange', play); // the dusk has a photograph of its own
}

/* Menu: the section crossing the middle of the screen */
const links = [...document.querySelectorAll('.menu a')];
const flow = liquid(document.querySelector('.menu'), calm);
const select = (id) => { links.forEach((link) => { if (link.dataset.section === id) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); }); flow(); };
let bound = ''; // a click sends the drop straight to its item, whatever the page crosses on the way
if (document.querySelector('.opening')) {
  const spy = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    if (bound && bound !== entry.target.id) return;
    select(entry.target.id);
  }), { rootMargin: '-50% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach((section) => spy.observe(section));
  const free = () => { bound = ''; };
  links.forEach((link) => link.addEventListener('click', () => { bound = link.dataset.section; select(bound); }));
  ['scrollend', 'wheel', 'touchmove'].forEach((name) => addEventListener(name, free, { passive: true }));
  links[0].addEventListener('click', (event) => { event.preventDefault(); window.history.replaceState(null, '', '/'); window.scrollTo({ top: 0 }); });
}

/* The avatar on the edge of the roof: his eyes follow the cursor with a delay, and he grins under it */
const avatar = document.querySelector('.avatar');
if (avatar && !calm && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
  const iris = avatar.querySelector('.eyes img');
  let seen = true;
  new IntersectionObserver(([entry]) => { seen = entry.isIntersecting; }).observe(avatar);
  window.addEventListener('pointermove', (event) => {
    if (!seen) return;
    const box = avatar.getBoundingClientRect();
    const x = Math.tanh((event.clientX - (box.left + box.width * 0.5)) / 320) * 0.0135 * box.width;
    const y = Math.tanh((event.clientY - (box.top + box.height * 0.32)) / 320) * 0.0075 * box.width;
    iris.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`;
  }, { passive: true });
  avatar.addEventListener('pointerenter', () => avatar.classList.add('is-grinning'));
  avatar.addEventListener('pointerleave', () => avatar.classList.remove('is-grinning'));
}

/* Themes: the bubble opens the others along an arc; the choice is remembered on this device */
const themes = document.querySelector('.themes');
const toggle = themes.querySelector('.toggle');
const bubbles = [...themes.querySelectorAll('.bubble')];
const current = () => document.documentElement.dataset.theme || 'nuit';
const mark = () => {
  bubbles.forEach((bubble) => bubble.setAttribute('aria-pressed', String(bubble.dataset.theme === current())));
  document.dispatchEvent(new Event('themechange'));
};
const open = (on) => { themes.classList.toggle('open', on); toggle.setAttribute('aria-expanded', String(on)); };
toggle.addEventListener('click', () => open(!themes.classList.contains('open')));
bubbles.forEach((bubble) => bubble.addEventListener('click', () => {
  document.documentElement.dataset.theme = bubble.dataset.theme;
  try { localStorage.setItem('theme', bubble.dataset.theme); } catch { /* private window: the choice lasts for this page */ }
  mark();
  open(false);
  toggle.focus({ preventScroll: true });
}));
document.addEventListener('pointerdown', (event) => { if (!themes.contains(event.target)) open(false); });
document.addEventListener('keydown', (event) => { if (event.key === 'Escape' && themes.classList.contains('open')) { open(false); toggle.focus(); } });
mark();

/* The pixel drawing beside a text */
const canvas = document.querySelector('.drawing');
if (canvas) import('./pixels.js').then(({ play }) => play(canvas, calm));

/* White theme: what the glass is over decides whether its label is dark or light */
const LIT = '.ground', SHADED = '.frame, .ground .plan, .photos figure, .player';
document.querySelectorAll('.glass').forEach((pane) => {
  let watcher;
  const watch = () => {
    watcher?.disconnect();
    const box = pane.getBoundingClientRect(), y = Math.round(box.top + box.height / 2), over = new Set();
    watcher = new IntersectionObserver((entries) => {
      entries.forEach((entry) => (entry.isIntersecting ? over.add(entry.target) : over.delete(entry.target)));
      const on = [...over];
      pane.classList.toggle('on-paper', on.some((node) => node.matches(LIT)) && !on.some((node) => node.matches(SHADED)));
    }, { rootMargin: `${-y}px ${Math.ceil(box.right - document.documentElement.clientWidth)}px ${y + 1 - innerHeight}px ${-Math.floor(box.left)}px` });
    document.querySelectorAll(`${LIT}, ${SHADED}`).forEach((node) => watcher.observe(node));
  };
  watch(); addEventListener('resize', watch);
});
