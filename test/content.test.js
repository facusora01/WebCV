import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { projects, contact, ui, screenText } from '../src/content.js';
import { cvHtml, colours, tagsOf, paginate, esc } from '../src/cv.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('projects not ready to be shown appear nowhere on the site', () => {
  const site = ['src/content.js', 'src/auto.js', 'src/screens.js', 'src/room.js', 'src/main.js', 'src/terminal.js', 'src/cv.js', 'index.html'].map(read).join('\n');
  assert.doesNotMatch(site, /agroscanner|farmac[eé]utic|martina-respaldos/i);
});

test('every project is complete in both languages, with unique id and folder', () => {
  for (const k of ['id', 'dir']) assert.equal(new Set(projects.map((p) => p[k])).size, projects.length);
  for (const p of projects) {
    for (const l of ['en', 'es']) assert.ok(p.tag[l] && p.summary[l] && Array.isArray(p.features[l]), p.id);
    assert.equal(p.features.en.length, p.features.es.length, p.id);
    assert.ok(!(p.free && p.featured), `${p.id}: free time projects stay out of the carousel`);
  }
});

test('the film on the TV is Full HD, at 30 frames a second or more', () => {
  // an mp4's video track: its clock (mdhd) and how long each frame lasts (stts)
  const mp4 = readFileSync(new URL('../public/videos/last-lamp.mp4', import.meta.url));
  const clock = mp4.readUInt32BE(mp4.indexOf('mdhd') + 16), frame = mp4.readUInt32BE(mp4.indexOf('stts') + 16);
  assert.ok(clock / frame >= 30, `${clock / frame} fps`);
  // and its picture's height (avc1)
  assert.ok(mp4.readUInt16BE(mp4.indexOf('avc1', mp4.indexOf('stsd')) + 30) >= 1080);
});

test('both languages have the same interface strings', () => {
  for (const t of [ui, screenText]) assert.deepEqual(Object.keys(t.en).sort(), Object.keys(t.es).sort());
  assert.deepEqual(Object.keys(ui.en.sections), Object.keys(ui.es.sections));
});

test('the ids the room asks for exist', () => {
  const src = read('src/screens.js');
  const ids = [...src.matchAll(/P\('(\w+)'\)/g)].map((m) => m[1]);
  for (const m of src.matchAll(/(?:const ids = |app, )\[([^\]]+)\]/g)) ids.push(...[...m[1].matchAll(/'(\w+)'/g)].map((x) => x[1]));
  assert.ok(ids.length > 10);
  for (const id of ids) assert.ok(projects.some((p) => p.id === id), id);
});

test('the classic CV shows every project once, hobbies only under free time', () => {
  for (const l of ['en', 'es']) {
    const html = cvHtml(l);
    assert.doesNotMatch(html, /undefined|\[object/);
    const free = html.indexOf(`<h2>${ui[l].sections.free}</h2>`);
    for (const p of projects) {
      const title = `<h3>${esc(p.title)}</h3>`;
      assert.equal(html.split(title).length, 2, p.id);
      assert.equal(html.indexOf(title) > free, !!p.free, p.id);
    }
  }
});

test('the CV is dealt onto sheets in order, with no heading left alone at the bottom', () => {
  const p = (h) => ({ h }), head = (h) => ({ h, head: true });
  assert.deepEqual(paginate([p(40), p(40), p(40)], 100, 10), [[0, 1], [2]]);
  assert.deepEqual(paginate([p(50), head(20), p(40)], 100, 10), [[0], [1, 2]]);
  assert.deepEqual(paginate([p(30), p(500), p(30)], 100, 10), [[0], [1], [2]]);
  assert.deepEqual(paginate([p(45), p(45)], 100, 10), [[0, 1]]);
});

test('contact is email and GitHub only, with no phone number', () => {
  assert.deepEqual(contact.map((c) => c.label), ['Email', 'GitHub']);
  for (const l of ['en', 'es']) assert.doesNotMatch(cvHtml(l), /wa\.me|tel:|\+54/);
});

test('no project repeats a colour among its tags or in its stack', () => {
  for (const [groups, n] of [[projects.map((p) => tagsOf(p, 'en')), 10], [projects.map((p) => p.stack), 8]]) {
    const of = colours(groups, n);
    for (const g of groups) assert.equal(new Set(g.map((x) => of.get(x))).size, g.length, g.join());
  }
  for (const p of projects) assert.equal(tagsOf(p, 'en').length, tagsOf(p, 'es').length, p.id);
});
