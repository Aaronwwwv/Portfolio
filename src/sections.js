import gsap from 'gsap';
import { touch } from './device.js';
import { lenis } from './scroll.js';
import { runWarp, finishTransition } from './warp.js';

// One page: home, background, projects and contact follow each other and are reached by scrolling; "#parcours" scrolls
// to its section. A detail ("#projets/rugtraak", "#parcours/auxiga") replaces the whole page until Retour, Escape or the
// browser history brings the long page back, scrolled to the section it came from.
const ROUTES = ['accueil', 'parcours', 'projets', 'contact'];
const HOME = 'accueil';
const FADE_OUT = 0.25; // s
const FADE_IN = 0.35; // s
// Title the swarm spells in each section of the long page, by section id (detail pages carry theirs on their photo); "\n" is where it breaks on narrow screens.
const TITLES = {
  accueil: 'AARON',
  parcours: 'PARCOURS',
  projets: 'PROJETS',
  contact: 'CONTACT',
};
// Theme of each detail page, set as data-theme on <html>; every other page keeps the default theme.
const THEMES = {
  'exp-mercor': 'mercor',
  'exp-auxiga': 'auxiga',
  'exp-tutorat': 'tutorat',
  'projet-rugtraak': 'rugtraak',
  'projet-sqkeys': 'sqkeys',
  'projet-admp': 'admp',
  'projet-cointegration': 'cointegration',
};
// Pages with detail pages: the id prefix of their details and the list the details replace.
const DETAILS = {
  projets: { prefix: 'projet', list: document.getElementById('projets-liste') },
  parcours: { prefix: 'exp', list: document.getElementById('parcours-liste') },
};

// Depth of a page: home 0, the three menu pages 1, every detail page 2. Moving between a list and one of its details
// runs the warp, forward when going deeper; every other move keeps the fade.
const depthOf = (route) => (route.view === HOME ? 0 : route.detail ? 2 : 1);

const views = document.querySelectorAll('main > section');
const detailPages = document.querySelectorAll('.detail-page');
const backHome = document.getElementById('back-home');
const themeColor = document.querySelector('meta[name="theme-color"]');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let current = readRoute();
let timeline = null;
let pendingOrigin = null; // viewport point of the click that leads into a detail page
let lastOrigin = null; // origin of the last forward warp, where the way back returns to

function readRoute() {
  const [view, detail] = window.location.hash.replace(/^#/, '').split('/');
  const route = { view: ROUTES.includes(view) ? view : HOME, detail };
  // A detail that names no page shows its parent page, which Escape then leaves for home.
  if (!detailOf(route)) delete route.detail;
  return route;
}

function detailOf(route) {
  const page = route.detail && DETAILS[route.view] ? document.getElementById(`${DETAILS[route.view].prefix}-${route.detail}`) : null;
  return page?.classList.contains('detail-page') ? page : null;
}

// Where the menu lands: a little above the section, so its title stands clear of the top edge
const landing = (view) => Math.max(0, document.getElementById(view).offsetTop - 44);

// Where the long page was left for a detail page: Retour brings it back to that very spot
let left = null; // { view, y }

// Puts the DOM in the state of the route, at once: a detail page alone at the top, or the long page at the section.
function apply(route) {
  const detail = detailOf(route);
  views.forEach((section) => { section.hidden = detail ? section.id !== route.view : false; });
  Object.entries(DETAILS).forEach(([view, { list }]) => { list.hidden = view === route.view && detail !== null; });
  detailPages.forEach((section) => { section.hidden = section !== detail; });
  backHome.hidden = true;
  document.documentElement.classList.toggle('one-page', !detail);
  document.documentElement.dataset.page = detail ? detail.id : route.view;
  // Set before section:change, so the swarm reads the new theme's colour.
  const theme = detail && THEMES[detail.id];
  if (theme) document.documentElement.dataset.theme = theme;
  else delete document.documentElement.dataset.theme;
  themeColor.content = getComputedStyle(document.documentElement).getPropertyValue('--paper').trim();
  const back = !detail && left?.view === route.view ? left.y : null;
  if (!detail) left = null;
  const aim = () => (detail ? 0 : back ?? (route.view === HOME ? 0 : landing(route.view)));
  const top = aim();
  lenis.resize(); // the page just grew or shrank: Lenis would clamp to the old length
  lenis.scrollTo(top, { immediate: true, force: true });
  spied = null;
  window.dispatchEvent(new CustomEvent('section:change', { detail: detail ? { title: TITLES[detail.id] } : { onePage: true } }));
  if (!detail && route.view !== HOME) {
    // Some sections measure their layout on section:change: aim again once it has settled
    requestAnimationFrame(() => {
      lenis.resize();
      lenis.scrollTo(aim(), { immediate: true, force: true });
      spy();
    });
  } else if (!detail) spy();
  return detail;
}

// The section being read on the long page: the last one whose top has passed 45 % of the screen height. It names the
// active menu item and the title the swarm spells, in that section's own slot.
let spied = null;
function spy() {
  if (!document.documentElement.classList.contains('one-page')) return;
  let id = HOME;
  views.forEach((section) => { if (section.getBoundingClientRect().top < window.innerHeight * 0.45) id = section.id; });
  if (id === spied) return;
  spied = id;
  document.documentElement.dataset.page = id;
  const anchor = document.querySelector(`#${id} > .swarm-slot`);
  window.dispatchEvent(new CustomEvent('section:enter', { detail: { id, title: TITLES[id], anchor } }));
}
window.addEventListener('scroll', spy, { passive: true });
window.addEventListener('resize', spy);

// Menu, cards and any link to a section: on the long page they glide to it; from a detail page they go back first.
document.addEventListener('click', (event) => {
  const link = event.target.closest?.('a[href^="#"]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey) return;
  const view = link.getAttribute('href').slice(1);
  if (!ROUTES.includes(view) || current.detail) return;
  event.preventDefault();
  history.replaceState(null, '', `#${view}`);
  current = { view };
  const top = view === HOME ? 0 : landing(view);
  lenis.scrollTo(top, { duration: reducedMotion.matches ? 0 : 1.2, immediate: reducedMotion.matches, force: true });
}, true);

const viewportCentre = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 });

