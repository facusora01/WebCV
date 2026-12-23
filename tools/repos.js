// Public GitHub repos that content.js does not have, as projects for src/auto.js.
// Runs before every build (deploy.yml): node tools/repos.js
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { curated } from '../src/content.js';

const USER = 'facusora01';
const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');

// Never added on their own: this site, repos content.js shows under another name, and old
// ones Facundo left out. A new repo is hidden with the topic no-cv.
const SKIP = new Set([
  'WebCV', 'WebAgropampa', 'WebAmankay',
  'AppRuleta', 'DeploySSH', 'TP-Facundo-Sorasio', 'HypervisorGames', 'Pi-Hole', 'Guerra_Suave', 'TP-1-C-', 'TP-N-2'
].map(norm));
// Not to be shown until Facundo says so, and no phone numbers (see DESIGN.md). The last two
// words fail the tests, and one repo must not hold back every deploy.
const HIDE = /agro[-_ ]?scanner|farmac[eé]utic|martina[-_ ]?respaldos|(?<![a-z0-9])cdf(?![a-z0-9])|wa\.me|tel:|\+54|undefined|\[object/i;

// A repo needs a description ("English | Español", or one text for both) and some code.
// One technology and one tag each: with more, the CV could run out of colours.
export function toProjects(repos, known = curated) {
  const shown = new Set(known.flatMap((p) => [p.id, p.dir, p.title, ...p.links.filter((l) => l.kind === 'repo').map((l) => l.url.split('/').pop())]).map(norm));
  return repos.filter((r) => {
    const topics = r.topics || [];
    return !r.private && !r.fork && r.description?.trim() && r.language && !topics.includes('no-cv')
      && !SKIP.has(norm(r.name)) && !shown.has(norm(r.name))
      && !HIDE.test([r.name, r.description, r.homepage].join(' '));
  }).map((r) => {
    const [en, es] = r.description.split('|').map((t) => t.trim()).filter(Boolean);
    const dir = r.name.toLowerCase();
    return {
      id: dir, dir, title: r.name,
      ...(r.topics?.includes('free-time') && { free: true }),
      tag: { en: 'Open source', es: 'Open source' },
      stack: [r.language],
      summary: { en, es: es || en },
      features: { en: [], es: [] },
      links: [
        ...(/^https?:\/\//i.test(r.homepage || '') ? [{ kind: 'live', url: r.homepage }] : []),
        { kind: 'repo', url: r.html_url }
      ]
    };
  }).filter((p) => p.summary.en);
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const token = process.env.GITHUB_TOKEN;
  // ponytail: the newest 100 repos; read more pages past that
  const res = await fetch(`https://api.github.com/users/${USER}/repos?per_page=100&sort=created`, {
    headers: { Accept: 'application/vnd.github+json', ...(token && { Authorization: `Bearer ${token}` }) }
  });
  // stops the build: the site stays as it was instead of losing projects
  if (!res.ok) throw new Error(`GitHub answered ${res.status}`);
  const found = toProjects(await res.json());
  writeFileSync(new URL('../src/auto.js', import.meta.url),
    `// Written by tools/repos.js on every deploy (npm run repos). Committed empty; do not edit.\nexport default ${JSON.stringify(found, null, 2)};\n`);
  console.log(`${found.length} added from GitHub: ${found.map((p) => p.title).join(', ') || 'none'}`);
}
