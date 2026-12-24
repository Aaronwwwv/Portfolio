import gsap from 'gsap';
import { shift } from './frame.js';
import { lenis } from './scroll.js';
import { touch } from './device.js';

// Education as a road. The section holds the screen while the scroll drives a camera along a winding road: each degree
// is a slab standing on the roadside, small and out of focus in the distance, sharp and full size when the camera
// reaches it, then gone past the viewer. At the end the avatar lies on the road.
// The slabs are ordinary text projected with one pinhole camera; glass-gl.js draws the road with the same camera and
// the slabs as glass, so the glass bends the road behind it. Nothing is computed unless the scroll or the pointer moved.
// On touch the same path is handed to the browser as a scroll-driven animation: it plays on the scrolling thread, with
// the finger, and the road is an element of the stage. Browsers without scroll timelines, and reduced motion: a plain list.
const root = document.getElementById('road');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FOCAL = 900; // px, distance at which a slab has its natural size
const GAP = 1500; // px between two stops
const START = -0.5; // where the camera starts, in stops: the first slab is still ahead
const DWELL = 0.8; // how much the camera slows down at each stop, 0 to 1

// Read by glass-gl.js. All lengths in CSS px; slab: x, y (top left on screen), width, height, scale, alpha
export const road = {
  on: false, visible: false, top: 0, height: 0, camera: 0, cameraX: 0, horizon: 0, eye: 0, focal: FOCAL, half: 230, bend: 1,
  slabs: [0, 1, 2].map(() => ({ x: 0, y: 0, w: 0, h: 0, s: 1, a: 0 })),
};

// Centre line of the road at depth z; the shader holds the same formula
const centre = (z) => road.bend * (170 * Math.sin(z * 0.0011) + 90 * Math.sin(z * 0.00053 + 1));