// The page a route shows inside its section: the list, or the detail page that replaces it.
function pageOf(route) {
  return detailOf(route) || DETAILS[route.view].list;
}

// A move between a list and one of its own detail pages, in either direction.
function isWarpMove(from, to) {
  return from.view === to.view && DETAILS[to.view] && Math.abs(depthOf(from) - depthOf(to)) === 1;
}

// Every hash change fades the page out, swaps it and fades the new one in, or goes through the warp.
function navigate(route) {
  const previous = current;
  current = route;
  if (!previous.detail && !route.detail) {
    const top = route.view === HOME ? 0 : landing(route.view);
    lenis.scrollTo(top, { duration: reducedMotion.matches ? 0 : 1.2, immediate: reducedMotion.matches, force: true });
    return;
  }
  if (!previous.detail && route.detail && spied === route.view) left = { view: route.view, y: lenis.scroll };
  // A warp or a fade cut short ends in its end state, so the DOM always starts from a page at rest.
  finishTransition();
  timeline?.kill();
  timeline = null;
  gsap.set(views, { clearProps: 'opacity' });
  const origin = pendingOrigin;
  pendingOrigin = null;
  const warp = !touch && isWarpMove(previous, route); // the streaks of the warp are the swarm's: a fade on touch

  if (warp && !reducedMotion.matches) {
    const forward = depthOf(route) > depthOf(previous);
    if (forward) lastOrigin = origin || viewportCentre();
    runWarp({
      direction: forward ? 1 : -1,
      outgoing: pageOf(previous),
      incoming: pageOf(route),
      origin: forward ? lastOrigin : lastOrigin || viewportCentre(),
      swap: () => apply(route),
    });
    return;
  }
  // Reduced motion: no movement; a list and its detail still crossfade, every other move is immediate.
  if (reducedMotion.matches && !warp) {
    apply(route);
    return;
  }
  const outgoing = document.querySelector('main');
  const incoming = outgoing;
  timeline = gsap.timeline({ onComplete: () => { timeline = null; } })
    .to(outgoing, { opacity: 0, duration: FADE_OUT, ease: 'power2.in' })
    .add(() => {
      apply(route);
      gsap.set(outgoing, { clearProps: 'opacity' });
    })
    .fromTo(
      incoming,
      { opacity: 0 },
      { opacity: 1, duration: FADE_IN, ease: 'power2.out', clearProps: 'opacity' },
    );
}

// Escape climbs one level: a detail page goes back to its page, a menu page goes home.
function onKeyDown(event) {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  if (event.target.closest?.('input, textarea, select, [contenteditable]')) return;
  if (current.detail) window.location.hash = current.view;
}

// The warp into an experience starts from the middle of the link that was clicked (or activated from the keyboard).
document.querySelectorAll('a.exp-link, a.small-link, a.fan-card, a.entry-link').forEach((link) => {
  link.addEventListener('click', () => {
    const box = link.getBoundingClientRect();
    pendingOrigin = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  });
});
// Project bubbles send the point they were clicked at, just before they change the hash.
window.addEventListener('tunnel:origin', ({ detail }) => { pendingOrigin = { x: detail.x, y: detail.y }; });

// The back buttons fill with liquid first (back.js) and then ask for the page they lead to
window.addEventListener('back:go', ({ detail }) => { window.location.hash = detail; });

window.addEventListener('hashchange', () => navigate(readRoute()));
window.addEventListener('keydown', onKeyDown);

apply(current);
