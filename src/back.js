import gsap from 'gsap';

// Back buttons: the same glass pill as the menu. A press pours the menu's liquid in from the point that was touched:
// a blob with a slightly wobbling edge spreads until it fills the pill, its top edge catches light, the label turns
// dark on it, and only then does the page change. Reduced motion fills at once.
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FILL_MS = 440;
const HOLD_MS = 90;
const TAU = Math.PI * 2;

const fillColour = () => getComputedStyle(document.documentElement).getPropertyValue('--glass-fill').trim() || '#C9A96A';
const ease = (t) => 1 - (1 - t) ** 3;

function setup(button) {
  const canvas = document.createElement('canvas');
  canvas.className = 'liquid';
  canvas.setAttribute('aria-hidden', 'true');
  button.prepend(canvas);
  const context = canvas.getContext('2d');
  let busy = false;

  const paint = (progress, originX, originY, width, height, ratio, colour, time) => {
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    if (progress <= 0) return;
    const far = Math.hypot(Math.max(originX, width - originX), Math.max(originY, height - originY)) * 1.08;
    const radius = far * ease(progress);
    const wobble = (1 - progress) * Math.min(7, height * 0.16);
    context.beginPath();
    for (let step = 0; step <= 48; step += 1) {
      const angle = (step / 48) * TAU;
      const r = radius + wobble * Math.sin(angle * 5 + time * 9) + wobble * 0.6 * Math.sin(angle * 3 - time * 6);
      const x = originX + Math.cos(angle) * r;
      const y = originY + Math.sin(angle) * r;
      if (step === 0) context.moveTo(x, y); else context.lineTo(x, y);
    }
    context.closePath();
    context.fillStyle = colour;
    context.fill();
    // Relief of the liquid, as in the menu: light along the top, a little shade at the foot
    context.save();
    context.clip();
    const shade = context.createLinearGradient(0, 0, 0, height);
    shade.addColorStop(0, 'rgba(255, 255, 255, 0.45)');
    shade.addColorStop(0.18, 'rgba(255, 255, 255, 0)');
    shade.addColorStop(0.8, 'rgba(0, 0, 0, 0)');
    shade.addColorStop(1, 'rgba(0, 0, 0, 0.22)');
    context.fillStyle = shade;
    context.fillRect(0, 0, width, height);
    context.restore();
  };

  const reset = () => {
    busy = false;
    button.classList.remove('filled');
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  button.addEventListener('click', (event) => {
    if (busy) return;
    busy = true;
    // A contact pill lets its link open at once (a new tab must open inside the click) and fills as it goes
    const isBack = button.matches('.back');
    const target = isBack ? button.closest('main > section').id : null;
    const box = button.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = box.width;
    const height = box.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    // A keyboard press has no pointer position: pour from the left end
    const fromPointer = event.detail > 0 && event.clientX;
    const originX = fromPointer ? event.clientX - box.left : height / 2;
    const originY = fromPointer ? event.clientY - box.top : height / 2;
    const colour = fillColour();
    const go = () => {
      if (isBack) window.dispatchEvent(new CustomEvent('back:go', { detail: target }));
      window.setTimeout(reset, isBack ? 400 : 1100);
    };
    if (reducedMotion) {
      paint(1, originX, originY, width, height, ratio, colour, 0);
      button.classList.add('filled');
      window.setTimeout(go, HOLD_MS);
      return;
    }
    const start = gsap.ticker.time;
    const tick = (time) => {
      const progress = Math.min(1, ((time - start) * 1000) / FILL_MS);
      paint(progress, originX, originY, width, height, ratio, colour, time);
      if (progress > 0.45) button.classList.add('filled');
      if (progress >= 1) {
        gsap.ticker.remove(tick);
        window.setTimeout(go, HOLD_MS);
      }
    };
    gsap.ticker.add(tick);
  });
}

document.querySelectorAll('.detail-page .back, a.pill').forEach(setup);

// The e-mail pill also copies the address, since many visitors have no mail app set up: the label says so for a moment
const mail = document.querySelector('.pill[href^="mailto:"]');
if (mail) {
  const label = mail.querySelector('span');
  const address = label.textContent;
  let restore = 0;
  mail.addEventListener('click', () => {
    navigator.clipboard?.writeText(address).then(() => {
      label.textContent = 'Adresse copiée';
      window.clearTimeout(restore);
      restore = window.setTimeout(() => { label.textContent = address; }, 1800);
    }).catch(() => {});
  });
}
