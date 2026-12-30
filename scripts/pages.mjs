// Builds the site from content/site.html, the only place where its texts are written: the home page and one page per
// project, job and degree. Vite then bundles them. Run by vite.config.js.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'node-html-parser';
import { drawing } from './drawings.mjs';

const source = parse(readFileSync('content/site.html', 'utf8'), { comment: false });
const text = (node) => node.text.replace(/\s+/g, ' ').trim();

// Old addresses, still in circulation: #projets/rugtraak and #parcours/esilv now have a page of their own
const REDIRECT = "<script>{const m=location.hash.match(/^#(?:projets|parcours)\\/([a-z]+)$/);if(m)location.replace('/'+m[1]+'/')}</script>";
const LOGOS = { mercor: 'mercor.png', auxiga: 'auxiga-badge.png', tutorat: 'aarontutorat-badge.png' };
const EMPLOYER = { mercor: 'Mercor', auxiga: 'Auxiga', tutorat: 'Indépendant' };
const FACT = { admp: 'Allouer un portefeuille de matières premières et comparer les stratégies, frais déduits' };

// The city: the film when it is there, a photograph otherwise
const film = existsSync('public/video/ville.mp4');
const CITY = {
  image: film ? '/video/ville.webp' : 'https://commons.wikimedia.org/wiki/Special:FilePath/20211213%20170421%20Manhattan%20at%20December%20Dusk.jpg?width=1920',
  credit: film
    ? '<a href="https://commons.wikimedia.org/wiki/File:Aerial_views_of_Downtown_Manhattan,_New_York_City,_USA_at_night_including_Battery_Park,_Freedom_Tower,_Wall_Street,_The_Oculus,_West_Side_Highway_and_Hudson_River.webm" target="_blank" rel="noopener">Manhattan, extrait : the Dronalist, CC BY 3.0</a>'
    : '<a href="https://commons.wikimedia.org/wiki/File:20211213_170421_Manhattan_at_December_Dusk.jpg" target="_blank" rel="noopener">Manhattan : Roamm999, CC BY-SA 4.0</a>',
};
const city = `<div class="city" aria-hidden="true"><picture>${film ? '<source media="(orientation: portrait)" srcset="/video/ville-haut.webp">' : ''}<img src="${CITY.image}" alt="" fetchpriority="high" decoding="async" referrerpolicy="no-referrer" onerror="this.remove()"></picture>${film ? '<video muted loop playsinline preload="none" disablepictureinpicture data-wide="/video/ville.mp4" data-tall="/video/ville-haut.mp4"></video>' : ''}</div>`;

const works = source.querySelectorAll('.detail-page').map((section) => {
  const slug = section.id.replace(/^(projet|exp)-/, '');
  const photo = section.querySelector('.photo-hero img');
  const title = text(section.querySelector('h2'));
  const meta = text(section.querySelector('.meta')).split(' · ');
  const cards = section.querySelectorAll('.detail > .card').filter((card) => !['ledger', 'registry', 'photo', 'chart-card'].some((name) => card.classList.contains(name)));
  cards.forEach((card) => card.querySelectorAll('h2, .meta').forEach((node) => node.remove()));
  const registry = section.querySelector('.registry');
  return {
    slug,
    project: section.id.startsWith('projet-'),
    title,
    meta,
    img: photo.getAttribute('src'),
    alt: photo.getAttribute('alt'),
    credit: section.querySelector('.photo-hero figcaption')?.innerHTML || '',
    cta: section.querySelector('.hero-title .cta')?.outerHTML || '',
    ledger: section.querySelector('.ledger dl')?.innerHTML || '',
    body: cards.map((card) => card.innerHTML.trim()).join('\n'),
    photos: section.querySelectorAll('figure.card.photo').map((figure) => `<figure>${figure.innerHTML}</figure>`).join('\n'),
    chart: section.querySelector('#fig-r2 canvas')?.getAttribute('aria-label') || '',
    registry: registry ? { player: registry.querySelector('.player').outerHTML, text: registry.querySelector('.registry-text').innerHTML } : null,
  };
});
const work = (slug) => works.find((each) => each.slug === slug);
const at = (url, width) => url.replace(/width=\d+/, `width=${width}`);
const picture = ({ img, alt }, eager) => (img.includes('width=')
  ? `<img src="${at(img, 1280)}" srcset="${at(img, 960)} 960w, ${at(img, 1280)} 1280w, ${at(img, 1920)} 1920w" sizes="100vw" alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" referrerpolicy="no-referrer" onerror="this.remove()">`
  : `<img src="${img}" alt="${alt}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`);

