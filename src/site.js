import './glass.js';
import './video.js';

// Nothing here follows the scroll: the page, its pinned shots and their dimming belong to the browser.
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* The film: chosen for the shape of the screen, silent, and stopped whenever the city is hidden behind the page */
const film = document.querySelector('.city video');
if (film && !calm && !navigator.connection?.saveData) {
  const open = new Set();
  const play = () => {
    if (!open.size || document.hidden) { film.pause(); return; }
    if (!film.src) film.src = window.innerWidth < window.innerHeight ? film.dataset.tall : film.dataset.wide;
    film.play().catch(() => {}); // refused (battery saver): the still picture stays
  };
  film.addEventListener('playing', () => film.classList.add('on'), { once: true });
  const watcher = new IntersectionObserver((entries) => {
    entries.forEach((entry) => (entry.isIntersecting ? open.add(entry.target) : open.delete(entry.target)));
    play();
  });
  document.querySelectorAll('.opening, .closing').forEach((section) => watcher.observe(section));
  document.addEventListener('visibilitychange', play);
}

/* Menu: the section crossing the middle of the screen */
const links = [...document.querySelectorAll('.menu a')];
if (document.querySelector('.opening')) {
  const spy = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    links.forEach((link) => { if (link.dataset.section === entry.target.id) link.setAttribute('aria-current', 'true'); else link.removeAttribute('aria-current'); });
  }), { rootMargin: '-50% 0px -50% 0px' });
  document.querySelectorAll('main section[id]').forEach((section) => spy.observe(section));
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
