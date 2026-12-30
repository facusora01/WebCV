// What search engines and AI assistants read. Most AI crawlers do not run JavaScript, so without
// this they would find an empty page. A Vite plugin (vite.config.js) that writes, from content.js:
// the classic CV inside index.html, the same CV as plain pages (cv/ and cv/es/), the structured
// data, llms.txt and sitemap.xml. robots.txt is a plain file in public/.
import { ui, about, projects, experience, cards, education, contact } from '../src/content.js';
import { cvHtml, esc } from '../src/cv.js';

export const SITE = 'https://facundosorasio.com/';
// Only for crawlers: the contact shown on the site is email and GitHub (see DESIGN.md).
const LINKEDIN = 'https://www.linkedin.com/in/facundo-sorasio-7314962a9/';
const PATHS = { en: 'cv/', es: 'cv/es/' };
const TEXT = {
  en: {
    title: 'Facundo Sorasio | Software Developer in Buenos Aires, Argentina',
    description: 'CV of Facundo Sorasio, software developer in Buenos Aires, Argentina: full-stack web apps, AI and bots, real-time systems and Linux infrastructure. Open to internships and freelance work.',
    job: 'Software Developer', other: 'Español', room: 'Visit my 3D room'
  },
  es: {
    title: 'Facundo Sorasio | Desarrollador de software y programador en Buenos Aires',
    description: 'CV de Facundo Sorasio, desarrollador de software y programador en Buenos Aires, Argentina: apps web full-stack, IA y bots, sistemas en tiempo real e infraestructura Linux. Abierto a pasantías y trabajos freelance.',
    job: 'Desarrollador de software', other: 'English', room: 'Visitar mi cuarto 3D'
  }
};

export function jsonLd(lang, url) {
  const data = {
    '@context': 'https://schema.org',
    '@type': 'ProfilePage',
    url,
    inLanguage: lang,
    mainEntity: {
      '@type': 'Person',
      '@id': `${SITE}#facundo`,
      name: 'Facundo Sorasio',
      givenName: 'Facundo',
      familyName: 'Sorasio',
      jobTitle: TEXT[lang].job,
      description: TEXT[lang].description,
      url: SITE,
      image: `${SITE}images/cv-photo.jpg`,
      email: contact.find((c) => c.label === 'Email').url,
      sameAs: [...contact.filter((c) => c.url.startsWith('https:')).map((c) => c.url), LINKEDIN],
      address: { '@type': 'PostalAddress', addressLocality: 'Buenos Aires', addressCountry: 'AR' },
      affiliation: { '@type': 'CollegeOrUniversity', name: 'Universidad de Buenos Aires', url: 'https://www.uba.ar/' },
      knowsAbout: [...new Set(cards.flatMap((c) => c.items))]
    }
  };
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;
}

const alternates = Object.entries(PATHS).map(([l, p]) => `<link rel="alternate" hreflang="${l}" href="${SITE}${p}">`).join('\n    ');

// The classic CV with no JavaScript: one long sheet, with the notepad's pages laid out in full.
export function cvPage(lang, css) {
  const t = TEXT[lang], other = lang === 'en' ? 'es' : 'en', url = SITE + PATHS[lang];
  const base = '../'.repeat(PATHS[lang].split('/').length - 1);
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(t.title)}</title>
    <meta name="description" content="${esc(t.description)}">
    <link rel="canonical" href="${url}">
    ${alternates}
    <meta property="og:type" content="profile">
    <meta property="og:url" content="${url}">
    <meta property="og:title" content="${esc(t.title)}">
    <meta property="og:description" content="${esc(t.description)}">
    <meta property="og:image" content="${SITE}images/og-room.jpg?v=5">
    <link rel="icon" type="image/svg+xml" href="${base}images/icons/icon.svg">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Mansalva&family=Shantell+Sans:wght@400;600&display=swap" rel="stylesheet">
    <link rel="stylesheet" href="${base}${css}">
    <style>
        html, body { height: auto; overflow: visible; }
        body::after { display: none; } /* the room's vignette */
        .cv { position: static; min-height: 100vh; }
        .cv-bar a { text-decoration: none; }
        .cv-sheet { transform: none; }
        .cv-work { display: block; margin: 0 !important; }
        .cv .cv-cards { display: grid; gap: var(--rule); padding: 0; }
        .cv-cards > * { grid-area: auto; }
        .cv-card { visibility: visible; padding: 0; background: none; }
        .cv-work button, .cv-count, .cv-air, .cv-cards::before, .cv-cards::after { display: none; }
    </style>
    ${jsonLd(lang, url)}
