// Touch screens scroll on the browser's own thread: the page moves with the finger at once, while anything redrawn by
// script from the scroll position arrives a few frames later and seems to shake against its text. So on touch, nothing
// that belongs to the content is drawn in a fixed canvas: glass, bubbles and road are part of the elements they carry,
// and only the soft sky stays behind the page. The mouse version keeps the full WebGL scene.
// Some Android phones claim a hovering, precise pointer: a small screen that takes fingers counts as well.
export const touch = window.matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && Math.min(window.screen.width, window.screen.height) < 600);
document.documentElement.classList.toggle('touch', touch);
