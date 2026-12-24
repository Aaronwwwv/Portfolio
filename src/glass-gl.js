import gsap from 'gsap';
import { touch } from './device.js';
import { lenis } from './scroll.js';
import { shift, frameShape } from './frame.js';
import { road } from './road.js';
import { sky, readSky } from './sky.js';
import { bubbleDiscs } from './projects-bubbles.js';

// Real glass for the home cards. One WebGL canvas draws the whole background (the slow lava haze and fine contour
// lines) and, on top of it, each card as a thick slab of glass: the middle is perfectly clear and flat, the rounded
// bevel bends the light by the slope of a convex surface, splits it slightly by colour, and catches a rim light.
// Because the glass and the background are drawn in the same shader, the bevel truly bends what is behind it.
// The text of the cards stays in the page. Without WebGL, the CSS frame keeps working.
const frame = document.getElementById('frame');
const root = document.documentElement;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

const VERTEX = 'attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }';
// Pass 1, the aurora: costly noise, but soft, so it is computed on a small texture (about a third of the screen in
// each direction) and stretched with linear filtering. Pass 2 composes at screen resolution: it reads that texture,
// adds the glass slabs (which read it again, displaced), the grain and the rounded window of the home page.
const SCENE = `
precision highp float;
uniform vec2 uRes;
uniform vec2 uSmall;
uniform float uTime;
uniform vec2 uShift;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec4 uPair; // sky above and below the band, for the old choice then the new one: 0 auroras, 1 sunset
uniform vec4 uSky; // phase above the band, phase below, top of the band, px of softness
uniform vec3 uReveal; // opening circle of a new choice: centre, radius (below 0: none)
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i += 1) {
    v += a * noise(p);
    p = p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}

// The scene behind the glass: deep space with four auroral veils, blue and gold. Each veil runs mostly upright, its
// line bending slowly from top to bottom like a ribbon in thick liquid; inside it, faint vertical rays; it runs
// out of the top of the screen and fades toward the bottom.
vec3 auroras(vec2 p) {
  vec2 q = p / uRes.y * 0.85 + uShift * vec2(-0.02, -0.028);
  float t = uTime * 0.012;
  float span = uRes.x / uRes.y * 0.85;
  float wx = fbm(q * 1.1 + vec2(0.0, t));
  vec3 col = vec3(0.004, 0.006, 0.014);
  for (int k = 0; k < 4; k += 1) {
    float fk = float(k);
    vec3 tint = (k == 0 || k == 2) ? uC2 : uC1;
    float y = q.y;
    float base = (0.12 + 0.25 * fk) * span + 0.05 * sin(t * 3.0 + fk * 2.0);
    float cx = base + 0.34 * (fbm(vec2(y * 0.9 + t * 1.2 + fk * 5.0, fk * 2.3 + t * 0.4)) - 0.5) + 0.1 * (wx - 0.5);
    float dx = q.x - cx;
    float width = 0.05 + 0.07 * fbm(vec2(y * 1.3 - t, fk * 7.0));
    float ribbon = exp(-dx * dx / (width * width));
    float rays = 0.4 + 0.6 * fbm(vec2(dx * 16.0 + fk * 3.0, y * 0.6 - t * 2.0));
    rays = pow(rays, 1.8) * 2.0;
    float env = 1.0 - smoothstep(0.5, 0.98, y);
    env *= 0.45 + 0.55 * fbm(vec2(fk * 4.0, y * 1.6 + t));
    col += tint * ribbon * rays * env * mix(0.24, 0.36, smoothstep(0.6, 1.2, uRes.x / uRes.y)); // dimmer on a phone, where a ribbon is as wide as the text
  }
  col += uC2 * 0.03 * fbm(q * 0.7 + t);
  return col;
}

vec3 three(vec3 a, vec3 b, vec3 c, float f) { return f < 0.5 ? mix(a, b, f * 2.0) : mix(b, c, f * 2.0 - 1.0); }

// A blurred sunset. f: 0 golden, 0.5 red-orange, 1 the violet end of dusk. The sun sinks behind the horizon as f grows;
// long clouds drift slowly, lit from below on the side of the sun.
vec3 sunset(vec2 p, float f) {
  vec2 q = p / uRes.y + vec2(uShift.x, min(uShift.y, 1.6)) * vec2(-0.012, -0.02); // the horizon stays on screen
  float t = uTime * 0.008;
  float span = uRes.x / uRes.y;
  vec3 high = three(vec3(0.085, 0.065, 0.165), vec3(0.060, 0.035, 0.140), vec3(0.030, 0.020, 0.095), f);
  vec3 middle = three(vec3(0.400, 0.165, 0.120), vec3(0.330, 0.090, 0.170), vec3(0.170, 0.060, 0.260), f);
  vec3 low = three(vec3(0.690, 0.340, 0.105), vec3(0.620, 0.205, 0.125), vec3(0.330, 0.125, 0.370), f);
  vec3 light = three(vec3(1.000, 0.700, 0.300), vec3(1.000, 0.420, 0.220), vec3(0.720, 0.300, 0.560), f);
  float line = 0.74;
  float y = clamp(q.y / line, 0.0, 1.4);
  vec3 col = mix(high, middle, smoothstep(0.05, 0.62, y));
  col = mix(col, low, smoothstep(0.50, 1.0, y));
  // The sun: in clear sky above the cards at first, it goes down with the scroll and ends half under the horizon
  float wide = smoothstep(0.8, 1.2, span);
  vec2 sun = vec2(span * 0.80, mix(mix(0.585, 0.30, wide), line + 0.01, smoothstep(0.0, 0.95, f)));
  float size = mix(0.068, 0.094, wide) * mix(1.0, 1.25, f);
  float far = length(q - sun);
  col += light * exp(-far * far * 9.0) * mix(0.40, 0.16, f);
  col += light * exp(-far * 9.0) * mix(0.30, 0.16, f);
  vec2 c = vec2(q.x * 1.15 + t, q.y * 2.7);
  vec2 bend = vec2(fbm(c * 1.1 + 3.0), fbm(c * 1.1 + vec2(7.0, 1.0) - t));
  float cloud = fbm(c * 1.05 + bend * 1.3);
  float under = fbm(c * 1.05 + bend * 1.3 + vec2(0.10, 0.34)); // the same cloud a little toward the sun
  float disc = 1.0 - smoothstep(size * 0.90, size * 1.06, far);
  float body = smoothstep(0.36, 0.60, cloud) * smoothstep(-0.10, 0.22, q.y) * (1.0 - smoothstep(line - 0.02, line + 0.12, q.y));
  vec3 shade = mix(high * 1.35, middle * 0.62, smoothstep(0.1, 0.8, y));
  float lit = clamp((cloud - under) * 4.0 + 0.16, 0.0, 1.0);
  col = mix(col, shade + mix(low, light, 0.35) * lit * 0.75, body * 0.88 * (1.0 - 0.5 * exp(-far * far * 40.0)));
  // The disc stands in front of the haze; only thin wisps cross it. Pale at its crown, deeper at its foot.
  vec3 crown = three(vec3(1.00, 0.93, 0.66), vec3(1.00, 0.72, 0.42), vec3(1.00, 0.62, 0.66), f);
  vec3 foot = three(vec3(1.00, 0.66, 0.22), vec3(0.98, 0.36, 0.20), vec3(0.80, 0.26, 0.52), f);
  vec3 sunlight = mix(crown, foot, smoothstep(-size, size, q.y - sun.y));
  col = mix(col, sunlight, disc * (1.0 - 0.38 * body * smoothstep(-0.4, 0.9, (q.y - sun.y) / size)));
  col *= mix(0.60, 1.0, smoothstep(0.05, 0.62, q.x / span)); // the side away from the sun, where the text stands, is darker
  col *= mix(mix(0.36, 1.0, smoothstep(0.46, 0.60, q.y)), 1.0, wide); // on a phone the name fills the top of the sky
  // Under the horizon: dark land, a last glow along its edge
  float ground = smoothstep(line - 0.03, line + 0.16, q.y);
  col = mix(col, high * 0.42 + low * 0.10 * exp(-(q.y - line) * 9.0), ground);
  return col;
}

vec3 pick(float which, vec2 p, float f) { return which < 0.5 ? auroras(p) : sunset(p, f); }

vec3 scene(vec2 p) {
  vec2 pair = uPair.zw;
  if (uReveal.z >= 0.0 && distance(p, uReveal.xy) > uReveal.z) pair = uPair.xy;
  float below = pair.x == pair.y ? 0.0 : smoothstep(-uSky.w, uSky.w, p.y - uSky.z);
  vec3 col = vec3(0.0);
  if (below < 1.0) {
    // The sky above the band is pressed into what is left over it
    float room = clamp(uSky.z / uRes.y, 0.12, 1.0);
    vec2 pressed = pair.x == pair.y ? p : vec2(p.x, p.y * pow(1.0 / room, 0.8));
    col += pick(pair.x, pressed, uSky.x) * (1.0 - below);
  }
  if (below > 0.0) col += pick(pair.y, p, uSky.y) * below;
  if (uReveal.z >= 0.0) {
    float ring = exp(-pow((distance(p, uReveal.xy) - uReveal.z) / (uRes.y * 0.035), 2.0));
    col += vec3(0.9, 0.7, 0.5) * ring * 0.10;
  }
  return col;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x / uSmall.x * uRes.x, uRes.y - gl_FragCoord.y / uSmall.y * uRes.y);
  gl_FragColor = vec4(scene(p), 1.0);
}
`;
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform sampler2D uScene;
uniform vec4 uCard[12];
uniform vec3 uShape[12];
uniform float uAngle[12];
uniform int uCount; // slabs really on screen, packed first
uniform float uRatio;
uniform float uClock;
uniform vec2 uFrame; // inset and corner radius of the home window, device px