</head>
<body>
    <main class="cv">
        <nav class="cv-bar">
            <a class="pill" href="${base}">${t.room}</a>
            <a class="pill" href="${base}${PATHS[other]}" hreflang="${other}" lang="${other}">${t.other}</a>
        </nav>
        <div class="cv-inner"><div class="cv-sheet">${cvHtml(lang, base)}</div></div>
    </main>
</body>
</html>
`;
}

// https://llmstxt.org
export function llmsTxt() {
  const project = (p) => {
    const status = p.soon ? ' Coming soon.' : p.private ? ' Private project.' : '';
    const links = p.links.map((l) => ` [${l.kind === 'repo' ? 'Source' : 'Site'}](${l.url})`).join('');
    return `- **${p.title}** (${p.stack.join(', ')}): ${p.summary.en}${status}${links}`;
  };
  const list = (ps) => ps.map(project).join('\n');
  return `# Facundo Sorasio

> ${TEXT.en.description}

${about.en.join('\n\n')}

${ui.en.contactLead}

## Links

- [CV in English](${SITE}${PATHS.en}): full CV as plain HTML
- [CV en español](${SITE}${PATHS.es}): CV completo en HTML
- [Interactive 3D room](${SITE}): the same CV as a room to explore
${contact.map((c) => `- [${c.label}](${c.url}): ${c.value}`).join('\n')}
- [LinkedIn](${LINKEDIN})

## Skills

${cards.map((c) => `- ${c.name}: ${c.items.join(', ')}`).join('\n')}

## Experience

${experience.map((e) => `- **${e.title.en}** (${e.date}): ${e.points.en.join('. ')}.`).join('\n')}

## Education

- ${education.title.en}, ${education.place.en} (${education.date.en})

## Projects

${list(projects.filter((p) => !p.free))}

## Free time projects

${list(projects.filter((p) => p.free))}

## En español

${TEXT.es.description}

${about.es.join('\n\n')}
`;
}

export const sitemap = () => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', ...Object.values(PATHS)].map((p) => `  <url><loc>${SITE}${p}</loc></url>`).join('\n')}
</urlset>
`;

// The page replaces this copy of the CV when someone opens it. Lazy: its photo waits until then.
export function fillIndex(html) {
  const put = (page, mark, text) => {
    if (!page.includes(mark)) throw new Error(`index.html has no ${mark}`);
    return page.replace(mark, () => text);
  };
  const cv = cvHtml('en').replace('<img ', '<img loading="lazy" ');
  return put(put(html, '<div id="cv-body"></div>', `<div id="cv-body">${cv}</div>`), '</head>', `    ${jsonLd('en', SITE)}\n</head>`);
}

export default function seo() {
  return {
    name: 'seo',
    enforce: 'post',
    transformIndexHtml: { order: 'post', handler: fillIndex },
    generateBundle(_, bundle) {
      const css = Object.keys(bundle).find((f) => f.endsWith('.css'));
      if (!css) this.error('no stylesheet for the CV pages');
      const emit = (fileName, source) => this.emitFile({ type: 'asset', fileName, source });
      for (const lang of ['en', 'es']) emit(`${PATHS[lang]}index.html`, cvPage(lang, css));
      emit('llms.txt', llmsTxt());
      emit('sitemap.xml', sitemap());
    }
  };
}
