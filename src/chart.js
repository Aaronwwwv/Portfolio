import gsap from 'gsap';

// R² of each regression model against the historical mean on the test years, 2023-2024, in percent. Values from
// results/comparison_regression.csv of the Cointegration-Arbitrage repository (column R2_vs_train_mean_%).
const ROWS = [
  ['Gradient boosting', 0.586],
  ['Ensemble', 0.298],
  ['Forêt aléatoire', 0.055],
  ['Ridge', 0.044],
  ['SVR linéaire', 0.02],
  ['Réseau de neurones', 0.011],
  ['Lasso', 0],
];
const AXIS_MAX = 0.7; // %
const PLAY_S = 1.3; // s, bars growing in
const HOVER_FOLLOW = 0.18; // share of the way to the hover target per frame at 60 fps
const SANS = '"Jost", "Segoe UI", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace';

const box = document.getElementById('fig-r2');
if (box) {
  const canvas = box.querySelector('canvas');
  const context = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const glow = ROWS.map(() => 0); // 0 to 1 per row, eased
  let colours = { ink: '#F0E6CC', muted: '#BDB194', accent: '#C9A96A', line: '#2E2A20' };
  let width = 0;
  let height = 0;
  let labelWidth = 0; // widest row name at the current font, measured on resize
  let progress = reducedMotion.matches ? 1 : 0;
  let startTime = 0;
  let playing = false;
  let hover = -1;
  let running = false;

  const readColours = () => {
    const style = getComputedStyle(document.documentElement);
    colours = {
      ink: style.getPropertyValue('--ink').trim(),
      muted: style.getPropertyValue('--muted').trim(),
      accent: style.getPropertyValue('--accent-text').trim(),
      line: style.getPropertyValue('--muted').trim(),
    };
  };

  function size() {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = box.clientWidth;
    height = box.clientHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.font = `${width < 520 ? 13 : 15}px ${SANS}`;
    labelWidth = Math.ceil(Math.max(...ROWS.map(([name]) => context.measureText(name).width)));
  }

  function render() {
    context.clearRect(0, 0, width, height);
    const narrow = width < 520;
    const left = labelWidth + 20;
    const right = narrow ? 62 : 84;
    const top = 6;
    const rowHeight = (height - top - 6) / ROWS.length;
    const barHeight = Math.min(18, rowHeight * 0.5);
    const scale = (width - left - right) / AXIS_MAX;
    let any = 0;
    for (let i = 0; i < glow.length; i += 1) any = Math.max(any, glow[i]);
    context.textBaseline = 'middle';
    for (let i = 0; i < ROWS.length; i += 1) {
      const [name, value] = ROWS[i];
      const y = top + rowHeight * i + rowHeight / 2;
      const g = glow[i];
      context.globalAlpha = 1 - 0.5 * any * (1 - g);
      context.shadowBlur = 0;
      context.fillStyle = colours.ink;
      context.font = `${narrow ? 13 : 15}px ${SANS}`;
      context.textAlign = 'right';
      context.fillText(name, left - 12, y);
      const length = Math.max(2, value * scale * progress);
      context.fillStyle = colours.accent;
      context.shadowColor = colours.accent;
      context.shadowBlur = 20 * g;
      context.beginPath();
      context.roundRect(left, y - barHeight / 2, length, barHeight, 3);
      context.fill();
      context.shadowBlur = 0;
      context.fillStyle = colours.muted;
      context.font = `${narrow ? 12 : 13}px ${MONO}`;
      context.textAlign = 'left';
      context.globalAlpha = (1 - 0.5 * any * (1 - g)) * progress;
      context.fillText(`+${value.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} %`, left + length + 8, y);
    }
    // The historical mean is the zero line every bar is measured from
    context.globalAlpha = 1;
    context.strokeStyle = colours.line;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(left + 0.5, top);
    context.lineTo(left + 0.5, height - 6);
    context.stroke();
  }

  function tick(time) {
    let busy = false;
    if (playing) {
      const u = Math.min(1, (time - startTime) / PLAY_S);
      progress = 1 - (1 - u) ** 4;
      if (u < 1) busy = true;
      else playing = false;
    }
    const follow = 1 - (1 - HOVER_FOLLOW) ** (Math.min(gsap.ticker.deltaRatio(), 6));
    for (let i = 0; i < glow.length; i += 1) {
      const to = i === hover ? 1 : 0;
      if (glow[i] === to) continue;
      glow[i] += (to - glow[i]) * follow;
      if (Math.abs(to - glow[i]) < 0.004) glow[i] = to;
      else busy = true;
    }
    render();
    if (!busy) {
      running = false;
      gsap.ticker.remove(tick);
    }
  }
  const wake = () => {
    if (running) return;
    running = true;
    gsap.ticker.add(tick);
  };

  // Plays the bars in again each time the card comes into view
  const play = () => {
    if (reducedMotion.matches) {
      progress = 1;
      render();
      return;
    }
    progress = 0;
    startTime = gsap.ticker.time;
    playing = true;
    wake();
  };

  const rowAt = (event) => {
    const box2 = canvas.getBoundingClientRect();
    const y = ((event.clientY - box2.top) * height) / box2.height;
    const rowHeight = (height - 12) / ROWS.length;
    const row = Math.floor((y - 6) / rowHeight);
    return row >= 0 && row < ROWS.length ? row : -1;
  };
  const setHover = (row) => {
    if (row === hover) return;
    hover = row;
    if (reducedMotion.matches) {
      glow.forEach((_, i) => { glow[i] = i === row ? 1 : 0; });
      render();
    } else wake();
  };
  box.addEventListener('pointermove', (event) => setHover(rowAt(event)));
  box.addEventListener('pointerdown', (event) => setHover(rowAt(event)));
  box.addEventListener('pointerleave', () => setHover(-1));

  new ResizeObserver(() => { size(); render(); }).observe(box);
  window.addEventListener('section:change', () => { readColours(); render(); });
  new IntersectionObserver((entries) => {
    entries.forEach((entry) => { if (entry.isIntersecting) play(); else if (!reducedMotion.matches) { progress = 0; playing = false; } });
  }, { threshold: 0.35 }).observe(box);
  readColours();
  size();
  render();
}
