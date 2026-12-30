// The drop behind the current item of the menu. Five blobs on springs, blurred then cut at a threshold so that they
// melt into one another, at the resolution of the screen. The head runs, the tail follows, and the whole shivers when it
// lands. Drawn only while it moves.
const BLOBS = 5, STEP = 1 / 240;
export function liquid(menu, calm) {
  const canvas = document.createElement('canvas'); canvas.className = 'drop'; canvas.setAttribute('aria-hidden', 'true');
  menu.prepend(canvas); menu.classList.add('liquid');
  const g = canvas.getContext('2d'), soft = document.createElement('canvas'), s = soft.getContext('2d', { willReadFrequently: true });
  let W = 0, H = 0, D = 1, rgb = [236, 192, 108], blobs = null, target = null, frame = 0, last = 0, clock = 0;
  const colour = () => { s.save(); s.setTransform(1, 0, 0, 1, 0, 0); s.filter = 'none'; s.clearRect(0, 0, 1, 1); s.fillStyle = getComputedStyle(menu).getPropertyValue('--fill').trim(); s.fillRect(0, 0, 1, 1); rgb = [...s.getImageData(0, 0, 1, 1).data.slice(0, 3)]; s.restore(); };
  const size = () => { D = Math.min(devicePixelRatio || 1, 2); W = canvas.width = soft.width = Math.round(menu.offsetWidth * D); H = canvas.height = soft.height = Math.round(menu.offsetHeight * D); };
  const goal = () => { const link = menu.querySelector('[aria-current]'); return link && { x: link.offsetLeft + link.offsetWidth / 2, y: link.offsetTop + link.offsetHeight / 2, w: link.offsetWidth, h: link.offsetHeight }; };
  const edge = (a) => { if (a <= 96) return 0; if (a >= 150) return 1; const t = (a - 96) / 54; return t * t * (3 - 2 * t); };
  const draw = () => {
    if (!W || !blobs) return;
    s.clearRect(0, 0, W, H); s.filter = `blur(${4 * D}px)`; s.fillStyle = '#fff';
    blobs.forEach((b, k) => {
      const w = Math.max(6, b.w * (1 - k * 0.14)) * D, h = Math.max(6, b.h * (1 - k * 0.09)) * D, x = b.x * D, y = target.y * D, r = Math.min(w, h) / 2;
      const lean = Math.max(-0.5, Math.min(0.5, b.v / 2600)) * r; // the liquid piles up in front
      s.beginPath(); s.moveTo(x - w / 2 + r, y - h / 2); s.lineTo(x + w / 2 - r + lean, y - h / 2 + Math.abs(lean) * 0.3); s.arcTo(x + w / 2, y - h / 2, x + w / 2, y, r); s.arcTo(x + w / 2, y + h / 2, x + w / 2 - r, y + h / 2, r);
      s.lineTo(x - w / 2 + r + lean, y + h / 2 - Math.abs(lean) * 0.3); s.arcTo(x - w / 2, y + h / 2, x - w / 2, y, r); s.arcTo(x - w / 2, y - h / 2, x - w / 2 + r, y - h / 2, r); s.fill();
    });
    s.filter = 'none';
    const from = s.getImageData(0, 0, W, H).data, image = g.createImageData(W, H), o = image.data, row = Math.round(2 * D) * W * 4;
    for (let i = 3; i < from.length; i += 4) {
      const m = edge(from[i]); if (!m) continue;
      const up = Math.max(0, m - (i >= row ? edge(from[i - row]) : 0)) * 0.6, down = Math.max(0, m - (i + row < from.length ? edge(from[i + row]) : 0)) * 0.3;
      for (let c = 0; c < 3; c += 1) o[i - 3 + c] = rgb[c] + (255 - rgb[c]) * up - rgb[c] * down;
      o[i] = 255 * m;
    }
    g.putImageData(image, 0, 0);
  };
  const step = () => {
    clock += STEP; let left = 0;
    blobs.forEach((b, k) => {
      const lead = k ? blobs[k - 1].x : target.x, pull = k ? 460 - k * 30 : 150, brake = k ? 28 : 13.5;
      b.v += ((lead - b.x) * pull - b.v * brake) * STEP; b.x += b.v * STEP;
      const rush = Math.min(1, Math.abs(b.v) / 1100);
      b.p += ((target.w * (1 + rush * 0.26) - b.w) * 420 - b.p * 6.5) * STEP; b.w += b.p * STEP; // width and height ring
      b.q += ((target.h * (1 - rush * 0.44) - b.h) * 620 - b.q * 6) * STEP; b.h += b.q * STEP;
      left = Math.max(left, Math.abs(target.x - b.x), Math.abs(b.v) / 30, Math.abs(target.w - b.w), Math.abs(target.h - b.h), Math.abs(b.p) / 30, Math.abs(b.q) / 30);
    });
    return left;
  };
  const rest = () => { blobs = Array.from({ length: BLOBS }, () => ({ x: target.x, w: target.w, h: target.h, v: 0, p: 0, q: 0 })); };
  const tick = (now) => {
    let left = 1; const n = Math.min(12, Math.max(1, Math.round((now - last) / 1000 / STEP))); last = now;
    for (let i = 0; i < n; i += 1) left = step();
    if (left < 0.12) { rest(); frame = 0; } else frame = requestAnimationFrame(tick);
    draw();
  };
  const run = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  const place = () => { target = goal(); if (!target) return; size(); colour(); rest(); draw(); };
  place();
  new ResizeObserver(place).observe(menu); // fonts that arrive late, turned phone
  document.addEventListener('themechange', () => { colour(); draw(); });
  menu.addEventListener('pointerdown', (event) => { if (!calm && blobs && event.target.closest('[aria-current]')) { blobs.forEach((b) => { b.q -= 260; b.p += 260; }); run(); } });
  return () => { const next = goal(); if (!next || !blobs) return; target = next; if (calm) { rest(); draw(); } else run(); };
}
