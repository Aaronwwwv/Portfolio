import gsap from 'gsap';

// The page opens as one full-bleed grainy gradient. As the home page scrolls, the picture shrinks into a rounded window
// with a margin of paper around it, the way a shrinking hero does; on the other pages it is already the small window.
// One eased value, moved by the shared ticker only while it has somewhere to go.
const frame = document.getElementById('frame');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const INSET = 12; // px of paper around the window at the end
const RADIUS = 30; // px
const RANGE = 0.42; // share of the screen height scrolled to reach the end
let value = 0;
let running = false;

const target = () => {
  if (document.documentElement.dataset.page !== 'accueil') return 1;
  return Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * RANGE)));
};

function paint() {
  const eased = value * value * (3 - 2 * value);
  frame.style.setProperty('--fi', `${(INSET * eased).toFixed(2)}px`);
  frame.style.setProperty('--fr', `${(RADIUS * eased).toFixed(2)}px`);
  frame.style.setProperty('--fs', (1 + 0.06 * (1 - eased)).toFixed(4));
}

function tick(time, deltaTime) {
  const goal = target();
  const follow = reducedMotion ? 1 : 1 - 0.86 ** (Math.min(deltaTime, 100) / (1000 / 60));
  value += (goal - value) * follow;
  if (Math.abs(goal - value) < 0.0005) {
    value = goal;
    paint();
    running = false;
    gsap.ticker.remove(tick);
    return;
  }
  paint();
}

function wake() {
  if (running) return;
  running = true;
  gsap.ticker.add(tick);
}

if (frame) {
  value = target();
  paint();
  window.addEventListener('scroll', wake, { passive: true });
  window.addEventListener('section:change', wake);
  window.addEventListener('resize', wake);
}