uniform float uFade[12];
uniform vec4 uRoad; // stage top, stage height, camera depth, strength (0: no road); CSS px
uniform vec4 uRoadEye; // horizon, eye height, focal length, camera x; CSS px
uniform vec2 uRoadForm; // half width, bend

float roadCentre(float z) { return uRoadForm.y * (170.0 * sin(z * 0.0011) + 90.0 * sin(z * 0.00053 + 1.0)); }

// The education road (road.js): each pixel under the horizon is cast onto the ground, then lit by where it falls
vec3 laidRoad(vec3 behind, vec2 p) {
  vec2 q = p / uRatio;
  float y = q.y - uRoad.x;
  float below = y - uRoadEye.x;
  if (below < 1.0 || y > uRoad.y) return behind;
  float d = uRoadEye.y * uRoadEye.z / below;
  float z = uRoad.z + d;
  float x = (q.x - uRes.x / uRatio * 0.5) * d / uRoadEye.z + uRoadEye.w;
  float u = (x - roadCentre(z)) / uRoadForm.x;
  float a = abs(u);
  if (a > 2.2) return behind;
  float fog = exp(-max(d - uRoadEye.z * 0.8, 0.0) / 2300.0) * smoothstep(0.0, 26.0, below);
  float foot = 1.0 - smoothstep(uRoad.y - 70.0, uRoad.y, y);
  float px = d / uRoadEye.z / uRoadForm.x; // one screen px, in road half widths
  // The surface hides the sky behind it: solid near the viewer, clearer and clearer into the distance
  float inside = 1.0 - smoothstep(1.0 - 1.5 * px, 1.0 + 1.5 * px, a);
  vec3 asphalt = vec3(0.020, 0.022, 0.034) + vec3(0.020, 0.026, 0.046) * (1.0 - a * a);
  vec3 c = mix(behind, asphalt, inside * clamp(pow(fog, 0.55) * 1.04, 0.0, 0.985) * foot);
  float edge = exp(-pow((a - 1.0) / (0.012 + 1.3 * px), 2.0)) + 0.22 * exp(-abs(a - 1.0) * 9.0);
  float slab = fract(z / 300.0);
  float dash = smoothstep(0.06, 0.12, slab) * (1.0 - smoothstep(0.48, 0.54, slab)) * exp(-pow(u / (0.016 + 1.3 * px), 2.0));
  return c + (vec3(0.86, 0.70, 0.42) * edge * 0.62 + vec3(0.92, 0.92, 1.0) * dash * 0.5) * fog * foot;
}

