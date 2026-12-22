import gsap from 'gsap';

// Magnetic pills: with a fine pointer, a contact pill or a back button leans toward the cursor while it is over it,
// a third of the way, up to 8 px, and its label a little further, then springs back when the cursor leaves.
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const PULL = 0.3;
const MAX = 8; // px

if (finePointer && !reducedMotion) {
  document.querySelectorAll('a.pill, button.back').forEach((pill) => {
    const label = pill.querySelector('span');
    const x = gsap.quickTo(pill, 'x', { duration: 0.5, ease: 'power3.out' });
    const y = gsap.quickTo(pill, 'y', { duration: 0.5, ease: 'power3.out' });
    const lx = label && gsap.quickTo(label, 'x', { duration: 0.5, ease: 'power3.out' });
    const ly = label && gsap.quickTo(label, 'y', { duration: 0.5, ease: 'power3.out' });
    pill.addEventListener('pointermove', (event) => {
      const box = pill.getBoundingClientRect();
      const dx = Math.max(-MAX, Math.min(MAX, (event.clientX - box.left - box.width / 2) * PULL));
      const dy = Math.max(-MAX, Math.min(MAX, (event.clientY - box.top - box.height / 2) * PULL));
      x(dx); y(dy);
      if (label) { lx(dx * 0.5); ly(dy * 0.5); }
    });
    pill.addEventListener('pointerleave', () => {
      gsap.to(pill, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' });
      if (label) gsap.to(label, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.45)' });
    });
  });
}

// The sheen of every glass pill follows the cursor along its length (style.css draws it)
if (finePointer && !reducedMotion) {
  document.querySelectorAll('.gmenu, .pill, button.back').forEach((pill) => {
    pill.addEventListener('pointermove', (event) => {
      const box = pill.getBoundingClientRect();
      pill.style.setProperty('--mx', `${(((event.clientX - box.left) / box.width) * 100).toFixed(1)}%`);
      pill.style.setProperty('--sheen', '1');
    });
    pill.addEventListener('pointerleave', () => pill.style.setProperty('--sheen', '0'));
  });
}
