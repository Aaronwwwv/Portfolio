// Builds the white version (/pro/) from content/site.html: the texts live in one place only. Writes pro/**/index.html, which
// Vite then bundles like any other page. Run by "npm run build" and "npm run dev".
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { parse } from 'node-html-parser';

const source = parse(readFileSync('content/site.html', 'utf8'), { comment: false });

// The sheets of the home page, front to back. "at": place in the room, in shares of the screen, never a regular grid.
const SHEETS = [
  { slug: 'rugtraak', at: [0, 0], line: 'Quelle stratégie de sortie offre le meilleur rendement pour le risque pris ? Jusqu\'à 231 458 configurations testées par exécution.' },
  { slug: 'cointegration', at: [0.34, 0.24], line: 'Neuf banques peuvent-elles prédire JPMorgan le lendemain ? Aucun modèle ne bat la moyenne historique.' },
  { slug: 'sqkeys', at: [0.6, -0.2], line: 'Un prototype de wallet à 2 signatures sur 3, construit en 24 h au hackathon BSA x EPFL.' },
  { slug: 'admp', at: [1.02, 0.12], line: 'Allouer un portefeuille de matières premières et comparer les stratégies, frais déduits. Projet en cours.' },
  { slug: 'tutorat', at: [1.3, -0.16], line: 'Le site sur lequel mes élèves réservent leurs cours et leurs stages.' },
];
const NAMES = { tutorat: 'Aaron Tutorat', cointegration: 'Cointegration Arbitrage' };
const COLOURS = { rugtraak: '#4C1FA6', cointegration: '#0B3FA8', sqkeys: '#9A2E00', admp: '#6A4A00', tutorat: '#0C5A3C', mercor: '#3A2FC0', auxiga: '#7F4407', esilv: '#0B3FA8', kasetsart: '#0C5A3C', bac: '#4A4A4A' };

const pages = source.querySelectorAll('.detail-page').map((section) => {
  const slug = section.id.replace(/^(projet|exp)-/, '');
  const heading = section.querySelector('h2');
  const meta = section.querySelector('.meta');
  const photo = section.querySelector('.photo-hero img');
  const credit = section.querySelector('.photo-hero figcaption');
  const cta = section.querySelector('.hero-title .cta');
  const ledger = section.querySelector('.ledger dl');
  const extra = section.querySelector('.registry');
  const photos = section.querySelectorAll('figure.card.photo');
  const chart = section.querySelector('#fig-r2 canvas');
  const body = section.querySelectorAll('.detail > .card').filter((card) => !card.classList.contains('ledger') && !card.classList.contains('registry') && !card.classList.contains('photo') && !card.classList.contains('chart-card'));
  body.forEach((card) => card.querySelectorAll('h2, .meta').forEach((node) => node.remove()));
  return {
    slug, project: section.id.startsWith('projet-'), title: heading.text.trim(), meta: meta.text.split(' · ').map((part) => part.trim()),
    img: photo.getAttribute('src'), alt: photo.getAttribute('alt'), credit: credit ? credit.innerHTML : '', cta: cta ? cta.outerHTML : '',
    ledger: ledger ? ledger.innerHTML : '', body: body.map((card) => card.innerHTML.trim()).join('\n'), photos, chart: chart ? chart.getAttribute('aria-label') : '',
    registry: extra ? { player: extra.querySelector('.player').outerHTML, text: extra.querySelector('.registry-text').innerHTML } : null,
  };
});
const page = (slug) => pages.find((each) => each.slug === slug);

// The result of the cointegration project, drawn from the values written in its own description
const values = [...page('cointegration').chart.matchAll(/(?:: |, )([^,:]+?) \+?(\d+(?:,\d+)?) %/g)].map(([, name, value]) => [name, parseFloat(value.replace(',', '.'))]);
const max = Math.max(...values.map(([, value]) => value));
const bars = `<svg class="bars" viewBox="0 0 640 400" role="img" aria-label="${page('cointegration').chart}"><text x="32" y="50" class="bars-title">R² contre la moyenne historique, 2023 et 2024</text>${values.map(([name, value], i) => {
  const y = 84 + i * 40;
  return `<text x="236" y="${y + 17}" text-anchor="end">${name[0].toUpperCase()}${name.slice(1)}</text><rect x="252" y="${y}" width="${Math.max(2, (value / max) * 290).toFixed(1)}" height="24"/><text x="${(262 + Math.max(2, (value / max) * 290)).toFixed(1)}" y="${y + 17}" class="bars-value">${value.toLocaleString('fr-FR', { minimumFractionDigits: value ? 2 : 0 })} %</text>`;
}).join('')}<text x="32" y="384" class="bars-note">Aucune différence significative après correction de Holm</text></svg>`;

const picture = ({ slug, img, alt }, eager, width = 960) => (slug === 'cointegration' ? bars : `<img src="${img.replace(/width=\d+/, `width=${width}`)}" alt="${alt}" decoding="async" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} referrerpolicy="no-referrer">`);

const shell = (title, description, content, attributes = '') => `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#ffffff">
<meta name="robots" content="noindex">
<title>${title}</title>
<meta name="description" content="${description}">
<link rel="icon" href="/favicon.png">
<link rel="stylesheet" href="/src/pro/pro.css">
<script type="module" src="/src/pro/pro.js"></script>
</head>
<body${attributes}>
<a class="skip" href="#contenu">Aller au contenu</a>
<header class="top"><a class="name" href="/pro/">Aaron Dinguirard</a><nav aria-label="Navigation"><a href="/pro/#projets">Projets</a><a href="/pro/#parcours">Parcours</a><a href="#contact">Contact</a></nav></header>
<main id="contenu">
${content}
</main>
<footer class="contact" id="contact">
<div><h2>Contact</h2><a class="mail" href="mailto:dinguirardaaron@gmail.com">dinguirardaaron@gmail.com</a>
<p><a href="https://www.linkedin.com/in/aaron-dinguirard-2a9785258" target="_blank" rel="noopener">LinkedIn</a><a href="https://github.com/Aaronwwwv" target="_blank" rel="noopener">GitHub</a><a href="/">Site principal</a></p></div>
<img src="/src/assets/aaron-debout.webp" alt="" loading="lazy" decoding="async">
</footer>
</body>
</html>
`;

