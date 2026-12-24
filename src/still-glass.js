import { touch } from './device.js';

// Glass cards on touch: the sheen of the rim is painted once on a small canvas inside each card, over a tint set in
// style.css. It is part of the card, so the browser moves both together; nothing is redrawn while the page scrolls.
const CARDS = '.fan-card, .exp-link, .road .entry';

function polish(card) {
  const w = card.offsetWidth;
  const h = card.offsetHeight;
  if (w < 8 || h < 8) return;
  let canvas = card.querySelector(':scope > canvas.sheen');
  if (!canvas) {
    canvas = document.createElement('canvas');
    canvas.className = 'sheen';
    canvas.setAttribute('aria-hidden', 'true');
    card.prepend(canvas);
  }
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  const W = Math.round(w * ratio);
  const H = Math.round(h * ratio);
  if (canvas.width === W && canvas.height === H) return;
  canvas.width = W;
  canvas.height = H;
  const context = canvas.getContext('2d');
  const image = context.createImageData(W, H);
  const { data } = image;
  const r = (parseFloat(getComputedStyle(card).borderTopLeftRadius) || 20) * ratio;
  const bevel = 16 * ratio;
  for (let y = 0; y < H; y += 1) {
    for (let x = 0; x < W; x += 1) {
      const px = x + 0.5;
      const py = y + 0.5;
      const dx = px - Math.min(Math.max(px, r), W - r);
      const dy = py - Math.min(Math.max(py, r), H - r);
      const length = Math.hypot(dx, dy) || 1;
      const inside = r - length;
      if (inside < 0) continue;
      const edge = Math.max(0, 1 - inside / bevel);
      if (edge === 0) continue;
      const facing = (dx / length) * -0.5 + (dy / length) * -0.86;
      const lit = Math.max(facing, 0) ** 1.3 * edge * edge * 0.42 + Math.max(-facing, 0) ** 2 * edge ** 5 * 0.3;
      const i = (y * W + x) * 4;
      data[i] = 246;
      data[i + 1] = 243;
      data[i + 2] = 255;
      data[i + 3] = 255 * lit * Math.min(1, inside / ratio);
    }
  }
  context.putImageData(image, 0, 0);
}

if (touch) {
  const watcher = new ResizeObserver((entries) => entries.forEach((entry) => polish(entry.target)));
  document.querySelectorAll(CARDS).forEach((card) => watcher.observe(card));
}
