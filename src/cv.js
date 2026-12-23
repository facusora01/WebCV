// The classic CV: the accessible, no-3D version of everything, read top to bottom like a
// PDF and printable as one. It looks like the notebook in the backpack, open on the floor.
import { ui, about, projects, experience, cards, education, contact } from './content.js';

export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cvHtml(lang, base = './') {
  const s = ui[lang], h = s.sections;
  const tr = (o) => (typeof o === 'string' ? o : o[lang]);
  const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
  const tags = (p) => `<p class="cv-tags">${tr(p.tag).split(' · ').map((t) => `<span>${esc(t)}</span>`).join(' ')}</p>`;
  const foot = (p) => {
    const links = p.links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${l.kind === 'repo' ? s.repo : s.live}</a>`);
    const status = p.soon ? s.soon : p.private ? s.private : '';
    return links.length || status ? `<p class="cv-links">${links.join('')}${status ? `<em>${status}</em>` : ''}</p>` : '';
  };
  const stack = (p) => `<p class="cv-stack">${esc(p.stack.join(' · '))}</p>`;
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
    <section><h2>${h.about}</h2>${tr(about).map((p) => `<p>${esc(p)}</p>`).join('')}<p>${s.contactLead}</p></section>
    <section><h2>${h.experience}</h2>${experience.map((e) => `
      <article class="cv-entry"><h3>${esc(tr(e.title))}</h3><p class="cv-date">${esc(e.date)}</p>${list(tr(e.points))}</article>`).join('')}</section>
    <section><h2>${h.education}</h2>
      <article class="cv-entry"><h3>${esc(tr(education.title))}</h3><p class="cv-date">${esc(tr(education.date))}</p><p>${esc(tr(education.place))}</p></article></section>
    <section class="cv-work"><div class="cv-row"><h2 id="cv-work">${h.projects}</h2>
        <div class="cv-arrows"><button type="button" data-step="-1" aria-label="${s.prev}">←</button><button type="button" data-step="1" aria-label="${s.next}">→</button></div></div>
      <ul class="cv-cards" tabindex="0" aria-labelledby="cv-work">${work.filter((p) => p.featured).map(card).join('')}</ul></section>
    <section><h2>${s.more}</h2>${work.filter((p) => !p.featured).map(entry).join('')}</section>
    <section><h2>${h.skills}</h2>
      <dl>${cards.map((c) => `<div><dt><i class="theme-${c.theme}"></i>${esc(c.name)}</dt><dd>${esc(c.items.join(', '))}</dd></div>`).join('')}</dl></section>
    <section><h2>${h.free}</h2><p>${s.freeLead}</p>${projects.filter((p) => p.free).map(entry).join('')}</section>`;
}

// The arrows move the row of cards one card at a time, and fade at each end.
export function wireCarousel(root) {
  const row = root.querySelector('.cv-cards'), arrows = [...root.querySelectorAll('[data-step]')];
  const sync = () => {
    arrows[0].disabled = row.scrollLeft < 4;
    arrows[1].disabled = row.scrollLeft > row.scrollWidth - row.clientWidth - 4;
  };
  for (const b of arrows) b.addEventListener('click', () => row.scrollBy({ left: b.dataset.step * (row.children[1].offsetLeft - row.children[0].offsetLeft) }));
  row.addEventListener('scroll', sync, { passive: true });
  sync();
}
