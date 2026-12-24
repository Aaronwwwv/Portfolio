import gsap from 'gsap';
import { touch } from './device.js';

// The page opens as one full-bleed grainy gradient. As the home page scrolls, the picture shrinks into a rounded window
// with a margin of paper around it, the way a shrinking hero does; on the other pages it is already the small window.
// One eased value, moved by the shared ticker only while it has somewhere to go.
const frame = document.getElementById('frame');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const INSET = 12; // px of paper around the window at the end
const RADIUS = 30; // px
const RANGE = 0.42; // share of the screen height scrolled to reach the end
export const frameShape = { inset: 0, radius: 0 }; // the home window, drawn by the WebGL scene when it runs
export const shift = { x: 0, y: 0 }; // the depth shift, read by the WebGL scene
let value = 0;
let running = false;
// Depth: the three light layers sit at different distances. The pointer and the scroll shift them by different amounts,
// the nearest the most, so the room seems to have a front and a back.
let pointerX = 0;
let pointerY = 0;
let shiftX = 0;
let shiftY = 0;
let shiftScroll = 0;

const target = () => {
  if (touch) return 0; // the picture stays full screen: a window shrinking behind the finger reads as shaking
  if (document.documentElement.dataset.page !== 'accueil') return 1;
  return Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * RANGE)));
};

function paint() {
  const eased = value * value * (3 - 2 * value);
  frameShape.inset = INSET * eased;
  frameShape.radius = RADIUS * eased;
  // With WebGL the window is masked in the shader: no style change, so the scroll triggers no layout or repaint here
  if (document.documentElement.classList.contains('gl-on')) return;
  frame.style.setProperty('--fi', `${(INSET * eased).toFixed(2)}px`);
  frame.style.setProperty('--fr', `${(RADIUS * eased).toFixed(2)}px`);
  frame.style.setProperty('--fs', (1 + 0.06 * (1 - eased)).toFixed(4));
}

function tick(time, deltaTime) {
  const goal = target();
  const follow = reducedMotion ? 1 : 1 - 0.86 ** (Math.min(deltaTime, 100) / (1000 / 60));
  const slow = reducedMotion ? 1 : 1 - 0.94 ** (Math.min(deltaTime, 100) / (1000 / 60));
  value += (goal - value) * follow;
  shiftX += (pointerX - shiftX) * slow;
  shiftY += (pointerY - shiftY) * slow;
  const scrollNow = touch ? 0 : window.scrollY / Math.max(1, window.innerHeight);
  shiftScroll += (scrollNow - shiftScroll) * slow;
  shift.x = shiftX;
  shift.y = shiftY + shiftScroll * 1.4;
  if (!document.documentElement.classList.contains('gl-on')) frame.style.setProperty('--px', shiftX.toFixed(4));
  if (!document.documentElement.classList.contains('gl-on')) frame.style.setProperty('--py', (shiftY + shiftScroll * 1.4).toFixed(4));
  const settled = Math.abs(goal - value) < 0.0005 && Math.abs(pointerX - shiftX) < 0.0008 && Math.abs(pointerY - shiftY) < 0.0008 && Math.abs(scrollNow - shiftScroll) < 0.0008;
  if (settled) {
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
  if (!reducedMotion && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (event) => {
      pointerX = (event.clientX / window.innerWidth) * 2 - 1;
      pointerY = (event.clientY / window.innerHeight) * 2 - 1;
      wake();
    }, { passive: true });
  }
}
