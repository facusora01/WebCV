import test from 'node:test';
import assert from 'node:assert/strict';
import { toProjects } from '../tools/repos.js';
import { curated } from '../src/content.js';
import { colours } from '../src/cv.js';

const repo = (o) => ({ name: 'New-Thing', description: 'A thing | Una cosa', language: 'Go', html_url: 'https://github.com/x/New-Thing', homepage: '', topics: [], private: false, fork: false, ...o });
const names = (...repos) => toProjects(repos).map((p) => p.title);

test('a new public repo becomes a project, in both languages', () => {
  const [p] = toProjects([repo({ homepage: 'https://thing.dev' })]);
  assert.deepEqual(p.summary, { en: 'A thing', es: 'Una cosa' });
  assert.equal(p.dir, 'new-thing'); // the terminal looks folders up in lower case
  assert.deepEqual(p.links.map((l) => l.kind), ['live', 'repo']);
  assert.ok(!p.free && !p.featured);
  assert.equal(toProjects([repo({ topics: ['free-time'] })])[0].free, true);
  assert.deepEqual(toProjects([repo({ description: 'Solo uno' })])[0].summary, { en: 'Solo uno', es: 'Solo uno' });
});

test('what must not appear does not', () => {
  assert.deepEqual(names(
    repo({ private: true }), repo({ fork: true }), repo({ description: null }), repo({ description: ' | ' }),
    repo({ language: null }), repo({ topics: ['no-cv'] }), repo({ name: 'WebCV' }), repo({ name: 'Pi-Hole' }),
    repo({ name: 'AgroScanner' }), repo({ name: 'farmaceutica' }), repo({ name: 'agro_scanner' }), repo({ name: 'CDF_tool' }),
    repo({ name: 'martina_respaldos' }), repo({ description: 'Finds undefined variables' }), repo({ description: 'Write to wa.me/1' })
  ), []);
  assert.equal(toProjects([repo({ homepage: 'javascript:alert(1)' })])[0].links.length, 1);
});

test('repos content.js already shows are not repeated', () => {
  assert.deepEqual(names(...['BabyNeeds', 'MotiBot', 'MobLevel', 'StackStorage', 'SmartRail', 'showcase-3d', 'VHSHighlighter',
    'LetItRide', 'LeagueDT', 'ReadingMarathon', 'vikunja-extra', 'AutoMatch_Accept', 'TALLER-TP-FINAL', 'LootMarket',
    'motibot-agent', 'modreel', 'AILive', 'SmartHome', 'Wantit', 'WebAmankay', 'WebAgropampa'].map((name) => repo({ name }))), []);
});

test('many new repos never use up the colours, nor change the ones already given', () => {
  const extra = toProjects(Array.from({ length: 60 }, (_, i) => repo({ name: `r${i}`, language: i % 2 ? `Lang${i}` : 'Python' })));
  assert.equal(extra.length, 60);
  const stacks = curated.map((p) => p.stack), before = colours(stacks, 8), after = colours([...stacks, ...extra.map((p) => p.stack)], 8);
  for (const [name, c] of before) assert.equal(after.get(name), c, name);
});