rmSync('pro', { recursive: true, force: true });
const write = (path, html) => { mkdirSync(path, { recursive: true }); writeFileSync(`${path}/index.html`, html); };

/* Home */
const sheets = SHEETS.map(({ slug, at }, i) => `<a class="sheet" href="/pro/${slug}/" data-x="${at[0]}" data-y="${at[1]}" style="view-transition-name: photo-${slug}" tabindex="-1" aria-hidden="true">${picture(page(slug), i === 0)}</a>`).join('\n');
const captions = SHEETS.map(({ slug, line }) => `<article class="caption" style="--tone: ${COLOURS[slug]}"><h2><a href="/pro/${slug}/">${NAMES[slug] || page(slug).title}</a></h2><p>${line}</p><a class="open" href="/pro/${slug}/" aria-hidden="true" tabindex="-1">Voir le projet</a></article>`).join('\n');

const row = (when, slug, title, where) => `<li><a href="/pro/${slug}/"><span class="when">${when}</span><span class="what">${title}</span><span class="where">${where}</span></a></li>`;
const jobs = source.querySelectorAll('.exp-link').map((link) => {
  const slug = link.getAttribute('href').split('/')[1];
  return row(link.querySelector('.exp-date').text.trim(), slug, link.querySelector('.exp-title').text.trim(), { mercor: 'Mercor', auxiga: 'Auxiga', tutorat: 'Indépendant' }[slug]);
}).join('\n');
const studies = [...source.querySelectorAll('.road .entry')].reverse().map((entry) => {
  const link = entry.querySelector('a');
  const [when, where] = entry.querySelector('.meta').text.split(' · ');
  return row(when.trim(), link.getAttribute('href').split('/')[1], link.innerHTML.trim(), where.trim());
}).join('\n');
const others = source.querySelectorAll('#projets-liste .small').map((item) => `<li><h3>${item.querySelector('h3').innerHTML}</h3>${item.querySelectorAll('p').map((p) => p.outerHTML).join('')}<p class="with">${item.querySelector('.meta').text.trim().split(' · ').join(', ')}</p></li>`).join('\n');
const credits = SHEETS.map(({ slug }) => page(slug)).filter((each) => each.credit && each.slug !== 'cointegration').map((each) => each.credit).join(' ');

write('pro', shell('Aaron Dinguirard', 'Aaron Dinguirard, ingénierie financière à l\'ESILV et l\'EMLV : backtests, machine learning, sites web et automatisation.', `<section class="room" id="projets" aria-label="Projets">
<div class="stage">
<div class="sheets">
${sheets}
</div>
<div class="words">
<div class="caption hello"><h1>Je construis des outils pour la finance.</h1><p>Étudiant en 4e année du double diplôme ingénieur et manager de l'ESILV et de l'EMLV, en ingénierie financière.</p></div>
${captions}
</div>
</div>
</section>
<section class="path" id="parcours">
<h2>Expérience</h2>
<ul>
${jobs}
</ul>
<h2>Formation</h2>
<ul>
${studies}
</ul>
</section>
<section class="others">
<h2>Autres réalisations</h2>
<ul>
${others}
</ul>
</section>
<p class="credits">Photos : ${credits}</p>`, ' class="home"'));

/* One page per project, job and degree */
const order = [...SHEETS.map(({ slug }) => slug)];
pages.forEach((each) => {
  const next = order.includes(each.slug) ? page(order[(order.indexOf(each.slug) + 1) % order.length]) : null;
  const figure = each.slug === 'cointegration' ? `<figure class="cover drawn">${bars}</figure>` : `<figure class="cover${each.slug === 'rugtraak' ? ' wide' : ''}">${picture(each, true, 1600)}${each.credit ? `<figcaption>${each.credit}</figcaption>` : ''}</figure>`;
  write(`pro/${each.slug}`, shell(`${each.title}, Aaron Dinguirard`, each.meta.join(', ').replace(/"/g, ''), `<article class="work" style="--tone: ${COLOURS[each.slug]}">
<header><a class="back" href="/pro/${each.project ? '#projets' : '#parcours'}">${each.project ? 'Tous les projets' : 'Parcours'}</a>
<h1>${each.title}</h1>
<ul class="facts">${each.meta.map((part) => `<li>${part}</li>`).join('')}</ul>${each.cta}</header>
<div style="view-transition-name: photo-${each.slug}">${figure}</div>
<div class="read">
${each.ledger ? `<aside aria-label="Chiffres"><dl>${each.ledger}</dl></aside>` : ''}
<div class="text">
${each.body}
${each.photos.map((photo) => `<figure class="inline">${photo.innerHTML}</figure>`).join('\n')}
</div>
</div>
${each.registry ? `<section class="film">${each.registry.player}<div class="film-text">${each.registry.text}</div></section>` : ''}
</article>
${next ? `<a class="next" href="/pro/${next.slug}/" style="--tone: ${COLOURS[next.slug]}"><span>Projet suivant</span><strong>${NAMES[next.slug] || next.title}</strong></a>` : ''}`));
});
console.log(`pro: ${pages.length + 1} pages`);