vec3 scene(vec2 p) {
  vec3 c = texture2D(uScene, vec2(p.x / uRes.x, 1.0 - p.y / uRes.y)).rgb;
  if (uRoad.w > 0.0) c = laidRoad(c, p);
  return c;
}
float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 base = scene(p);
  vec3 col = base;
  for (int i = 0; i < 12; i += 1) {
    if (i >= uCount) break;
    vec4 card = uCard[i];
    // Far from this slab: nothing to do (its shadow ends 60 px out, and a tilted one stays in its half diagonal)
    vec2 gone = p - card.xy - card.zw * 0.5;
    float reach = length(card.zw) * 0.5 + 62.0 * uRatio;
    if (dot(gone, gone) > reach * reach) continue;
    if (uShape[i].z < -0.5) {
      // Soap bubble: a clear sphere. What is behind is barely bent in the middle and pulled hard along the rim; a thin
      // film of soap paints rainbow bands that drift with time and gather at the rim (Fresnel); two window reflections.
      float br = card.z * 0.5;
      vec2 bl = p - (card.xy + vec2(br));
      float bd = length(bl) / br;
      if (bd > 1.08) continue;
      if (bd > 1.0) {
        float halo = 1.0 - (bd - 1.0) / 0.08;
        col *= 1.0 - 0.12 * halo * halo;
        continue;
      }
      float bz = sqrt(max(1.0 - bd * bd, 0.0));
      vec3 N = vec3(bl / br, bz);
      vec2 bend = N.xy * br * 0.22 * pow(1.0 - bz, 1.5);
      vec3 behind = vec3(scene(p - bend * 0.96).r, scene(p - bend).g, scene(p - bend * 1.05).b);
      float fres = pow(1.0 - bz, 2.2);
      float swirl = sin(N.x * 3.1 + uClock * 0.35) * 0.5 + sin(N.y * 4.3 - uClock * 0.27 + N.x * 2.0) * 0.5;
      float thick = 0.55 + 0.35 * N.y + 0.25 * swirl;
      vec3 film = 0.5 + 0.5 * cos(6.2831 * (thick * 2.2 + vec3(0.0, 0.33, 0.67)));
      vec3 bubble = behind * (0.96 + 0.04 * bz);
      bubble += (film - 0.5) * 0.16 * pow(1.0 - bz, 3.0) + vec3(0.06) * fres;
      bubble += vec3(1.0) * pow(max(dot(N, normalize(vec3(-0.45, -0.55, 0.7))), 0.0), 90.0) * 0.9;
      bubble += vec3(1.0) * pow(max(dot(N, normalize(vec3(0.5, 0.62, 0.6))), 0.0), 140.0) * 0.35;
      bubble += vec3(0.9, 0.95, 1.0) * smoothstep(0.86, 1.0, bd) * 0.12;
      float aa = smoothstep(1.0, 1.0 - 1.5 / br, bd);
      col = mix(col, bubble, aa);
      continue;
    }
    float uRadius = uShape[i].x;
    float uBevel = uShape[i].y;
    if (card.z < 2.0) continue;
    vec2 halfSize = card.zw * 0.5;
    vec2 c = card.xy + halfSize;
    float ca = cos(uAngle[i]);
    float sa = sin(uAngle[i]);
    vec2 offset = p - c;
    vec2 local = vec2(ca * offset.x + sa * offset.y, -sa * offset.x + ca * offset.y);
    float d = box(local, halfSize, uRadius);
    if (d > 60.0 * uRatio) continue;
    vec2 e = vec2(1.0, 0.0);
    vec2 n = normalize(vec2(box(local + e.xy, halfSize, uRadius) - box(local - e.xy, halfSize, uRadius), box(local + e.yx, halfSize, uRadius) - box(local - e.yx, halfSize, uRadius)) + 1e-5);
    n = vec2(ca * n.x - sa * n.y, sa * n.x + ca * n.y);
    if (d > 0.0) {
      // Soft shadow on the page under the slab
      float s = 1.0 - clamp(d / (60.0 * uRatio), 0.0, 1.0);
      col *= 1.0 - 0.16 * s * s * uFade[i];
      continue;
    }
    float t = clamp(-d / uBevel, 0.0, 1.0);
    float x = 1.0 - t;
    // Slope of a convex rim: nothing in the flat middle, steep at the very edge
    float slope = x / sqrt(max(1.0 - x * x, 0.04));
    float shift = min(slope, 2.6) * uBevel * 0.42;
    vec3 refracted = vec3(
      scene(p + n * shift * 0.88).r,
      scene(p + n * shift).g,
      scene(p + n * shift * 1.13).b);
    // Thickness: the glass darkens a touch toward its edge, and the lit rim catches light from the top left
    vec2 light = normalize(vec2(-0.55, -0.83));
    float rim = x * x * x;
    float lit = pow(max(dot(n, light), 0.0), 1.6) * rim;
    float away = pow(max(dot(n, -light), 0.0), 1.6) * rim;
    refracted *= 1.0 - uShape[i].z;
    refracted += vec3(1.0, 0.98, 0.94) * lit * 0.3;
    refracted -= vec3(0.025) * away;
    // A thin bright line just inside the rim, where real glass catches the light on its edge
    float line = 1.0 - smoothstep(0.6 * uRatio, 2.2 * uRatio, -d);
    // (no drawn rim line: the edge stays smooth)
    // A soft diagonal reflection across the face: it slides with the card's position on screen, so it moves when the card does
    vec2 face = local / max(halfSize, vec2(1.0));
    float sweep = dot(face, normalize(vec2(1.0, 0.55))) + (c.x / uRes.x - 0.5) * 0.9;
    float band = exp(-pow((sweep + 0.35) / 0.22, 2.0)) * 0.05 + exp(-pow((sweep + 0.05) / 0.05, 2.0)) * 0.025;
    refracted += vec3(1.0) * band * (1.0 - x * 0.5);
    
    float edge = smoothstep(-1.2 * uRatio, 0.0, d);
    col = mix(col, mix(refracted, col, edge * 0.55), uFade[i]);
  }
  // Film grain, fixed on the screen: it also hides banding in the dark blends
  col += (grain(gl_FragCoord.xy) - 0.5) * 0.035;
  // The home window: paper outside a rounded rectangle inset from the screen edges
  if (uFrame.x > 0.01) {
    float w = box(gl_FragCoord.xy - uRes * 0.5, uRes * 0.5 - uFrame.x, uFrame.y);
    col = mix(col, vec3(0.039, 0.035, 0.031), smoothstep(-1.0, 0.5, w));
  }
  gl_FragColor = vec4(col, 1.0);
}

