import gsap from 'gsap';
import { draw as drawGlass } from './glass-gl.js';

// The three cards of the home page lean out of a fan. With a fine pointer the fan opens toward the cursor: the card
// nearest the pointer rises and straightens a little, the others spread; everything eases and settles by itself.
// Touch screens and reduced motion keep the static fan of style.css. Driven by the shared ticker only while it moves.
const fan = document.querySelector('.fan');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const SPREAD = 9; // deg between two neighbours at rest
const OPEN = 0.55; // extra share of the spread when the pointer is over the fan
const LEAN = 5; // deg the whole fan leans toward the pointer
const LIFT = 38; // px the nearest card rises
const REACH = 1.15; // card index distance over which a card is lifted
const FOLLOW = 0.14; // share of the way to the target per frame at 60 fps

if (fan && finePointer.matches && !reducedMotion.matches) {
  const cards = [...fan.querySelectorAll('.fan-card')].map((element, index) => ({ element, index, rot: (index - 1) * SPREAD, lift: 0 }));
  let pointer = 0; // -1 .. 1 across the fan
  let over = 0; // 0 .. 1, eased
  let target = 0;
  let running = false;

  const tick = (time, deltaTime) => {
    const follow = 1 - (1 - FOLLOW) ** (Math.min(deltaTime, 100) / (1000 / 60));
    over += (target - over) * follow;
    let moving = Math.abs(target - over) > 0.002;
    for (let n = 0; n < cards.length; n += 1) {
      const card = cards[n];
      const offset = card.index - 1;
      const rotTarget = offset * SPREAD * (1 + OPEN * target) + pointer * LEAN * target;
      const near = Math.max(0, 1 - Math.abs(offset - pointer * 1.4) / REACH);
      const liftTarget = -LIFT * near * target;
      const dr = rotTarget - card.rot;
      const dl = liftTarget - card.lift;
      if (Math.abs(dr) > 0.01 || Math.abs(dl) > 0.1) moving = true;
      card.rot += dr * follow;
      card.lift += dl * follow;
      // The nearest card straightens toward upright as it rises
      const straight = 1 - 0.55 * near * target;
      card.element.style.setProperty('--open', `${(34 * target * (over)).toFixed(1)}px`);
      card.element.style.setProperty('--hue', `${(40 + card.index * 70 + pointer * 80 * over).toFixed(1)}deg`);
      card.element.style.setProperty('--lift', `${card.lift.toFixed(1)}px`);
    }
    drawGlass();
    if (!moving && target === 0) {
      running = false;
      gsap.ticker.remove(tick);
    }
  };
  const wake = () => {
    if (running) return;
    running = true;
    gsap.ticker.add(tick, false, true); // first, so the glass is drawn from this frame's card positions
  };
  fan.addEventListener('pointermove', (event) => {
    const box = fan.getBoundingClientRect();
    pointer = Math.max(-1, Math.min(1, ((event.clientX - box.left) / box.width) * 2 - 1));
    target = 1;
    wake();
  });
  fan.addEventListener('pointerleave', () => { target = 0; wake(); });
}
