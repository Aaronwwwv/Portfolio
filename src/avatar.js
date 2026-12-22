import gsap from 'gsap';

// The crowned avatar sits on the edge of the middle card. One drawing; with the cursor (or the focus) on the card he
// closes his eyes and grins. With a fine pointer he also leans a little toward the cursor.
const avatar = document.querySelector('.fan-card .avatar');
const card = avatar?.closest('.fan-card');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAN = 5; // deg

if (avatar) {
  const grin = (on) => avatar.classList.toggle('is-grinning', on);
  card.addEventListener('pointerenter', () => grin(true));
  card.addEventListener('pointerleave', () => grin(false));
  card.addEventListener('focus', () => grin(true));
  card.addEventListener('blur', () => grin(false));

  if (finePointer && !reducedMotion) {
    const turn = gsap.quickTo(avatar.querySelector('.avatar-body'), 'rotation', { duration: 0.9, ease: 'power3.out' });
    window.addEventListener('pointermove', (event) => {
      const box = avatar.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      turn(Math.max(-1, Math.min(1, (event.clientX - (box.left + box.width / 2)) / (window.innerWidth * 0.5))) * LEAN);
    }, { passive: true });
  }
}
