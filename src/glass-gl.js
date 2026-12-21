import gsap from 'gsap';
import { shift } from './frame.js';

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
const FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uShift;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec4 uCard[4];
uniform vec3 uShape[4];
uniform float uAngle[4]; // tilt of each slab, radians, clockwise on screen // corner radius, bevel width, darkening inside (keeps labels legible)
uniform float uRatio;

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
// line bending slowly from top to bottom like a ribbon in thick liquid; inside it, faint vertical rays; it thins and
// fades toward the top and the bottom so no veil has a hard end.
vec3 scene(vec2 p) {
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
    float env = smoothstep(-0.05, 0.3, y) * (1.0 - smoothstep(0.55, 0.95, y));
    env *= 0.45 + 0.55 * fbm(vec2(fk * 4.0, y * 1.6 + t));
    col += tint * ribbon * rays * env * 0.36;
  }
  col += uC2 * 0.03 * fbm(q * 0.7 + t);
  return col;
}

float box(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  vec3 base = scene(p);
  vec3 col = base;
  for (int i = 0; i < 4; i += 1) {
    vec4 card = uCard[i];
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
      col *= 1.0 - 0.28 * s * s;
      continue;
    }
    float t = clamp(-d / uBevel, 0.0, 1.0);
    float x = 1.0 - t;
    // Slope of a convex rim: nothing in the flat middle, steep at the very edge
    float slope = x / sqrt(max(1.0 - x * x, 0.04));
    float shift = min(slope, 2.6) * uBevel * 0.42;
    vec3 refracted = vec3(
      scene(p + n * shift * 0.94).r,
      scene(p + n * shift).g,
      scene(p + n * shift * 1.06).b);
    // Thickness: the glass darkens a touch toward its edge, and the lit rim catches light from the top left
    vec2 light = normalize(vec2(-0.55, -0.83));
    float rim = x * x * x;
    float lit = pow(max(dot(n, light), 0.0), 1.6) * rim;
    float away = pow(max(dot(n, -light), 0.0), 1.6) * rim;
    refracted *= (1.0 - 0.22 * x * x) * (1.0 - uShape[i].z);
    refracted += vec3(1.0, 0.98, 0.94) * lit * 0.5;
    refracted -= vec3(0.025) * away;
    
    float edge = smoothstep(-1.2 * uRatio, 0.0, d);
    col = mix(refracted, col, edge * 0.55);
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
let canvas = null;
let uniforms = {};
let ratio = 1;
let lastFrame = -1;
let lastTime = 0;
let colours = [[0.79, 0.66, 0.42], [0.48, 0.36, 1], [0.21, 0.78, 0.75]];
const cardData = new Float32Array(16);
const shapeData = new Float32Array(12);
const angleData = new Float32Array(4);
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
  const scale = finePointer ? 0.8 : 0.7;
  ratio = Math.min(window.devicePixelRatio || 1, 2) * scale;
  canvas.width = Math.max(2, Math.round(window.innerWidth * ratio));
  canvas.height = Math.max(2, Math.round(window.innerHeight * ratio));
  canvas.style.width = `${window.innerWidth}px`;
  canvas.style.height = `${window.innerHeight}px`;
  gl.viewport(0, 0, canvas.width, canvas.height);
}

function visible() {
  const theme = root.dataset.theme;
  return !document.hidden && (!theme || theme === 'cointegration');
}

export function draw() {
  if (!gl || !visible()) return;
  const frameId = gsap.ticker.frame;
  if (frameId === lastFrame) return;
  lastFrame = frameId;
  cardData.fill(0);
  angleData.fill(0);
  if (root.dataset.page === 'accueil') {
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
      shapeData[i * 3 + 2] = 0;
    }
  }
  if (menu) {
    // The menu pill: same glass, a thinner bevel, a little darker inside so its labels stay readable
    const box = menu.getBoundingClientRect();
    cardData[12] = box.left * ratio;
    cardData[13] = box.top * ratio;
    cardData[14] = box.width * ratio;
    cardData[15] = box.height * ratio;
    shapeData[9] = (box.height / 2) * ratio;
    shapeData[10] = Math.min(20, box.height * 0.36) * ratio;
    shapeData[11] = 0.42;
  }
  gl.uniform1f(uniforms.uTime, gsap.ticker.time);
  gl.uniform2f(uniforms.uRes, canvas.width, canvas.height);
  gl.uniform2f(uniforms.uShift, shift.x, shift.y);
  gl.uniform3fv(uniforms.uC1, colours[0]);
  gl.uniform3fv(uniforms.uC2, colours[1]);
  gl.uniform3fv(uniforms.uC3, colours[2]);
  gl.uniform4fv(uniforms.uCard, cardData);
  gl.uniform3fv(uniforms.uShape, shapeData);
  gl.uniform1fv(uniforms.uAngle, angleData);
  gl.uniform1f(uniforms.uRatio, ratio);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}

function tick(time) {
  // Touch screens draw at about 30 images a second: the haze is slow, and the battery matters
  if (!finePointer && time - lastTime < 0.033) return;
  lastTime = time;
  draw();
}

function init() {
  if (!frame) return;
  try {
    canvas = document.createElement('canvas');
    canvas.className = 'gl';
    gl = canvas.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) throw new Error('no webgl');
    program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const attribute = gl.getAttribLocation(program, 'a');
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute, 2, gl.FLOAT, false, 0, 0);
    ['uRes', 'uTime', 'uShift', 'uC1', 'uC2', 'uC3', 'uCard', 'uShape', 'uAngle', 'uRatio'].forEach((name) => {
      uniforms[name] = gl.getUniformLocation(program, name);
    });
  } catch (error) {
    console.warn('glass-gl:', error.message);
    gl = null;
    return; // the CSS frame stays
  }
  frame.insertBefore(canvas, frame.firstChild);
  cards = [...document.querySelectorAll('.fan-card')];
  menu = document.getElementById('gmenu');
  cards.forEach((card) => { card.style.backdropFilter = ''; card.style.webkitBackdropFilter = ''; });
  root.classList.add('gl-on');
  readColours();
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('section:change', () => { readColours(); draw(); });
  if (reducedMotion) {
    draw();
    window.addEventListener('section:change', () => requestAnimationFrame(draw));
  } else {
    gsap.ticker.add(tick);
  }
}

init();
