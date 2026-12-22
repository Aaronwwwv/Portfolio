import gsap from 'gsap';
import { lenis } from './scroll.js';

// Section name running from right to left across its frosted band: a slow drift at rest, carried along by the scroll. It
// always runs the same way, whichever way the page moves. The words are repeated to fill the band, and the track jumps
// back by exactly one repeat, which cannot be seen. Nothing runs while the band is off screen; reduced motion keeps it still.
const DRIFT = 34; // px per second at rest
const PULL = 0.55; // px of text per px scrolled
const EASE = 7; // per second, how fast the scroll's push is taken up and let go

const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

document.querySelectorAll('.marquee').forEach((band) => {
  const track = band.querySelector('.marquee-track');
  const words = [...track.children];
  const place = gsap.quickSetter(track, 'x', 'px');
  let period = 0;
  let x = 0;
  let push = 0; // px per second given by the scroll
  let lastScroll = 0;
  let running = false;

  // One repeat is the two words with their gaps; enough of them to cover the band while one leaves
  const fill = () => {
    if (!band.offsetWidth) return;
    while (track.children.length > words.length) track.lastChild.remove();
    const last = words[words.length - 1];
    period = last.offsetLeft + last.offsetWidth + parseFloat(getComputedStyle(track).columnGap) - words[0].offsetLeft;
    const repeats = Math.ceil(band.offsetWidth / period) + 1;
    for (let i = 1; i < repeats; i += 1) words.forEach((word) => track.append(word.cloneNode(true)));
    x %= period;
  };

  const tick = (time, deltaTime) => {
    if (!period) return;
    const dt = Math.min(deltaTime, 50) / 1000;
    const scroll = lenis.scroll;
    const speed = dt > 0 ? Math.min(Math.abs(scroll - lastScroll) / dt, 4000) : 0; // a jump from the menu stays readable
    lastScroll = scroll;
    push += (speed * PULL - push) * (1 - Math.exp(-EASE * dt));
    x -= (DRIFT + push) * dt;
    if (x <= -period) x += period;
    place(x);
  };

  new ResizeObserver(fill).observe(band);
  document.fonts?.ready.then(fill);
  if (still) return;
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting === running) return;
    running = entry.isIntersecting;
    lastScroll = lenis.scroll;
    if (running) gsap.ticker.add(tick);
    else gsap.ticker.remove(tick);
  }, { rootMargin: '80px' }).observe(band);
});
