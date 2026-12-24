import gsap from 'gsap';
import { touch } from './device.js';
import { lenis } from './scroll.js';

// Shrinking hero of the detail pages: the photo opens edge to edge, then draws in from the sides and rounds its corners
// as the page scrolls, while the picture inside settles from a slight zoom. Written only when the scroll moved.
const heroes = [...document.querySelectorAll('.photo-hero')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
document.querySelectorAll('.photo-hero img, .photo img').forEach((img) => img.addEventListener('error', () => img.closest('figure').classList.add('no-photo')));

if (heroes.length && !reducedMotion && !touch) {
  let last = -1;
  gsap.ticker.add(() => {
    const hero = heroes.find((element) => element.offsetWidth);
    if (!hero) { last = -1; return; }
    const y = lenis.scroll;
    if (Math.abs(y - last) < 0.3) return;
    last = y;
    const t = Math.min(1, y / (hero.offsetHeight * 0.7));
    const eased = t * t * (3 - 2 * t);
    const side = eased * Math.max(6, Math.min(64, window.innerWidth * 0.05 - 14)); // the title never overhangs the photo;
    hero.style.clipPath = `inset(${(eased * 26).toFixed(1)}px ${side.toFixed(1)}px ${(eased * 10).toFixed(1)}px round ${(eased * 34).toFixed(1)}px)`;
    hero.firstElementChild.style.transform = `translate3d(0, ${(y * 0.18).toFixed(1)}px, 0) scale(${(1.1 - 0.1 * eased).toFixed(4)})`;
  });
}
