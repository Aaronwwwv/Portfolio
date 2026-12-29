// One small line drawing per page, about what the page says. Decorative: no figure is given here that the text does not
// give. Drawn with the theme's gold; the movement is CSS and SMIL, stopped off screen by site.js.
const wave = (amplitude, y, phase = 0) => {
  let path = '';
  for (let x = -400; x <= 800; x += 10) {
    const a = (x / 400) * Math.PI * 2;
    const v = y + 34 * Math.sin(a) + 14 * Math.sin(a * 3 + 1) + amplitude * Math.sin(a * 2 + phase);
    path += `${path ? 'L' : 'M'}${x} ${v.toFixed(1)}`;
  }
  return path;
};
const parabola = Array.from({ length: 41 }, (_, i) => { const x = 60 + i * 7; return `${i ? 'L' : 'M'}${x} ${(330 - 230 * (1 - ((x - 200) / 140) ** 2)).toFixed(1)}`; }).join('');
const crash = 'M20 320 C70 316 90 300 118 262 S150 90 176 84 S204 150 214 128 S236 214 250 236 S290 300 318 308 S360 322 382 324';
const node = (x, y, i) => `<g class="key key-${i}"><circle cx="${x}" cy="${y}" r="38" class="soft"/><circle cx="${x}" cy="${y}" r="38"/><circle cx="${x}" cy="${y - 6}" r="9"/><path d="M${x} ${y + 3}v17m0-7h8"/></g>`;
const ring = (r, share, i, label) => `<circle cx="200" cy="200" r="${r}" class="faint"/><circle cx="200" cy="200" r="${r}" class="ring" pathLength="100" style="--share: ${share}; --d: ${i * 0.35}s" transform="rotate(-90 200 200)"/><text x="192" y="${200 - r + 5}" text-anchor="end">${label}</text>`;

const DRAWINGS = {
  rugtraak: `<path d="M20 110H382" class="dash"/><path d="M20 270H382" class="dash"/><path d="${crash}" class="faint"/><path d="${crash}" class="draw" pathLength="100"/><circle r="7" class="full"><animateMotion dur="9s" repeatCount="indefinite" calcMode="linear" path="${crash}"/></circle>`,
  cointegration: `<clipPath id="pane"><rect x="20" y="40" width="360" height="320" rx="20"/></clipPath><g clip-path="url(#pane)"><g class="slide"><path d="${wave(20, 180)}"/><path d="${wave(-22, 214, 0.6)}" class="second"/></g></g><path d="M20 200H380" class="dash"/>`,
  sqkeys: `<path d="M200 200L200 104M200 200L112 270M200 200L288 270" class="dash"/>${node(200, 72, 0)}${node(88, 288, 1)}${node(312, 288, 2)}<circle cx="200" cy="200" r="30" class="seal"/><path d="M187 201l9 9 18-20" class="seal"/>`,
  admp: `<path d="M50 340H350" class="faint"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${62 + i * 58}" y="80" width="38" height="260" class="load load-${i}"/>`).join('')}`,
  mercor: [0, 1, 2, 3, 4].map((i) => `<g class="case" style="--d: ${i * 1.1}s"><path d="M50 ${80 + i * 60}H${[270, 230, 285, 215, 255][i]}" class="faint"/><path d="M50 ${80 + i * 60}H${[270, 230, 285, 215, 255][i]}" class="line" pathLength="100"/><path d="${i === 1 || i === 3 ? `M322 ${70 + i * 60}l20 20m0-20l-20 20` : `M320 ${80 + i * 60}l9 10 18-21`}" class="mark"/></g>`).join(''),
  auxiga: `<circle cx="200" cy="170" r="120" class="faint"/>${Array.from({ length: 12 }, (_, i) => `<path d="M200 58v${i % 3 ? 8 : 16}" transform="rotate(${i * 30} 200 170)"/>`).join('')}<circle cx="200" cy="170" r="96" class="sweep" pathLength="100" transform="rotate(-90 200 170)"/><path d="M200 170V88" class="hand"/><circle cx="200" cy="170" r="6" class="full"/><rect x="140" y="326" width="120" height="44" rx="22" class="press"/><circle cx="200" cy="348" r="7" class="full press"/>`,
  tutorat: `<path d="M30 330H372M200 372V40" class="faint"/><path d="${parabola}"/><g><path d="M-74 0H74" class="second"/><circle r="6" class="full"/><animateMotion dur="11s" repeatCount="indefinite" rotate="auto" keyPoints="0.12;0.88;0.12" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.45 0 0.55 1;0.45 0 0.55 1" path="${parabola}"/></g>`,
  kasetsart: `<circle cx="200" cy="200" r="150" class="faint"/><path d="M50 200H350M72 125H328M72 275H328" class="faint"/>${[0, 1, 2].map((i) => `<ellipse cx="200" cy="200" rx="150" ry="150" class="faint"><animate attributeName="rx" values="150;0;150" dur="24s" begin="${-i * 4}s" repeatCount="indefinite"/></ellipse>`).join('')}<path id="flight" d="M120 128C190 60 290 110 292 224" class="dash"/><circle cx="120" cy="128" r="6" class="full"/><circle cx="292" cy="224" r="6" class="full"/><circle r="5" class="full"><animateMotion dur="7s" repeatCount="indefinite" calcMode="spline" keyTimes="0;1" keySplines="0.45 0 0.4 1"><mpath href="#flight"/></animateMotion></circle><text x="108" y="114" text-anchor="end">Paris</text><text x="282" y="252" text-anchor="middle">Bangkok</text>`,
  esilv: `<path d="M20 90C150 90 150 200 230 200H380" class="faint"/><path d="M20 310C150 310 150 200 230 200H380" class="faint"/><path d="M20 90C150 90 150 200 230 200H380" class="flow"/><path d="M20 310C150 310 150 200 230 200H380" class="flow second"/><circle cx="230" cy="200" r="9" class="full"/><text x="22" y="74">Ingénieur</text><text x="22" y="340">Manager</text>`,
  bac: `${ring(150, 100, 0, '20')}${ring(114, 95, 1, '19')}${ring(78, 92.5, 2, '18,5')}`,
};
export const drawing = (slug) => `<svg class="drawing drawing-${slug}" viewBox="0 0 400 400" aria-hidden="true">${DRAWINGS[slug]}</svg>`;