// The themes, along the arc of the button: name, and the two colours of its bubble
const THEMES = [['nuit', 'Nuit dorée', '#ecc06c', '#0a0c12'], ['bleu', 'Bleu nuit', '#9cc8ff', '#0a2a66'], ['crepuscule', 'Crépuscule', '#ffb08a', '#5a2a63'], ['blanc', 'Blanc', '#ffffff', '#c9ccd2']];
const themes = `<div class="themes"><div class="fan" id="themes" role="group" aria-label="Thèmes">${THEMES.map(([id, name, a, b], i) => `<button type="button" class="bubble" data-theme="${id}" aria-label="${name}" title="${name}" style="--i: ${i}; --a: ${a}; --b: ${b}"></button>`).join('')}</div><button type="button" class="toggle glass" aria-label="Changer de thème" aria-expanded="false" aria-controls="themes"><span></span></button></div>`;
const RESTORE = "<script>try{const t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>";

const menu = (here) => `<nav class="menu glass" aria-label="Navigation">${[['accueil', 'Accueil'], ['parcours', 'Moi'], ['projets', 'Projets'], ['contact', 'Contact']].map(([id, label]) => `<a href="/${id === 'accueil' ? '' : `#${id}`}" data-section="${id}"${here === id ? ' aria-current="true"' : ''}><span>${label}</span></a>`).join('')}</nav>`;

const shell = ({ title, description, content, here, home, path }) => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#06080c">
${home ? REDIRECT : ''}${RESTORE}
<title>${title}</title>
<meta name="description" content="${description}">
<meta property="og:type" content="website">
<meta property="og:title" content="${title}">
<meta property="og:description" content="${description}">
<meta property="og:image" content="https://aarondinguirardportfolio.vercel.app/og.jpg">
<meta property="og:url" content="https://aarondinguirardportfolio.vercel.app${path}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.png">
<link rel="stylesheet" href="/src/site.css">
<script type="module" src="/src/site.js"></script>
</head>
<body>
<a class="skip" href="#contenu">Aller au contenu</a>
${content}
${menu(here)}
${themes}
</body>
</html>
`;
const write = (path, html) => { mkdirSync(path || '.', { recursive: true }); writeFileSync(`${path || '.'}/index.html`, html); };

/* Home */
const degrees = source.querySelectorAll('.road .entry').map((entry) => {
  const link = entry.querySelector('a');
  const slug = link.getAttribute('href').split('/')[1];
  return `<li><a class="frame" href="/${slug}/" tabindex="-1" aria-hidden="true" style="view-transition-name: photo-${slug}">${picture({ ...work(slug), alt: '' }).replace('sizes="100vw"', 'sizes="(max-width: 800px) 90vw, 32vw"')}</a><h3><a href="/${slug}/">${link.innerHTML.trim()}</a></h3><p class="when">${text(entry.querySelector('.meta')).split(' · ').join(', ')}</p>${entry.querySelectorAll('li').map((li) => `<p>${li.innerHTML.trim()}</p>`).join('')}</li>`;
}).join('\n');
const jobs = source.querySelectorAll('.exp-link').map((link) => {
  const slug = link.getAttribute('href').split('/')[1];
  return `<li><a href="/${slug}/"><img class="logo logo-${slug}" src="/src/assets/logos/${LOGOS[slug]}" alt="" loading="lazy" decoding="async"><span class="job">${link.querySelector('.exp-title').innerHTML}</span><span class="who">${EMPLOYER[slug]}</span><span class="when">${text(link.querySelector('.exp-date'))}</span></a></li>`;
}).join('\n');
source.querySelectorAll('.fan-card').forEach((card) => { FACT[card.getAttribute('href').split('/')[1]] = text(card.querySelector('.fan-fact')); });
const ORDER = ['rugtraak', 'cointegration', 'sqkeys', 'admp'];
const shots = ORDER.map((slug, i) => `<li class="shot shot-${slug}" style="--i: ${i}"><div class="plan"><div class="still" style="view-transition-name: photo-${slug}">${picture({ ...work(slug), alt: '' })}</div><div class="words"><h3><a href="/${slug}/">${work(slug).title}</a></h3><p>${FACT[slug]}.</p><span class="go" aria-hidden="true">Voir le projet</span></div></div></li>`).join('\n');
const small = source.querySelectorAll('.veil .small').map((item) => `<li><h3>${item.querySelector('h3').innerHTML}</h3><p class="when">${text(item.querySelector('.meta')).split(' · ').join(', ')}</p>${item.querySelectorAll('p').map((p) => p.outerHTML).join('')}</li>`).join('\n');
const seated = source.querySelector('.fan-card .avatar').outerHTML;
const about = source.querySelector('meta[name="description"]').getAttribute('content');

write('', shell({ title: 'Aaron Dinguirard', description: about, home: true, here: 'accueil', path: '/', content: `${city}
<main id="contenu">
<section class="opening" id="accueil">
<h1>Aaron Dinguirard</h1>
<p class="lead">${text(source.querySelector('.lede'))}</p>
<p class="does">${source.querySelector('.roll').getAttribute('aria-label')}</p>
${seated}
</section>
<div class="ground">
<section id="parcours">
<h2>Formation</h2>
<ul class="degrees">
${degrees}
</ul>
<h2>Expérience professionnelle</h2>
<ul class="jobs">
${jobs}
</ul>
</section>
<section id="projets">
<h2>Projets</h2>
<ol class="shots">
${shots}
</ol>
<div class="others">
<h2>Autres réalisations</h2>
<ul>
${small}
</ul>
</div>
</section>
</div>
<section class="closing" id="contact">
<h2>Contact</h2>
<a class="mail" href="mailto:dinguirardaaron@gmail.com">dinguirardaaron@gmail.com</a>
<p class="links"><a href="https://www.linkedin.com/in/aaron-dinguirard-2a9785258" target="_blank" rel="noopener">LinkedIn</a><a href="https://github.com/Aaronwwwv" target="_blank" rel="noopener">GitHub</a></p>
<img class="standing" src="/src/assets/aaron-debout.webp" alt="" width="460" height="907" loading="lazy" decoding="async">
<p class="credit">${CITY.credit}<a class="dusk" href="https://commons.wikimedia.org/wiki/File:20211213_170421_Manhattan_at_December_Dusk.jpg" target="_blank" rel="noopener">Manhattan au crépuscule : Roamm999, CC BY-SA 4.0</a></p>
</section>
</main>` }));

/* The result of the cointegration project, drawn from the values of its own description */
const bars = (label) => {
  const values = [...label.matchAll(/(?:: |, )([^,:]+?) \+?(\d+(?:,\d+)?) %/g)].map(([, name, value]) => [name, value, parseFloat(value.replace(',', '.'))]);
  const max = Math.max(...values.map(([, , value]) => value));
  return `<figure class="bars" role="img" aria-label="${label}"><figcaption>R² contre la moyenne historique, 2023 et 2024</figcaption>${values.map(([name, shown, value]) => `<div><span>${name[0].toUpperCase()}${name.slice(1)}</span><i><b style="width: ${((value / max) * 100).toFixed(1)}%"></b></i><span>${shown} %</span></div>`).join('')}<p>Aucune différence significative après correction de Holm.</p></figure>`;
};

/* One page per project, job and degree */
const PATHS = [ORDER, ['mercor', 'auxiga', 'tutorat'], ['bac', 'kasetsart', 'esilv']];
works.forEach((each) => {
  const row = PATHS.find((slugs) => slugs.includes(each.slug));
  const next = work(row[(row.indexOf(each.slug) + 1) % row.length]);
  const section = each.project ? 'projets' : 'parcours';
  write(each.slug, shell({ title: `${each.title}, Aaron Dinguirard`, description: each.meta.join(', ').replace(/"/g, ''), here: section, path: `/${each.slug}/`, content: `<a class="back glass" href="/#${section}"><span>Retour</span></a>
