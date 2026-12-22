import gsap from 'gsap';

// The eyes of the avatars follow the pointer, a little and with a delay. Each drawing has its whites painted in, its
// irises on a separate layer, and a mask in the shape of the eye openings, so the lids always cover the irises.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const REACH_X = 0.0135; // largest shift, as a share of the drawing's width
const REACH_Y = 0.0075;
const FAR = 320; // px from the face at which the gaze is almost at its limit

if (!reducedMotion) {
  const gazes = [...document.querySelectorAll('.eyes')].map((eyes) => {
    const iris = eyes.querySelector('img');
    return { eyes, x: gsap.quickTo(iris, 'x', { duration: 0.8, ease: 'power3.out' }), y: gsap.quickTo(iris, 'y', { duration: 0.8, ease: 'power3.out' }) };
  });
  window.addEventListener('pointermove', (event) => {
    gazes.forEach(({ eyes, x, y }) => {
      const box = eyes.getBoundingClientRect();
      if (!box.width || box.bottom < 0 || box.top > window.innerHeight) return;
      const dx = event.clientX - (box.left + box.width * 0.5);
      const dy = event.clientY - (box.top + box.height * 0.32);
      x(Math.tanh(dx / FAR) * REACH_X * eyes.offsetWidth);
      y(Math.tanh(dy / FAR) * REACH_Y * eyes.offsetWidth);
    });
  }, { passive: true });
}
