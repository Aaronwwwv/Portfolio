import gsap from 'gsap';
import { draw as drawGlass } from './glass-gl.js';

// The three home cards stand in a fan. With a fine pointer, the card under the cursor slides out of the fan along its
// own axis and straightens a little, to say it can be opened; it settles back when the cursor leaves. Touch screens and
// reduced motion keep the static fan of style.css. Driven by the shared ticker only while something moves.
const fan = document.querySelector('.fan');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const LIFT = 30; // px the hovered card comes out
const STRAIGHTEN = 0.45; // share of its tilt the hovered card loses
const FOLLOW = 0.16; // share of the way per frame at 60 fps

if (fan && finePointer.matches && !reducedMotion.matches) {
  const spread = () => parseFloat(getComputedStyle(fan).getPropertyValue('--spread')) || 0;
  const cards = [...fan.querySelectorAll('.fan-card')].map((element, index) => ({ element, index, hover: 0, target: 0 }));
  let running = false;

  const tick = (time, deltaTime) => {
    const follow = 1 - (1 - FOLLOW) ** (Math.min(deltaTime, 100) / (1000 / 60));
    const step = spread();
    let moving = false;
    for (let n = 0; n < cards.length; n += 1) {
      const card = cards[n];
      card.hover += (card.target - card.hover) * follow;
      if (Math.abs(card.target - card.hover) > 0.002) moving = true;
      else card.hover = card.target;
      const rot = (card.index - 1) * step * (1 - STRAIGHTEN * card.hover);
      card.element.style.setProperty('--rot', `${rot.toFixed(2)}deg`);
      card.element.style.setProperty('--lift', `${(-LIFT * card.hover).toFixed(1)}px`);
    }
    drawGlass();
    if (!moving) {
      running = false;
      gsap.ticker.remove(tick);
    }
  };
  const wake = () => {
    if (running) return;
    running = true;
    gsap.ticker.add(tick, false, true); // first, so the glass is drawn from this frame's card positions
  };
  cards.forEach((card) => {
    card.element.addEventListener('pointerenter', () => { card.target = 1; card.element.style.setProperty('--z', '3'); wake(); });
    card.element.addEventListener('pointerleave', () => { card.target = 0; card.element.style.setProperty('--z', '1'); wake(); });
    card.element.addEventListener('focus', () => { card.target = 1; wake(); });
    card.element.addEventListener('blur', () => { card.target = 0; wake(); });
  });
}
