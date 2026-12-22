import gsap from 'gsap';

// The crowned avatar lives on the "Moi" card. Nine drawings, one shown at a time:
// sitting he blinks every few seconds and now and then grins; about every twenty seconds he leans back, lies down,
// falls asleep, wakes up, rolls on his side, then sits up again. The cursor on the card makes him grin, or wakes him
// and sits him up if he was lying. With a fine pointer he also leans a little toward the cursor.
// Timers only (no frame loop); paused while off screen or in a hidden tab. Reduced motion: one still drawing.
const avatar = document.querySelector('.fan-card .avatar');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const LEAN = 5; // deg

if (avatar) {
  const frames = new Map([...avatar.querySelectorAll('img')].map((img) => [img.dataset.f, img]));
  const card = avatar.closest('.fan-card');
  let shown = 'sit1';
  let timer = 0;
  let visible = true;
  let lying = false;
  let hovered = false;
  let step = 0; // index in the current script
  let script = null;

  const show = (name) => {
    if (name === shown) return;
    frames.get(shown)?.classList.remove('on');
    frames.get(name)?.classList.add('on');
    shown = name;
    lying = name.startsWith('lie') || name === 'down3';
  };
  const rand = (a, b) => a + Math.random() * (b - a);

  // A script is a list of [frame, milliseconds]; idle() picks the next one
  const SIT_UP = [['down3', 340], ['down2', 340], ['down1', 420], ['sit1', 0]];
  const LIE_DOWN = [['down1', 620], ['down2', 520], ['down3', 520], ['lie1', 3600], ['lie2', 1400], ['lie3', 2400], ...SIT_UP];
  const BLINK = [['sit2', 90], ['sit1', 0]];
  const GRIN = [['sit3', 1700], ['sit1', 0]];
  let sinceLie = 0;

  function run(next) {
    window.clearTimeout(timer);
    script = next;
    step = 0;
    tick();
  }
  function tick() {
    if (!visible) return;
    if (!script || step >= script.length) {
      idle();
      return;
    }
    const [frame, ms] = script[step];
    step += 1;
    show(frame);
    timer = window.setTimeout(tick, ms || 1);
  }
  function idle() {
    script = null;
    if (hovered) { show('sit3'); return; }
    const wait = rand(2800, 5600);
    sinceLie += wait;
    timer = window.setTimeout(() => {
      if (sinceLie > 18000) { sinceLie = 0; run(LIE_DOWN); return; }
      run(Math.random() < 0.28 ? GRIN : BLINK);
    }, wait);
  }

  if (reducedMotion) {
    show('sit1');
  } else {
    idle();
    card.addEventListener('pointerenter', () => {
      hovered = true;
      if (lying) run([['lie2', 380], ...SIT_UP, ['sit3', 0]]);
      else { window.clearTimeout(timer); script = null; show('sit3'); }
    });
    card.addEventListener('pointerleave', () => {
      hovered = false;
      if (!script) { show('sit1'); window.clearTimeout(timer); idle(); }
    });
    const pause = (on) => {
      visible = on;
      window.clearTimeout(timer);
      if (on) { if (script) tick(); else idle(); }
    };
    new IntersectionObserver((entries) => pause(entries[0].isIntersecting && !document.hidden)).observe(avatar);
    document.addEventListener('visibilitychange', () => pause(!document.hidden));
  }

  if (finePointer && !reducedMotion) {
    const turn = gsap.quickTo(avatar, 'rotation', { duration: 0.9, ease: 'power3.out' });
    window.addEventListener('pointermove', (event) => {
      const box = avatar.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const side = Math.max(-1, Math.min(1, (event.clientX - (box.left + box.width / 2)) / (window.innerWidth * 0.5)));
      turn(side * LEAN);
    }, { passive: true });
  }
}
