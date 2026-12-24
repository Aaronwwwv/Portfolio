import '../video.js';

// The room of the home page: the scroll walks a camera past five sheets hung at irregular places, each far behind the
// one before. The walk is written once as keyframes; where the browser can tie them to the scroll itself, they play on
// the scrolling thread with the finger, elsewhere the scroll event moves the same animations. Without script, or with
// reduced motion, the projects are a plain list.
const room = document.querySelector('.room');
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FOCAL = 1000; // px, distance at which a sheet has its natural size
const DEPTHS = [0, 950, 2050, 2900, 4050]; // px between the first sheet and each one: never the same gap
const FIRST = 1.2; // the camera starts this share of FOCAL before the first sheet
const SAMPLES = 160;
const DWELL = 0.82; // how much the walk slows down in front of each sheet

if (room && !reduced && 'animate' in Element.prototype) {
  document.documentElement.classList.add('deep');
  const stage = room.querySelector('.stage');
  const sheets = [...room.querySelectorAll('.sheet')].map((element, index) => ({ element, z: DEPTHS[index], x: Number(element.dataset.x), y: Number(element.dataset.y) }));
  const captions = [...room.querySelectorAll('.caption')];
  const last = sheets.length; // stop 0 is the opening words, stop n the sheet n - 1
  const native = 'ViewTimeline' in window;
  let running = [];
  let width = 0;

  const clamp = (value) => Math.min(1, Math.max(0, value));
  const ease = (value) => value * value * (3 - 2 * value);
  const stopZ = (stop) => (stop === 0 ? -FOCAL * FIRST : DEPTHS[stop - 1]);

  // Camera at a share of the scroll: which stop, how deep, and where it looks
  const walk = (progress) => {
    const t = progress * last;
    const whole = Math.min(last - 1, Math.floor(t));
    const part = t - whole;
    const eased = part - (DWELL * Math.sin(part * Math.PI * 2)) / (Math.PI * 2);
    const from = sheets[Math.max(0, whole - 1)];
    const to = sheets[whole];
    // From the opening the row is seen from the side, all of it at once; the camera then steps in line with it
    return { side: whole === 0 ? 1 - ease(eased) : 0, t: whole + eased, z: stopZ(whole) + (stopZ(whole + 1) - stopZ(whole)) * eased, x: from.x + (to.x - from.x) * ease(eased), y: from.y + (to.y - from.y) * ease(eased) };
  };

  const write = () => {
    running.forEach((animation) => animation.cancel());
    width = stage.clientWidth;
    const height = stage.clientHeight;
    const narrow = width <= 800;
    // Where a sheet hangs when it is read, and its size there: right of the words, or above them on a phone
    const seat = narrow ? { x: width / 2, y: height * 0.31, w: width - 40, h: Math.min(height * 0.38, (width - 40) * 0.72) } : { x: width * 0.7, y: height * 0.52, w: Math.min(width * 0.46, height * 0.98), h: Math.min(width * 0.3, height * 0.62) };
    const aside = narrow ? { x: width * 0.22, y: height * 0.17, dx: 1.12, dy: 0.88 } : { x: width * 0.47, y: height * 0.3, dx: 1.3, dy: 0.9 };
    const timing = native
      ? { fill: 'both', easing: 'linear', timeline: new ViewTimeline({ subject: room, axis: 'block' }), rangeStart: 'contain 0%', rangeEnd: 'contain 100%' }
      : { fill: 'both', easing: 'linear', duration: 1000 };
    const steps = Array.from({ length: SAMPLES + 1 }, (_, k) => walk(k / SAMPLES));
    running = sheets.map((sheet, index) => {
      const { style } = sheet.element;
      style.width = `${seat.w}px`;
      style.height = `${seat.h}px`;
      style.zIndex = String(10 - index);
      return sheet.element.animate(steps.map((camera) => {
        const ratio = (sheet.z - camera.z + FOCAL) / FOCAL;
        const scale = Math.min(2.2, 1 / Math.max(ratio, 0.2));
        const { side } = camera;
        const calm = 1 - 0.8 * side;
        const x = seat.x + (aside.x - seat.x) * side + ((sheet.x - camera.x) * calm + aside.dx * side) * width * (narrow ? 0.9 : 0.62) * scale;
        const y = seat.y + (aside.y - seat.y) * side + ((sheet.y - camera.y) * calm + aside.dy * side) * height * (narrow ? 0.5 : 0.8) * scale;
        const fog = 0.2 + 0.8 * clamp((6.9 - ratio) / 4.3); // the far ones fade into the white of the page
        const near = clamp((ratio - 0.6) / 0.26); // walked past
        return { opacity: (fog * near).toFixed(3), transform: `translate3d(${(x - seat.w / 2).toFixed(1)}px, ${(y - seat.h / 2).toFixed(1)}px, 0) scale(${scale.toFixed(4)})` };
      }), timing);
    });
    captions.forEach((caption, stop) => running.push(caption.animate(steps.map(({ t }) => {
      const away = t - stop;
      return { opacity: (1 - clamp((Math.abs(away) - 0.28) / 0.2)).toFixed(3), transform: `translate3d(0, ${(-away * 46).toFixed(1)}px, 0)` };
    }), timing)));
    if (!native) running.forEach((animation) => animation.pause());
    follow();
  };

  // Which project can be opened now: its words and its sheet; the others let clicks through
  let reached = -1;
  function follow() {
    const box = room.getBoundingClientRect();
    const progress = clamp(-box.top / Math.max(1, box.height - stage.clientHeight));
    if (!native) running.forEach((animation) => { animation.currentTime = progress * 999.9; });
    const stop = Math.round(walk(progress).t);
    if (stop === reached) return;
    reached = stop;
    captions.forEach((caption, index) => { caption.style.pointerEvents = index === stop ? 'auto' : 'none'; caption.style.zIndex = index === stop ? '2' : '1'; });
    sheets.forEach(({ element }, index) => { element.style.pointerEvents = index === stop - 1 || (stop === 0 && index === 0) ? 'auto' : 'none'; });
  }

  // From the keyboard, a title that takes the focus is brought in front of the camera
  captions.forEach((caption, stop) => caption.addEventListener('focusin', () => {
    if (stop === reached) return;
    window.scrollTo(0, room.offsetTop + (stop / last) * (room.offsetHeight - stage.clientHeight));
  }));

  write();
  window.addEventListener('scroll', follow, { passive: true });
  // The address bar of a phone changes the height alone: nothing to write again
  window.addEventListener('resize', () => { if (stage.clientWidth !== width || !window.matchMedia('(pointer: coarse)').matches) write(); });
}
