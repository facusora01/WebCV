// The classic CV: the accessible, no-3D version of everything, read top to bottom like a
// PDF and printable as one. It looks like sheets torn from the backpack's notebook, laid on
// the parquet one below the other.
import { ui, about, projects, experience, cards, education, contact } from './content.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Each tag is a sticky flag, and its colour says what kind of work it is (by its English name).
const FLAGS = {
  ai: ['AI', 'Voice', 'Bot'], play: ['GameDev', 'Game', 'Minecraft mod', 'Project Zomboid mod'],
  web: ['Web', 'Full-stack', 'E-commerce', 'SaaS', 'CMS'], study: ['Research', 'Simulation', 'Security', 'Data']
};
const flag = (tag) => Object.keys(FLAGS).find((k) => FLAGS[k].includes(tag)) || 'other';

// pen strokes: an arrow drawn in two goes, shaft and head
const pen = (cls) => `<svg class="${cls}" viewBox="0 0 64 40" aria-hidden="true"><path pathLength="1" d="M4 23C15 17 25 27 36 21S52 19 59 19"/><path pathLength="1" d="M43 6c4 6 10 10 17 13-7 3-12 8-15 15"/></svg>`;

// Returns the blocks in reading order; layOut() deals them onto sheets.
export function cvHtml(lang, base = './') {
  const s = ui[lang], h = s.sections;
  const tr = (o) => (typeof o === 'string' ? o : o[lang]);
  const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  const tags = (p) => {
    const kinds = p.tag.en.split(' · ').map(flag);
    return `<p class="cv-tags">${tr(p.tag).split(' · ').map((t, i) => `<span class="flag-${kinds[i]}">${esc(t)}</span>`).join(' ')}</p>`;
  };
  const stack = (p) => `<p class="cv-stack"><b>${s.madeWith}</b> ${p.stack.map((t) => `<span>${esc(t)}</span>`).join(' ')}</p>`;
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
        <ul>${contact.map((c) => `<li><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.value)}</a></li>`).join('')}</ul></div>
    </header>
    <h2>${h.about}</h2>${tr(about).map((p) => `<p>${esc(p)}</p>`).join('')}<p>${s.contactLead}</p>
    <h2>${h.experience}</h2>${experience.map((e) => `
      <article class="cv-entry"><h3>${esc(tr(e.title))}</h3><p class="cv-date">${esc(e.date)}</p>${list(tr(e.points))}</article>`).join('')}
    <h2>${h.education}</h2>
      <article class="cv-entry"><h3>${esc(tr(education.title))}</h3><p class="cv-date">${esc(tr(education.date))}</p><p>${esc(tr(education.place))}</p></article>
    <h2 id="cv-work">${h.projects}</h2>
      <div class="cv-work">
        <button type="button" data-step="-1" aria-label="${s.prev}">${pen('')}</button>
        <ul class="cv-cards" tabindex="0" aria-labelledby="cv-work">${work.filter((p) => p.featured).map(card).join('')}</ul>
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
  const height = Math.max(first.offsetWidth * 1.414, 940); // A4; on phones, a long notepad sheet
  const room = height - parseFloat(css.paddingTop) - parseFloat(css.paddingBottom);
  const dealt = paginate(blocks.map((b) => ({ h: b.offsetHeight, head: b.tagName === 'H2' })), room, RULE);
  body.replaceChildren(...dealt.map((ids) => {
    const el = sheet();
    el.style.minHeight = `${height}px`;
    el.append(...ids.map((i) => blocks[i]));
    return el;
  }));
}

// The pen arrows at the sides turn one card at a time; each stroke is drawn again when used.
export function wireCarousel(root) {
  const work = root.querySelector('.cv-work'), row = work.querySelector('.cv-cards'), count = work.querySelector('.cv-count');
  const arrows = [...work.querySelectorAll('[data-step]')];
  const step = () => row.children[1].offsetLeft - row.children[0].offsetLeft;
  const sync = () => {
    const at = Math.round(row.scrollLeft / step());
    arrows[0].disabled = at <= 0;
    arrows[1].disabled = at >= row.children.length - 1;
    count.textContent = `${at + 1} / ${row.children.length}`;
  };
  for (const b of arrows) {
    b.addEventListener('click', () => {
      row.scrollBy({ left: b.dataset.step * step() });
      b.classList.remove('drawing'); void b.offsetWidth; b.classList.add('drawing');
    });
  }
  row.addEventListener('scroll', sync, { passive: true });
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { arrows.forEach((b) => b.classList.add('drawing')); io.disconnect(); } }, { threshold: 0.4 }).observe(work);
  sync();
}
