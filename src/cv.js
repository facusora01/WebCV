// The classic CV: the accessible, no-3D version of everything, read top to bottom like a
// PDF and printable as one. It looks like sheets torn from the backpack's notebook, laid on
// the parquet one below the other.
import { ui, about, projects, experience, cards, education, contact } from './content.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Gives every name a colour of its own, 0 to n - 1: always the same one for the same name,
// and never the same one twice within a group (a project's tags, or its stack).
export function colours(groups, n) {
  const of = new Map(), uses = Array(n).fill(0);
  for (const g of groups) for (const name of g) {
    if (of.has(name)) continue;
    const taken = groups.filter((x) => x.includes(name)).flat().map((x) => of.get(x)); // its neighbours, in any project
    const free = [...uses.keys()].filter((c) => !taken.includes(c));
    const c = free.reduce((a, b) => (uses[b] < uses[a] ? b : a));
    of.set(name, c); uses[c]++;
  }
  return of;
}
export const tagsOf = (p, lang) => p.tag[lang].split(' · ');
const FLAGS = ['#cdb8ff', '#a5e08f', '#ffd84d', '#9fd3ff', '#ffb3c1', '#ffbd85', '#8fe3d2', '#dfe26a', '#f2aeea', '#c6d2e2'];
const TAPES = ['#1f3a6a', '#a32a22', '#1f6b45', '#26282f', '#5b3a8c', '#9a4d0e', '#0f6673', '#97295f'];
const flagOf = colours(projects.map((p) => tagsOf(p, 'en')), FLAGS.length);
const tapeOf = colours(projects.map((p) => p.stack), TAPES.length);

// pen strokes: an arrow drawn in two goes, shaft and head
const pen = (cls) => `<svg class="${cls}" viewBox="0 0 64 40" aria-hidden="true"><path pathLength="1" d="M4 23C15 17 25 27 36 21S52 19 59 19"/><path pathLength="1" d="M43 6c4 6 10 10 17 13-7 3-12 8-15 15"/></svg>`;

const ICONS = {
  Email: '<svg class="cv-icon" viewBox="0 0 32 24" aria-hidden="true"><path d="M3 4c9-1 18-1 26 0 .6 6 .5 11-.2 16-9 .8-17 .7-25.6 0C2.5 15 2.5 9 3 4Z"/><path d="M4 5c4 4 8 7 12 9 4-2 8-5 12-9"/></svg>',
  GitHub: '<svg class="cv-icon solid" viewBox="0 0 16 16" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"/></svg>'
};