<main id="contenu" class="work work-${each.slug}">
<header><div class="cover"><div class="still" style="view-transition-name: photo-${each.slug}">${picture(each, true)}</div>
<div class="words"><h1>${each.title}</h1><p class="when">${each.meta.join(', ')}</p>${each.cta}</div>
${each.credit ? `<p class="credit">${each.credit}</p>` : ''}<i class="corner"></i><i class="corner"></i><i class="corner"></i><i class="corner"></i></div></header>
<div class="ground">
<div class="aura" aria-hidden="true"><i></i><i></i><i></i></div>
${each.ledger && each.body ? `<dl class="figures" aria-label="Chiffres">${each.ledger}</dl>` : ''}
<div class="spread">
<div class="tube" aria-hidden="true"><i></i><b></b></div>
<div class="read${each.body.length < 700 ? ' brief' : ''}">
${each.body || `<dl class="figures" aria-label="Chiffres">${each.ledger}</dl>`}
</div>
<div class="beside">${drawing(each.slug)}</div>
</div>
${each.chart ? bars(each.chart) : ''}
${each.photos ? `<div class="photos">${each.photos}</div>` : ''}
${each.registry ? `<section class="film">${each.registry.player}<div>${each.registry.text}</div></section>` : ''}
<a class="next" href="/${next.slug}/"><span>Voir aussi</span><strong>${next.title}</strong></a>
</div>
</main>` }));
});
export const folders = works.map(({ slug }) => slug);
console.log(`site: ${works.length + 1} pages${film ? '' : ' (sans film)'}`);
