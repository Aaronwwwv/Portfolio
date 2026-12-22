import gsap from 'gsap';

// The crowned avatar sits on the "Moi" card. With a fine pointer he turns toward the cursor: he leans from the hips,
// up to 9 degrees either way, a little more the further the cursor is. Eased by GSAP on the shared ticker.
const avatar = document.querySelector('.fan-card .avatar');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAN = 5; // deg

if (avatar && finePointer && !reducedMotion) {
  const turn = gsap.quickTo(avatar, 'rotation', { duration: 0.9, ease: 'power3.out' });
  const shift = gsap.quickTo(avatar, 'x', { duration: 0.9, ease: 'power3.out' });
  window.addEventListener('pointermove', (event) => {
    const box = avatar.getBoundingClientRect();
    if (box.bottom < 0 || box.top > window.innerHeight) return;
    const centre = box.left + box.width / 2;
    const side = Math.max(-1, Math.min(1, (event.clientX - centre) / (window.innerWidth * 0.5)));
    turn(side * LEAN);
    shift(side * 6);
  }, { passive: true });
}
