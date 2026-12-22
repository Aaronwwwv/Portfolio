// Demo video of a project page. A short silent extract loops while it is on screen; the button swaps it for the whole film,
// with sound and controls. Nothing is downloaded before the player comes into view, and leaving the page pauses it.

const still = window.matchMedia('(prefers-reduced-motion: reduce)');

document.querySelectorAll('.player').forEach((player) => {
  const video = player.querySelector('video');
  const button = player.querySelector('.play');
  let full = false;

  new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) { video.pause(); return; }
    if (full || still.matches) return;
    if (!video.src) video.src = video.dataset.preview;
    video.play().catch(() => {}); // autoplay refused: the poster stays
  }, { threshold: 0.25 }).observe(player);

  button.addEventListener('click', () => {
    full = true;
    video.src = video.dataset.full;
    video.loop = false;
    video.muted = false;
    video.controls = true;
    player.classList.add('playing');
    video.focus();
    video.play().catch(() => {}); // the controls are there to start it by hand
  });
});
