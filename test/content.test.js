import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { projects, contact, ui, screenText } from '../src/content.js';
import { cvHtml, colours, tagsOf, paginate, fold, esc } from '../src/cv.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('projects not ready to be shown appear nowhere on the site', () => {
  const site = ['src/content.js', 'src/screens.js', 'src/room.js', 'src/main.js', 'src/terminal.js', 'src/cv.js', 'index.html'].map(read).join('\n');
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

test('a notepad page stays whole and bound while it turns, and ends up behind the pad', () => {
  const area = (pts) => Math.abs(pts.reduce((sum, [x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; return sum + x * b - a * y; }, 0)) / 2;
  for (const [w, h] of [[610, 480], [300, 720]]) {
    let last = 0;
    for (let p = 0; p <= 1.0001; p += 0.02) {
      const f = fold(w, h, p);
      assert.ok(Math.abs(area(f.front) + area(f.back) - w * h) < 1, `no paper lost at ${p}`);
      assert.ok(area(f.back) >= last - 0.01, `the crease only moves up, at ${p}`);
      last = area(f.back);
      if (p < 0.75) for (const x of [0, w]) assert.ok(f.front.some((q) => Math.hypot(q[0] - x, q[1]) < 0.01), `held by the binding at ${p}`);
    }
    assert.ok(area(fold(w, h, 0).back) < 5);
    assert.ok(Math.abs(fold(w, h, 0.76).matrix[3] + 1) < 0.01, 'lies above the pad');
    assert.ok(Math.abs(fold(w, h, 1).matrix[3]) < 0.01, 'gone behind it');
  }
});