`;

const hexToRgb = (value, fallback) => {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec((value || '').trim());
  if (!match) return fallback;
  let hex = match[1];
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  const n = parseInt(hex, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

let gl = null;
let program = null;
let sceneProgram = null;
let sceneTexture = null;
let sceneBuffer = null;
const sceneUniforms = {};
let skyFrame = 0;
let smallW = 2;
let smallH = 2;
let canvas = null;
let uniforms = {};
const steps = document.querySelectorAll('.exp-link');
let ratio = 1;
let laidWidth = 0;
let paintedPhase = -1;
let touchClock = 0; // s, the sky's own time on touch
let quality = 1; // lowered by watch() on slow devices
let lastFrame = -1;
let lastTime = 0;
let colours = [[0.79, 0.66, 0.42], [0.48, 0.36, 1], [0.21, 0.78, 0.75]];
const cardData = new Float32Array(48);
const shapeData = new Float32Array(36);
const angleData = new Float32Array(12);
const fadeData = new Float32Array(12);
let menu = null;
let cards = [];

function compile(type, source) {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
  return shader;
}

function readColours() {
  const style = getComputedStyle(root);
  colours = [
    hexToRgb(style.getPropertyValue('--blob-1'), colours[0]),
    hexToRgb(style.getPropertyValue('--blob-2'), colours[1]),
    hexToRgb(style.getPropertyValue('--blob-3'), colours[2]),
  ];
}

function resize() {
  if (!canvas) return;
  // On a phone the address bar slides in and out while scrolling: a change of height alone must not redraw the canvas at
  // a new size, so it is made as tall as the screen can get and kept
  if (touch && window.innerWidth === laidWidth) return;
  laidWidth = window.innerWidth;
  const tall = touch ? Math.max(window.innerHeight, window.screen.height) : window.innerHeight;
  const scale = (finePointer ? 0.8 : 0.75) * quality;
  ratio = touch ? 0.6 : Math.min(window.devicePixelRatio || 1, 2) * scale; // on touch it only holds a soft sky
  canvas.width = Math.max(2, Math.round(window.innerWidth * ratio));
  canvas.height = Math.max(2, Math.round(tall * ratio));
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${tall}px`;
  // The aurora texture: a third of the screen in CSS px, which is plenty for light this soft
  smallW = Math.max(16, Math.round(window.innerWidth / 3));
  smallH = Math.max(16, Math.round(window.innerHeight / 3));
  gl.bindTexture(gl.TEXTURE_2D, sceneTexture);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, smallW, smallH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneBuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, sceneTexture, 0);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
}