// Returns the blocks in reading order; layOut() deals them onto sheets.
export function cvHtml(lang, base = './') {
  const s = ui[lang], h = s.sections;
  const tr = (o) => (typeof o === 'string' ? o : o[lang]);
  const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  const tags = (p) => {
    const names = tagsOf(p, 'en');
    return `<p class="cv-tags">${tagsOf(p, lang).map((t, i) => `<span style="--flag:${FLAGS[flagOf.get(names[i])]}">${esc(t)}</span>`).join(' ')}</p>`;
  };
  const stack = (p) => `<p class="cv-stack"><b>${s.madeWith}</b> ${p.stack.map((t) => `<span style="--tape:${TAPES[tapeOf.get(t)]}">${esc(t)}</span>`).join(' ')}</p>`;
  const foot = (p) => {
    const links = p.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${l.kind === 'repo' ? s.seeCode : s.seeSite}${pen('cv-go')}</a>`);
    const status = p.soon ? s.soon : p.private ? s.private : '';
    return links.length || status ? `<p class="cv-links">${links.join('')}${status ? `<em>${status}</em>` : ''}</p>` : '';
  };
  const card = (p) => `
    <li class="cv-card">${tags(p)}<h3>${esc(p.title)}</h3>
      <p>${esc(tr(p.summary))}</p>${list(tr(p.features))}${stack(p)}${foot(p)}</li>`;
  const entry = (p) => `
    <article class="cv-entry"><h3>${esc(p.title)}</h3>${tags(p)}
      <p>${esc(tr(p.summary))}</p>${stack(p)}${foot(p)}</article>`;
  const work = projects.filter((p) => !p.free);

  return `
    <header class="cv-head">
      <img src="${base}images/cv-photo.jpg" width="132" height="132" alt="Facundo Sorasio">
      <div><h1>Facundo Sorasio</h1><p>${s.tagline}</p>
        <ul>${contact.map((c) => `<li><a href="${esc(c.url)}" target="_blank" rel="noopener">${ICONS[c.label]}<span>${esc(c.value)}</span></a></li>`).join('')}</ul></div>
    </header>
    <h2>${h.about}</h2>${tr(about).map((p) => `<p>${esc(p)}</p>`).join('')}<p>${s.contactLead}</p>
    <h2>${h.experience}</h2>${experience.map((e) => `
      <article class="cv-entry"><h3>${esc(tr(e.title))}</h3><p class="cv-date">${esc(e.date)}</p>${list(tr(e.points))}</article>`).join('')}
    <h2>${h.education}</h2>
      <article class="cv-entry"><h3>${esc(tr(education.title))}</h3><p class="cv-date">${esc(tr(education.date))}</p><p>${esc(tr(education.place))}</p></article>
    <h2 id="cv-work">${h.projects}</h2>
      <div class="cv-work">
        <button type="button" data-step="-1" aria-label="${s.prev}">${pen('')}</button>
        <ul class="cv-cards" aria-labelledby="cv-work">${work.filter((p) => p.featured).map(card).join('')}<li class="cv-flap" aria-hidden="true"><i></i></li></ul>
        <button type="button" data-step="1" aria-label="${s.next}">${pen('')}</button>
        <p class="cv-count" aria-hidden="true"></p>
      </div>
    <h2>${s.more}</h2>${work.filter((p) => !p.featured).map(entry).join('')}
    <h2>${h.skills}</h2>
      <dl>${cards.map((c) => `<div><dt><i class="theme-${c.theme}"></i>${esc(c.name)}</dt><dd>${esc(c.items.join(', '))}</dd></div>`).join('')}</dl>
    <h2>${h.free}</h2><p>${s.freeLead}</p>${projects.filter((p) => p.free).map(entry).join('')}`;
}

// Deals blocks ({ h: height, head: is a heading }) onto sheets with `room` for text, `gap`
// apart, and returns the blocks' indexes per sheet. A heading always travels with the block
// after it. A block taller than a sheet gets one to itself, which grows to fit.
export function paginate(blocks, room, gap) {
  const sheets = [[]];
  let used = 0;
  for (let i = 0; i < blocks.length; i++) {
    const unit = blocks[i].head && blocks[i + 1] ? [i, ++i] : [i];
    const h = unit.reduce((sum, k) => sum + blocks[k].h, 0);
    if (used && used + gap + h > room) { sheets.push([]); used = 0; }
    used += h + (used ? gap : 0);
    sheets.at(-1).push(...unit);
  }
  return sheets;
}

const RULE = 28; // --rule in style.css
export function layOut(body) {
  const blocks = [...body.querySelectorAll('.cv-sheet > *')];
  if (!blocks.length) blocks.push(...body.children);
  const sheet = () => Object.assign(document.createElement('div'), { className: 'cv-sheet' });
  const first = sheet();
  first.append(...blocks);
  body.replaceChildren(first);
  // every block fills whole rows, so the text below it lands on the rules again
  for (const b of blocks) { b.style.minHeight = ''; b.style.minHeight = `${Math.ceil(b.offsetHeight / RULE) * RULE}px`; }
  const css = getComputedStyle(first);
  const height = Math.ceil(Math.max(first.offsetWidth * 1.414, 940) / RULE) * RULE; // A4; on phones, a long notepad sheet
  const room = height - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
  const dealt = paginate(blocks.map((b) => ({ h: b.offsetHeight, head: b.tagName === 'H2' })), room, RULE);
  body.replaceChildren(...dealt.map((ids) => {
    const el = sheet();
    el.style.minHeight = `${height}px`;
    el.append(...ids.map((i) => blocks[i]));
    return el;
  }));
}

// The paper of a w x h page bound along its top edge, `p` of the way (0 to 1) through being
// turned. Its bottom right corner is carried up and over: the crease is the line halfway
// between where the corner was and where it is now, and what lies past the crease shows its
// back, mirrored across it. The corner's path never pulls on the binding. For the last
// stretch the page, already lying above the pad, drops behind it.
export function fold(w, h, p) {
  const u = Math.min(1, Math.max(0.001, p / 0.76)), behind = Math.max(0, (p - 0.76) / 0.24);
  const dx = 2.4 * h * Math.min(1, w / h) * u * (1 - u), dy = 2 * h * u;
  const len = Math.hypot(dx, dy), nx = dx / len, ny = dy / len; // across the crease, towards the corner
  const at = w * nx + h * ny - len / 2; // where the crease is, along that direction
  const cut = (side) => {
    const box = [[0, 0], [w, 0], [w, h], [0, h]], out = [];
    box.forEach((a, i) => {
      const b = box[(i + 1) % 4], da = side * (a[0] * nx + a[1] * ny - at), db = side * (b[0] * nx + b[1] * ny - at);
      if (da >= 0) out.push(a);
      if (da * db < 0) out.push([0, 1].map((k) => a[k] + (b[k] - a[k]) * da / (da - db)));
    });
    return out;
  };
  const flat = Math.cos(behind * Math.PI / 2);
  return {
    front: cut(-1), back: cut(1),
    matrix: [1 - 2 * nx * nx, -2 * nx * ny * flat, -2 * nx * ny, (1 - 2 * ny * ny) * flat, 2 * at * nx, 2 * at * ny * flat],
    angle: Math.atan2(nx, -ny), crease: at - (w * nx + h * ny) / 2 // for the gradient that rounds the fold
  };
}

// The main projects are a notepad bound at the top. Next turns the page up and over the
// binding; previous brings it back from behind. With reduced motion the pages just change.
const TURN = 1150;
export function wireCarousel(root) {
  const work = root.querySelector('.cv-work'), pages = [...work.querySelectorAll('.cv-card')];
  const flap = work.querySelector('.cv-flap'), paper = flap.firstChild;
  const arrows = [...work.querySelectorAll('[data-step]')];
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const px = (n) => `${n.toFixed(1)}px`, polygon = (pts) => `polygon(${pts.map((q) => q.map(px).join(' ')).join(',')})`;
  let at = 0, frame = 0, turning = null;
  const settle = () => {
    cancelAnimationFrame(frame);
    if (turning) { turning.classList.remove('turning'); turning.style.clipPath = ''; turning = null; }
    flap.classList.remove('turning');
    pages.forEach((c) => c.classList.remove('under'));
  };
  const forth = (e) => e, back = (e) => 1 - e, peek = (e) => 0.09 * Math.sin(Math.PI * e);
  const turn = (page, way) => {
    const w = page.offsetWidth, h = page.offsetHeight;
    let t0;
    turning = page;
    const draw = (now) => {
      t0 ??= now;
      const k = Math.min(1, (now - t0) / TURN), e = (1 - Math.cos(Math.PI * k)) / 2;
      if (k === 1) return settle();
      const f = fold(w, h, way(e));
      page.style.clipPath = f.front.length ? polygon(f.front) : 'inset(100%)';
      paper.style.clipPath = polygon(f.back);
      paper.style.transform = `matrix(${f.matrix.map((n) => n.toFixed(5)).join(',')})`;
      paper.style.setProperty('--angle', `${f.angle.toFixed(4)}rad`);
      paper.style.setProperty('--crease', px(f.crease));
      page.classList.add('turning'); flap.classList.add('turning');
      frame = requestAnimationFrame(draw);
    };
    draw(performance.now());
  };
  const show = (to) => {
    if (!pages[to]) return;
    const from = at;
    settle();
    at = to;
    pages.forEach((c, i) => c.classList.toggle('on', i === at));
    // going back, the page on top stays in sight until the one coming over covers it
    if (from !== at && !still.matches) turn(pages[Math.min(from, at)], at < from ? back : forth);
    pages.forEach((c, i) => c.classList.toggle('under', !!turning && i === Math.max(from, at)));
    arrows[0].disabled = at === 0;
    arrows[1].disabled = at === pages.length - 1;
    work.querySelector('.cv-count').textContent = `${at + 1} / ${pages.length}`;
  };
  for (const b of arrows) {
    b.addEventListener('click', () => {
      show(at + +b.dataset.step);
      b.classList.remove('drawing'); void b.offsetWidth; b.classList.add('drawing');
    });
  }
  let x0 = 0, y0 = 0;
  work.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
  work.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0;
    if (Math.abs(dx) > 45 && Math.abs(dx) > 2 * Math.abs(dy)) show(at + (dx < 0 ? 1 : -1));
  }, { passive: true });
  show(0);
  // on first sight the arrows draw themselves and the corner lifts a little: a hint, which also
  // has the browser prepare the fold, so the first real turn doesn't stutter
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    arrows.forEach((b) => b.classList.add('drawing'));
    if (at || turning || still.matches || !pages[1]) return;
    turn(pages[0], peek);
    pages[1].classList.add('under');
  }, { threshold: 0.4 }).observe(work);
}