const timelines = 'ViewTimeline' in window;
if (root && !reducedMotion && (!touch || timelines)) {
  root.classList.add('on');
  road.on = true;
  const stage = root.querySelector('.road-stage');
  const avatar = root.querySelector('.road-avatar');
  const stops = [...root.querySelectorAll('.entry'), avatar].map((element, index) => ({ element, index, w: 0, h: 0, side: 0 }));
  const last = stops.length - 1;
  // The band over the road names the three stops: it shows which one is in reach and takes the camera to the others
  const names = [...root.querySelectorAll('.stops button')];
  let reached = -1;
  names.forEach((name, index) => name.addEventListener('click', () => {
    const travel = root.offsetHeight - stage.clientHeight;
    lenis.scrollTo(root.getBoundingClientRect().top + window.scrollY + ((index - START) / (last - START)) * travel, { duration: 1.4 });
  }));
  let held = false;
  // Touch only: the road itself, an element of the stage
  const GROUND = 4; // the strip is painted four times smaller than the ground it covers
  let floor = null;
  if (touch) {
    floor = document.createElement('div');
    floor.className = 'road-floor';
    floor.setAttribute('aria-hidden', 'true');
    floor.innerHTML = '<i></i>';
    stage.prepend(floor);
  }
  let screenW = 0;
  let screenH = 0;
  let lastTop = NaN;
  let lastShift = NaN;
  let dirty = true;

  const measure = () => {
    screenW = stage.clientWidth;
    screenH = stage.clientHeight;
    const narrow = screenW < 760;
    road.half = narrow ? 150 : 230;
    road.bend = touch ? 0 : narrow ? 0.5 : 1; // a straight strip on touch
    road.horizon = screenH * 0.4;
    road.eye = screenH * (narrow ? 0.42 : 0.41);
    stops.forEach((stop) => {
      stop.w = stop.element.offsetWidth;
      stop.h = stop.element.offsetHeight;
      stop.side = stop.index === last || narrow || touch ? 0 : (stop.index % 2 ? 1 : -1) * Math.min(430, screenW * 0.3);
    });
    dirty = true;
    if (touch) film();
  };

  const cameraAt = (progress) => {
    const t = START + progress * (last - START);
    const whole = Math.floor(t);
    const part = t - whole;
    return (whole + part - (DWELL * Math.sin(part * Math.PI * 2)) / (Math.PI * 2)) * GAP;
  };

  // Where the camera sees one stop: foot of the slab on screen, scale, opacity
  const seen = { x: 0, y: 0, s: 1, alpha: 0, ratio: 1 };
  const pose = ({ index, w, side }, camera, cameraX) => {
    const z = FOCAL + index * GAP;
    const d = z - camera;
    const ratio = d / FOCAL;
    const far = Math.min(1, Math.max(0, ((road.bend < 1 ? 2.5 : 4.1) - ratio) / (road.bend < 1 ? 0.8 : 1.7)));
    const near = Math.min(1, Math.max(0, (ratio - 0.62) / 0.24));
    const s = FOCAL / Math.max(d, 1);
    let x = screenW / 2 + (centre(z) + side - cameraX) * s;
    // At reading distance a slab never leaves the screen
    if (ratio > 0.8 && ratio < 1.6) x = Math.min(screenW - (w * s) / 2 - 24, Math.max((w * s) / 2 + 24, x));
    seen.x = x;
    seen.y = road.horizon + road.eye * s;
    seen.s = s;
    seen.alpha = Math.min(far, near);
    seen.ratio = ratio;
    return seen;
  };

  // Touch: the whole journey written once as keyframes tied to the scroll of the section
  const SAMPLES = 120;
  let films = [];
  const film = () => {
    films.forEach((animation) => animation.cancel());
    films = [];
    if (!screenW) return;
    const timeline = new ViewTimeline({ subject: root, axis: 'block' });
    const timing = { fill: 'both', easing: 'linear', timeline, rangeStart: 'contain 0%', rangeEnd: 'contain 100%' };
    stops.forEach((stop) => {
      const frames = [];
      for (let k = 0; k <= SAMPLES; k += 1) {
        const camera = cameraAt(k / SAMPLES);
        const { x, y, s, alpha } = pose(stop, camera, centre(camera + FOCAL));
        // Past the viewer the scale runs away: held, since the slab is already clear
        const held = Math.min(s, 1.8);
        frames.push({ opacity: alpha.toFixed(3), transform: `translate3d(${(Math.min(Math.max(x, -screenW), 2 * screenW) - stop.w / 2).toFixed(1)}px, ${(Math.min(y, screenH * 1.6) - stop.h).toFixed(1)}px, 0) scale(${held.toFixed(4)})` });
      }
      stop.element.style.visibility = 'visible';
      stop.element.style.zIndex = String(10 - stop.index);
      films.push(stop.element.animate(frames, timing));
    });
    // The road: a strip lying on the ground, pulled toward the viewer by the same camera
    const strip = floor.firstElementChild;
    floor.style.setProperty('--horizon', `${road.horizon}px`);
    floor.style.setProperty('--eye', `${road.eye}px`);
    const steps = [];
    for (let k = 0; k <= SAMPLES; k += 1) steps.push({ transform: `rotateX(90deg) translate3d(-50%, ${cameraAt(k / SAMPLES).toFixed(1)}px, 0) scale(${GROUND})` });
    films.push(strip.animate(steps, timing));
  };

  const update = () => {
    const box = root.getBoundingClientRect();
    road.visible = box.width > 0 && box.bottom > 0 && box.top < window.innerHeight;
    // While the band is at the top of the screen it replaces the fade that softens the text leaving there
    const pinned = road.visible && box.top < 60 && box.bottom > 90;
    if (pinned !== held) { held = pinned; document.documentElement.classList.toggle('road-in', pinned); }
    if (!road.visible) return;
    if (!dirty && Math.abs(box.top - lastTop) < 0.3 && Math.abs(shift.x - lastShift) < 0.001) return;
    if (stage.clientHeight !== screenH || stage.clientWidth !== screenW) measure();
    dirty = false;
    lastTop = box.top;
    lastShift = shift.x;

    const travel = Math.max(1, box.height - screenH);
    const progress = Math.min(1, Math.max(0, -box.top / travel));
    const t = START + progress * (last - START);
    const now = Math.min(names.length - 1, Math.max(0, Math.round(t)));
    if (now !== reached) {
      reached = now;
      names.forEach((name, index) => { if (index === now) name.setAttribute('aria-current', 'step'); else name.removeAttribute('aria-current'); });
    }
    road.camera = cameraAt(progress);
    if (touch) {
      // Only the slab in reach takes a tap
      stops.forEach((stop) => { const { ratio } = pose(stop, road.camera, centre(road.camera + FOCAL)); stop.element.style.pointerEvents = ratio > 0.8 && ratio < 1.5 ? 'auto' : 'none'; });
      return;
    }
    road.cameraX = centre(road.camera + FOCAL) + shift.x * 46;
    road.top = stage.getBoundingClientRect().top;
    road.height = screenH;

    for (let i = 0; i < stops.length; i += 1) {
      const { element, w, h } = stops[i];
      const { x, y, s, alpha, ratio } = pose(stops[i], road.camera, road.cameraX);
      const { style } = element;
      if (alpha <= 0.01) {
        style.visibility = 'hidden';
      } else {
        style.visibility = 'visible';
        style.pointerEvents = ratio > 0.8 && ratio < 1.5 ? 'auto' : 'none'; // only the slab in reach can be opened
        style.opacity = alpha.toFixed(3);
        style.transform = `translate3d(${(x - w / 2).toFixed(1)}px, ${(y - h).toFixed(1)}px, 0) scale(${s.toFixed(4)})`;
        style.zIndex = String(10 - i);
      }
      if (i < 3) {
        const slab = road.slabs[i];
        slab.a = alpha;
        slab.s = s;
        slab.w = w * s;
        slab.h = h * s;
        slab.x = x - slab.w / 2;
        slab.y = road.top + y - slab.h;
      }
    }
  };

  // A photo that cannot load leaves its slab as text only
  root.querySelectorAll('.entry-photo').forEach((photo) => photo.addEventListener('error', () => { photo.remove(); measure(); }));

  measure();
  gsap.ticker.add(update, false, true); // before the glass is drawn
  window.addEventListener('resize', measure);
  window.addEventListener('section:change', () => requestAnimationFrame(measure));
  document.fonts?.ready.then(measure);
}