function visible() {
  const theme = root.dataset.theme;
  return !document.hidden && (!theme || theme === 'cointegration');
}

// Every glass slab of the page, read from the elements they belong to. Mouse version only: see device.js
function placeSlabs(inView) {
  if (inView(document.querySelector('.fan'))) {
    for (let i = 0; i < cards.length && i < 3; i += 1) {
      // A tilted card: its bounding box gives the centre, its layout size the slab, its matrix the angle
      const card = cards[i];
      const box = card.getBoundingClientRect();
      const w = card.offsetWidth;
      const h = card.offsetHeight;
      const matrix = /matrix\(([^,]+),\s*([^,]+)/.exec(getComputedStyle(card).transform);
      angleData[i] = matrix ? Math.atan2(parseFloat(matrix[2]), parseFloat(matrix[1])) : 0;
      cardData[i * 4] = (box.left + box.width / 2 - w / 2) * ratio;
      cardData[i * 4 + 1] = (box.top + box.height / 2 - h / 2) * ratio;
      cardData[i * 4 + 2] = w * ratio;
      cardData[i * 4 + 3] = h * ratio;
      shapeData[i * 3] = 26 * ratio;
      shapeData[i * 3 + 1] = 46 * ratio;
      shapeData[i * 3 + 2] = sky.to[0] === 1 ? 0.62 : 0; // against a sunset the cards take a smoked tint, for their text
    }
  }
  if (inView(document.getElementById('bubble-stage'))) {
    // The project bubbles: glass spheres, curved almost to the middle, slots 4 to 7
    const stageBox = document.getElementById('bubble-stage').getBoundingClientRect();
    for (let i = 0; i < bubbleDiscs.count; i += 1) {
      const x = stageBox.left + bubbleDiscs.data[i * 4];
      const y = stageBox.top + bubbleDiscs.data[i * 4 + 1];
      const r = bubbleDiscs.data[i * 4 + 2];
      const slot = 4 + i;
      cardData[slot * 4] = (x - r) * ratio;
      cardData[slot * 4 + 1] = (y - r) * ratio;
      cardData[slot * 4 + 2] = 2 * r * ratio;
      cardData[slot * 4 + 3] = 2 * r * ratio;
      shapeData[slot * 3] = r * ratio;
      shapeData[slot * 3 + 1] = r * ratio;
      shapeData[slot * 3 + 2] = -1; // a soap bubble, shaded apart
    }
  }
  // The degrees along the road take the slots of the bubbles, which are never on screen with them
  if (road.on && road.visible && cardData[18] === 0) {
    for (let i = 0; i < 3; i += 1) {
      const slab = road.slabs[i];
      if (slab.a <= 0.01) continue;
      const slot = 4 + i;
      cardData[slot * 4] = slab.x * ratio;
      cardData[slot * 4 + 1] = slab.y * ratio;
      cardData[slot * 4 + 2] = slab.w * ratio;
      cardData[slot * 4 + 3] = slab.h * ratio;
      shapeData[slot * 3] = 24 * slab.s * ratio;
      shapeData[slot * 3 + 1] = 40 * slab.s * ratio;
      shapeData[slot * 3 + 2] = road.bend < 1 || sky.to[0] === 1 ? 0.55 : 0.12; // on a phone the road runs behind the text
      fadeData[slot] = slab.a;
    }
  }
  // The experience cards of the long page: the same thick glass as the home cards, slots 8 to 10
  for (let i = 0; i < steps.length && i < 3; i += 1) {
    const box = steps[i].getBoundingClientRect();
    if (box.bottom < -60 || box.top > window.innerHeight + 60 || box.width < 4) continue;
    const slot = 8 + i;
    cardData[slot * 4] = box.left * ratio;
    cardData[slot * 4 + 1] = box.top * ratio;
    cardData[slot * 4 + 2] = box.width * ratio;
    cardData[slot * 4 + 3] = box.height * ratio;
    shapeData[slot * 3] = 20 * ratio;
    shapeData[slot * 3 + 1] = 32 * ratio;
    shapeData[slot * 3 + 2] = sky.to[0] === 1 ? 0.66 : 0; // the sun can pass right behind them
  }
}

export function draw() {
  if (!gl || !visible()) return;
  const frameId = gsap.ticker.frame;
  if (frameId === lastFrame) return;
  lastFrame = frameId;
  cardData.fill(0);
  shapeData.fill(0);
  angleData.fill(0);
  fadeData.fill(1);
  const inView = (element) => { if (!element || !element.offsetWidth) return false; const r = element.getBoundingClientRect(); return r.bottom > -80 && r.top < window.innerHeight + 80; };
  if (!touch) placeSlabs(inView);
  if (menu) {
    // The menu pill: same glass, a thinner bevel, a little darker inside so its labels stay readable
    const box = menu.getBoundingClientRect();
    cardData[12] = box.left * ratio;
    cardData[13] = box.top * ratio;
    cardData[14] = box.width * ratio;
    cardData[15] = box.height * ratio;
    shapeData[9] = (box.height / 2) * ratio;
    shapeData[10] = Math.min(20, box.height * 0.36) * ratio;
    shapeData[11] = 0.0;
  }
  // The sky moves slowly: on touch screens it is redrawn every other frame, except while the band wipes it or a new one opens
  const { from, to, reveal, border } = sky;
  const wiping = reveal.r >= 0 || (to[0] !== to[1] && border > -80 && border < window.innerHeight + 80) || from !== to;
  skyFrame += 1;
  if (touch) {
    // While the finger moves the page the sky holds still and leaves the phone to the scroll; its clock stops with it, so
    // it goes on from where it was. Only a sun on its way down, or a sky being replaced, is still followed.
    readSky();
    const sinking = sky.to[0] === 1 && Math.abs(sky.phase - paintedPhase) > 0.004;
    if (lenis.isScrolling && !wiping && !sinking) return;
    if (!wiping && !sinking && skyFrame % 2) return; // a slow sky needs no more than every other frame
    paintedPhase = sky.phase;
    touchClock += Math.min(0.05, gsap.ticker.deltaRatio(60) / 30);
  }
  const paintSky = touch || finePointer || reducedMotion || wiping || skyFrame % 2 === 0;
  // Pass 1: the sky into the small texture
  if (paintSky) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, sceneBuffer);
  gl.viewport(0, 0, smallW, smallH);
  gl.useProgram(sceneProgram);
  gl.uniform2f(sceneUniforms.uRes, canvas.width, canvas.height);
  gl.uniform2f(sceneUniforms.uSmall, smallW, smallH);
  gl.uniform1f(sceneUniforms.uTime, touch ? touchClock : gsap.ticker.time);
  gl.uniform2f(sceneUniforms.uShift, shift.x, shift.y);
  gl.uniform3fv(sceneUniforms.uC1, colours[0]);
  gl.uniform3fv(sceneUniforms.uC2, colours[1]);
  gl.uniform3fv(sceneUniforms.uC3, colours[2]);
  readSky();
  gl.uniform4f(sceneUniforms.uPair, sky.from[0], sky.from[1], sky.to[0], sky.to[1]);
  gl.uniform4f(sceneUniforms.uSky, sky.phase, sky.phaseBelow, sky.border * ratio, (touch ? 150 : 26) * ratio); // on touch the edge is soft: a late frame cannot show
  gl.uniform3f(sceneUniforms.uReveal, sky.reveal.x * ratio, sky.reveal.y * ratio, sky.reveal.r < 0 ? -1 : sky.reveal.r * ratio);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Pass 2: compose on screen
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.useProgram(program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, sceneTexture);
  gl.uniform1i(uniforms.uScene, 0);
  gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
  gl.uniform2f(uniforms.uFrame, frameShape.inset * ratio, frameShape.radius * ratio);
  // Pack the slabs in use at the front, in order, so an empty screen costs nothing per pixel
  let count = 0;
  for (let i = 0; i < 12; i += 1) {
    if (cardData[i * 4 + 2] < 2 || fadeData[i] <= 0.01) continue;
    if (count !== i) {
      for (let k = 0; k < 4; k += 1) cardData[count * 4 + k] = cardData[i * 4 + k];
      for (let k = 0; k < 3; k += 1) shapeData[count * 3 + k] = shapeData[i * 3 + k];
      angleData[count] = angleData[i];
      fadeData[count] = fadeData[i];
    }
    count += 1;
  }
  gl.uniform1i(uniforms.uCount, count);
  gl.uniform4fv(uniforms.uCard, cardData);
  gl.uniform1f(uniforms.uClock, gsap.ticker.time);
  gl.uniform3fv(uniforms.uShape, shapeData);
  gl.uniform1fv(uniforms.uAngle, angleData);
  gl.uniform1fv(uniforms.uFade, fadeData);
  gl.uniform4f(uniforms.uRoad, road.top, road.height, road.camera, !touch && road.on && road.visible ? 1 : 0);
  gl.uniform4f(uniforms.uRoadEye, road.horizon, road.eye, road.focal, road.cameraX);
  gl.uniform2f(uniforms.uRoadForm, road.half, road.bend);
  gl.uniform1f(uniforms.uRatio, ratio);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

// A device that cannot keep up gets a slightly coarser glass instead of a jerky scroll: when images take more than 26 ms
// on average for about a second, the canvas is drawn at a lower resolution, in two steps at most. It never goes back up,
// so the picture does not flicker between two sizes.
const STEPS = [1, 0.8, 0.64];
const SLOW = 26; // ms
let step = 0;
let average = 16;
let slowFrames = 0;

function watch(deltaTime) {
  if (touch) return;
  if (step === STEPS.length - 1 || deltaTime > 250) return; // a long gap is a hidden tab, not a slow device
  average += (deltaTime - average) * 0.08;
  slowFrames = average > SLOW ? slowFrames + 1 : 0;
  if (slowFrames < 40) return;
  step += 1;
  quality = STEPS[step];
  average = 16;
  slowFrames = 0;
  resize();
}

function tick(time, deltaTime) {
  if (visible()) watch(deltaTime);
  draw();
}


function init() {
  if (!frame) return;
  try {
    canvas = document.createElement('canvas');
    canvas.className = 'gl';
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('no webgl');
    const link = (fragment) => {
      const made = gl.createProgram();
      gl.attachShader(made, compile(gl.VERTEX_SHADER, VERTEX));
      gl.attachShader(made, compile(gl.FRAGMENT_SHADER, fragment));
      gl.bindAttribLocation(made, 0, 'a');
      gl.linkProgram(made);
      if (!gl.getProgramParameter(made, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(made));
      return made;
    };
    sceneProgram = link(SCENE);
    program = link(FRAGMENT);
    sceneTexture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, sceneTexture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    sceneBuffer = gl.createFramebuffer();
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uSmall', 'uTime', 'uShift', 'uC1', 'uC2', 'uC3', 'uPair', 'uSky', 'uReveal'].forEach((name) => {
      sceneUniforms[name] = gl.getUniformLocation(sceneProgram, name);
    });
    ['uRes', 'uScene', 'uCount', 'uCard', 'uShape', 'uAngle', 'uRatio', 'uFrame', 'uClock', 'uFade', 'uRoad', 'uRoadEye', 'uRoadForm'].forEach((name) => {
      uniforms[name] = gl.getUniformLocation(program, name);
    });
  } catch (error) {
    console.warn('glass-gl:', error.message);
    gl = null;
    return; // the CSS frame stays
  }
  frame.insertBefore(canvas, frame.firstChild);
  cards = [...document.querySelectorAll('.fan-card')];
  menu = null; // the menu is CSS glass with the SVG lens, the same on every page
  cards.forEach((card) => { card.style.backdropFilter = ''; card.style.webkitBackdropFilter = ''; });
  root.classList.add('gl-on');
  readColours();
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('section:change', () => { readColours(); draw(); });
  window.addEventListener('sky:change', () => requestAnimationFrame(draw));
  if (reducedMotion) {
    window.addEventListener('scroll', () => requestAnimationFrame(draw), { passive: true });
    draw();
    window.addEventListener('section:change', () => requestAnimationFrame(draw));
  } else {
    gsap.ticker.add(tick);
  }
}

init();
