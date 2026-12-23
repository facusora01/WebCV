// The HTML layer on top of the room: markers, the hint line, the top bar and the
// classic CV. Everything else is shown inside the room itself.
import { ui as STR, hotspots } from './content.js';
import { cvHtml, layOut, wireCarousel, esc } from './cv.js';

const $ = (s) => document.querySelector(s);
const coarse = matchMedia('(pointer: coarse)').matches;

function storedLang() {
  try { const l = localStorage.getItem('lang'); if (l === 'es' || l === 'en') return l; } catch {}
  return navigator.language.toLowerCase().startsWith('es') ? 'es' : 'en';
}

export function createUI({ audio, onFocus, onLang, onTermKey, onTermInput, termLine }) {
  let lang = storedLang();
  let mode = 'door';
  const markers = {};
  const cv = $('#cv'), termInput = $('#term-input'), handleBtn = $('#handle-btn');
  // called every frame for every marker: touch the DOM only when something changed
  const placed = new Map();
  function place(el, x, y, visible) {
    const p = placed.get(el) || placed.set(el, {}).get(el);
    if (visible !== p.visible) { el.classList.toggle('hidden', !visible); p.visible = visible; }
    if (!visible) return; // a hidden one keeps its place while it fades out
    const tf = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    if (tf !== p.tf) { el.style.transform = tf; p.tf = tf; }
  }
  const s = () => STR[lang];
  const tr = (o) => (typeof o === 'string' ? o : o[lang]);

  // ---------- classic CV (see cv.js) ----------
  function renderCV() {
    $('#cv-body').innerHTML = cvHtml(lang, import.meta.env.BASE_URL);
    if (cv.hidden) return;
    layOut($('#cv-body'));
    wireCarousel(cv);
  }
  // the text's height changes with the sheet's width, and once the handwriting font arrives
  let cvWidth = innerWidth;
  let moves = [], late = false; // sheets on the move aren't dealt again until they land
  const relay = () => { if (moves.length) late = true; else if (!cv.hidden) layOut($('#cv-body')); };
  addEventListener('resize', () => { if (innerWidth !== cvWidth) { cvWidth = innerWidth; relay(); } });
  document.fonts.addEventListener('loadingdone', relay);
  // Going in, you look down at the floor: the room slides up, the parquet comes from below and
  // the sheets on screen drop onto it. Going out, you look up again: the floor sinks in one
  // piece, its sheets lying on it, and the room comes back down. Turning around halfway, each
  // thing leaves from where it is. The room stands still meanwhile (see main.js).
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(0.4, 0, 0.25, 1)', UP = '0 -40%', DOWN = '0 100%', HOME = '0 0';
  let cvOpen = false;
  function landed() {
    if (moves.some((m) => m.playState !== 'finished')) return;
    cv.hidden = !cvOpen;
    document.body.classList.toggle('cv-open', cvOpen);
    document.body.classList.remove('cv-moving');
    for (const m of moves.splice(0)) m.cancel();
    if (late) { late = false; relay(); }
  }
  function turnCV(open) {
    if (open === cvOpen) return;
    cvOpen = open;
    if (still.matches || document.body.classList.contains('no-webgl')) return landed();
    document.body.classList.add('cv-open', 'cv-moving');
    const fresh = !moves.length;
    const slide = (el, from, to) => moves.push(el.animate([{ translate: fresh ? from : getComputedStyle(el).translate }, { translate: to }], { duration: 650, easing: EASE, fill: 'forwards' }));
    slide($('#scene'), open ? HOME : UP, open ? UP : HOME);
    slide(cv, open ? DOWN : HOME, open ? HOME : DOWN);
    if (fresh && open) {
      [...cv.querySelectorAll('.cv-sheet')].filter((el) => el.offsetTop < innerHeight).forEach((el, i) => {
        const side = i % 2 ? 1 : -1;
        moves.push(el.animate([{ translate: `${side * 40}px -70vh`, rotate: `${side * 9}deg` }, { translate: HOME, rotate: '0deg' }], { duration: 600, delay: 200 + i * 110, easing: EASE, fill: 'backwards' }));
      });
    }
    for (const m of moves) m.onfinish = landed;
  }
  // A note under the classic CV's button, for whoever would rather read than explore. It
  // blocks nothing, goes away on its own, and never comes back for someone who has seen it.
  const tip = $('#cv-tip');
  let tipSeen = false;
  try { tipSeen = !!localStorage.getItem('cvTip'); } catch {}
  function endTip() {
    tip.classList.remove('on');
    tipSeen = true;
    try { localStorage.setItem('cvTip', '1'); } catch {}
  }
  tip.addEventListener('click', openCV);

  function openCV() {
    endTip();
    if (cv.hidden) {
      cv.hidden = false; // shown first: the carousel measures itself
      renderCV();
    }
    turnCV(true);
    $('#cv-close').focus({ preventScroll: true });
  }
  const closeCV = () => turnCV(false);
  $('#btn-cv').addEventListener('click', openCV);
  $('#cv-close').addEventListener('click', closeCV);
  $('#cv-print').addEventListener('click', () => print());

  // ---------- terminal input ----------
  // The line being typed lives in the text field, so phone keyboards (with their
  // predictions and backspace) edit it like any other field; every change is mirrored
  // into the terminal. Enter, Tab, history and shortcuts come from keydown, after which
  // the field is set back to the terminal's line.
  const syncTerm = () => { termInput.value = termLine(); };
  const termKey = (e) => { const used = onTermKey(e); syncTerm(); return used; };
  termInput.addEventListener('input', () => onTermInput(termInput.value));
  // phone keyboards that don't send an Enter keydown still submit the form
  $('#term-form').addEventListener('submit', (e) => { e.preventDefault(); termKey({ key: 'Enter' }); });
  const EDIT = ['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Home', 'End'];
  addEventListener('keydown', (e) => {
    if (mode === 'terminal') {
      if (document.activeElement !== termInput) termInput.focus({ preventScroll: true });
      if ((e.key.length === 1 || EDIT.includes(e.key)) && !e.ctrlKey && !e.metaKey) return; // the field handles it
      if (termKey(e)) e.preventDefault();
      return;
    }
    if (e.key === 'Escape') {
      if (cvOpen && !document.body.classList.contains('no-webgl')) closeCV();
      else onTermKey(e); // the scene treats Escape as "step back"
    }
  });

  let hintShown = false;

  // ---------- i18n ----------
  const hints = {
    door: () => (coarse ? s().knockTouch : s().knock),
    room: () => (coarse ? s().hintTouch : s().hint),
    zone: () => s().zoneHint,
    screen: () => s().screenHint,
    terminal: () => s().termHint,
    inspect: () => s().inspectHint,
    look: () => s().lookHint,
    wallet: () => (coarse ? s().walletHintTouch : s().walletHint),
    entering: () => ''
  };
  function applyLang() {
    document.documentElement.lang = lang;
    document.querySelectorAll('[data-t]').forEach((el) => { el.textContent = s()[el.dataset.t]; });
    $('#hint').textContent = hints[mode]();
    document.querySelectorAll('.lang-switch [data-lang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    for (const [id, m] of Object.entries(markers)) m.querySelector('span').textContent = tr(hotspots[id].label);
    if (!cv.hidden) renderCV();
    onLang(lang);
  }
  for (const sw of document.querySelectorAll('.lang-switch')) sw.addEventListener('click', (e) => {
    const next = e.target.closest('[data-lang]')?.dataset.lang;
    if (!next || next === lang) return;
    lang = next;
    try { localStorage.setItem('lang', lang); } catch {}
    applyLang();
  });

  // ---------- sound ----------
  const soundButtons = document.querySelectorAll('.btn-sound'); // in the room and in the classic CV
  function syncSound() { for (const b of soundButtons) b.setAttribute('aria-pressed', String(audio.on())); }
  for (const b of soundButtons) b.addEventListener('click', () => { audio.toggle(); syncSound(); });
  // the music starts on its own with the visitor's first click or key (browsers don't
  // let a page play sound before that); a first click on the sound button decides itself
  const autoplay = (e) => {
    removeEventListener('pointerdown', autoplay, true);
    removeEventListener('keydown', autoplay, true);
    if (!audio.on() && !e.target.closest?.('.btn-sound')) { audio.set(true); syncSound(); }
  };
  addEventListener('pointerdown', autoplay, true);
  addEventListener('keydown', autoplay, true);

  // the handle marker is a real button, so the door also opens from the keyboard
  $('#handle-btn').addEventListener('click', () => $('#scene').dispatchEvent(new CustomEvent('open-door')));

  // ---------- the terminal panel on phones ----------
  // Buttons for the keys a phone keyboard lacks; they keep the keyboard open (except Exit).
  for (const b of document.querySelectorAll('.term-keys button')) {
    b.addEventListener('pointerdown', (e) => e.preventDefault());
    b.addEventListener('click', () => {
      if (b.dataset.k !== 'kbd') termKey({ key: b.dataset.k });
      if (b.dataset.k !== 'Escape') termInput.focus({ preventScroll: true });
    });
  }
  const panel = $('.term-panel'), termOut = $('#term-out');
  termOut.addEventListener('click', () => termInput.focus({ preventScroll: true })); // brings the keyboard back
  // keep the panel over what the keyboard leaves visible
  const vv = window.visualViewport;
  const fitPanel = () => { if (vv) { panel.style.top = `${vv.offsetTop}px`; panel.style.height = `${vv.height}px`; } };
  vv?.addEventListener('resize', fitPanel);
  vv?.addEventListener('scroll', fitPanel);
  let termShown = '';
  const line = (t, c) => { const el = document.createElement('span'); el.className = c; el.textContent = t; return el; };
  // what the terminal shows, as text: called every frame while it is open; redraws only on change
  function termView(term) {
    const key = `${term.lines.length}|${term.lines.at(-1)?.t}|${term.prompt()}|${term.input}`;
    if (key === termShown) return;
    termShown = key;
    const out = [];
    for (const l of term.lines) {
      if (l.c === 'cmd') { const p = l.t.indexOf('$') + 1; out.push(line(l.t.slice(0, p), 'prompt'), line(`${l.t.slice(p)}\n`, 'cmd')); }
      else out.push(line(`${l.t}\n`, l.c));
    }
    out.push(line(term.prompt(), 'prompt'), line(` ${term.input}`, 'cmd'), line('▌', 'cursor'));
    termOut.replaceChildren(...out);
    termOut.scrollTop = termOut.scrollHeight;
  }

  applyLang();

  return {
    lang: () => lang,
    ready: () => cv.hidden,
    focusTerminal: () => { syncTerm(); termInput.focus({ preventScroll: true }); },
    termView: (term) => { if (coarse) termView(term); },
    setMode(m) {
      mode = m;
      document.body.dataset.mode = m;
      $('#hint').textContent = hints[m]();
      // the hint line shows at the door and for 4 s once you are in the room; then it is gone
      if (m === 'room' && !hintShown) {
        hintShown = true;
        setTimeout(endTip, 8000);
        document.body.classList.remove('hint-off');
        setTimeout(() => document.body.classList.add('hint-off'), 4000);
      } else if (m !== 'door' && m !== 'room') document.body.classList.add('hint-off');
      if (!['door', 'entering', 'room'].includes(m)) endTip(); // already exploring
      if (m !== 'terminal') termInput.blur();
    },
    buildMarkers(ids) {
      const wrap = $('#markers');
      for (const id of ids) {
        const b = document.createElement('button');
        b.className = 'marker';
        b.innerHTML = `<i></i><span>${esc(tr(hotspots[id].label))}</span>`;
        b.addEventListener('click', () => onFocus(id));
        b.addEventListener('pointerenter', () => b.classList.add('hot'));
        b.addEventListener('pointerleave', () => b.classList.remove('hot'));
        wrap.appendChild(b);
        markers[id] = b;
      }
    },
    placeMarker(id, x, y, visible) { place(markers[id], x, y, visible); },
    placeHandle(x, y, visible) { place(handleBtn, x, y, visible); },
    // MotiBot's speech bubble (and yours, burnt by the mate): say() sets the phrase, placeBubble() keeps it in place
    say(p) {
      const b = $('#bubble');
      b.textContent = tr(p);
      if (!p.by) return;
      const by = document.createElement('small');
      by.textContent = `— ${p.by}`;
      b.append(by);
    },
    placeBubble(x, y, visible) { place($('#bubble'), x, y, visible); },
    hover(id) {
      for (const [k, m] of Object.entries(markers)) m.classList.toggle('hot', k === id);
      handleBtn.classList.toggle('hot', id === 'handle');
    },
    loaded() {
      document.body.classList.add('loaded');
      if (!tipSeen) tip.classList.add('on');
      // the classic CV's fonts, ahead of time: arriving late they would deal its sheets again mid-move
      for (const f of ["16px 'Shantell Sans'", "600 16px 'Shantell Sans'", "700 16px 'Shantell Sans'", "16px 'Mansalva'"]) document.fonts.load(f);
    },
    noWebgl() {
      document.body.classList.add('no-webgl', 'loaded');
      openCV();
      $('#cv-note').textContent = s().noWebgl;
    },
    syncSound
  };
}
