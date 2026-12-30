import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { projects } from '../src/content.js';
import { esc } from '../src/cv.js';
import { SITE, cvPage, fillIndex, jsonLd, llmsTxt, sitemap } from '../tools/seo.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const pages = { index: fillIndex(read('index.html')), en: cvPage('en', 'assets/x.css'), es: cvPage('es', 'assets/x.css') };

test('without JavaScript every page has the name and every project', () => {
  for (const [k, html] of Object.entries(pages)) {
    assert.ok(html.includes('<h1>Facundo Sorasio</h1>'), k);
    for (const p of projects) assert.ok(html.includes(`<h3>${esc(p.title)}</h3>`), `${k}: ${p.id}`);
  }
  for (const p of projects) assert.ok(llmsTxt().includes(`**${p.title}**`), p.id);
});

test('nothing broken or private in what crawlers read', () => {
  for (const text of [...Object.values(pages), llmsTxt()]) assert.doesNotMatch(text, /undefined|\[object|wa\.me|tel:|\+54/);
});

test('the structured data is valid JSON about Facundo', () => {
  for (const l of ['en', 'es']) {
    const { mainEntity } = JSON.parse(jsonLd(l, SITE).replace(/<\/?script[^>]*>/g, ''));
    assert.equal(mainEntity.name, 'Facundo Sorasio');
    assert.deepEqual(mainEntity.sameAs, ['https://github.com/facusora01', 'https://www.linkedin.com/in/facundo-sorasio-7314962a9/']);
  }
});

test('the CV pages find their files from their own folder', () => {
  assert.match(pages.en, /href="\.\.\/assets\/x\.css"/);
  assert.match(pages.es, /href="\.\.\/\.\.\/assets\/x\.css"/);
  assert.match(pages.es, /src="\.\.\/\.\.\/images\/cv-photo\.jpg"/);
});

test('robots.txt lets everyone in and points to the sitemap, which lists the three pages', () => {
  const robots = read('public/robots.txt');
  assert.match(robots, /User-agent: \*\r?\nAllow: \/\r?\n/);
  assert.doesNotMatch(robots, /Disallow/);
  assert.ok(robots.includes(`Sitemap: ${SITE}sitemap.xml`));
  assert.deepEqual([...sitemap().matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]), [SITE, `${SITE}cv/`, `${SITE}cv/es/`]);
});
