// In-world UI: every piece of information lives on a screen or an object in the
// room. A screen is a canvas texture plus a list of clickable rectangles that the
// app registers while it draws. Pages are flat textures for the "inspect" view
// (cards, the name tag, the ear tag, the notebook).
import * as THREE from 'three';
import { projects, about, experience, education, cards, contact, screenText } from './content.js';

const MONO = '"JetBrains Mono", ui-monospace, monospace';
const SERIF = '"Fraunces", Georgia, serif';
const SANS = 'Inter, system-ui, sans-serif';
const HAND = '"Caveat", "Segoe Print", cursive';
const P = (id) => projects.find((p) => p.id === id);

// what time it is in Facundo's room, whatever the visitor's own time zone
const baClock = new Intl.DateTimeFormat('es-AR', { timeZone: 'America/Argentina/Buenos_Aires', hour: '2-digit', minute: '2-digit', hour12: false });
export const baTime = () => baClock.format(new Date());

// How dark it is there now: 0 by day, 1 at night, in between at dawn and dusk. Sunrise and
// sunset follow the seasons (about 5:40 and 20:10 in December, 8:00 and 18:00 in June).
const baParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Argentina/Buenos_Aires', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
export function baNight(date = new Date()) {
  const p = Object.fromEntries(baParts.formatToParts(date).map((x) => [x.type, +x.value]));
  const h = p.hour + p.minute / 60;
  const season = Math.cos((((p.month - 1) * 30.44 + p.day - 355) / 365) * 2 * Math.PI); // 1 at midsummer, -1 at midwinter
  const rise = 6.9 - 1.2 * season, set = 19.1 + 1.05 * season;
  const s = (a, b) => THREE.MathUtils.smoothstep(h, a, b);
  return 1 - s(rise - 0.5, rise + 0.3) * (1 - s(set - 0.2, set + 0.7));
}

// Draws `text` wrapped to maxW; returns the y after the last line.
export function wrap(ctx, text, x, y, maxW, lh, maxLines = 99) {
  let line = '', n = 0;
  for (const word of String(text).split(' ')) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      if (++n >= maxLines) { ctx.fillText(line + '…', x, y); return y + lh; }
      ctx.fillText(line, x, y); y += lh; line = word;
    } else line = test;
  }
  if (line) { ctx.fillText(line, x, y); y += lh; }
  return y;
}
// draws img into the box like CSS object-fit: cover (cropped, never stretched)
export function drawCover(ctx, img, x, y, w, h, iw = img.width, ih = img.height) {
  const s = Math.max(w / iw, h / ih);
  const sw = w / s, sh = h / s;
  ctx.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}

function chips(ctx, items, x, y, maxW, { font = `18px ${MONO}`, fg = '#8fd6b8', bg = 'rgba(143,214,184,0.12)', h = 30 } = {}) {
  ctx.font = font;
  let cx = x;
  for (const it of items) {
    const w = ctx.measureText(it).width + 20;
    if (cx + w > x + maxW) { cx = x; y += h + 8; }
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(cx, y, w, h, 6); ctx.fill();
    ctx.fillStyle = fg; ctx.fillText(it, cx + 10, y + h * 0.68);
    cx += w + 8;
  }
  return y + h + 12;
}

// A canvas texture with clickable regions. app.draw(ui) is called on every redraw.
// dpr: canvas pixels per layout pixel; every redraw uploads the whole canvas, so
// screens that are only read from afar or redraw often should keep it low.
const PAGE_DPR = 1.5;
export function makeScreen(w, h, app, getLang, dpr = 2) {
  const canvas = document.createElement('canvas');
  canvas.width = w * dpr; canvas.height = h * dpr;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const hits = [];
  const screen = {
    tex, app,
    redraw(t = screen.t || 0) {
      screen.t = t;
      hits.length = 0;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const L = getLang();
      app.draw({ ctx, w, h, t, L, T: screenText[L], btn: (x, y, bw, bh, fn) => hits.push({ x, y, bw, bh, fn }) });
      tex.needsUpdate = true;
    },
    click(u, v) {
      const x = u * w, y = (1 - v) * h;
      for (let i = hits.length - 1; i >= 0; i--) {
        const b = hits[i];
        if (x >= b.x && x <= b.x + b.bw && y >= b.y && y <= b.y + b.bh) { b.fn(); screen.redraw(); return true; }
      }
      return false;
    }
  };
  screen.redraw();
  return screen;
}

const openUrl = (url) => window.open(url, '_blank', 'noopener');

// ---------- the TV: a start screen, the hobby projects behind it, and a Minecraft menu ----------
// Seen from the room it holds the start screen; walking up to it, the start screen slides up
// like a phone's and leaves the menu. They are two textures, and room.js slides one over the
// other: drawing the slide on a canvas would upload the whole screen on every frame.
const HOBBIES = ['leaguedt', 'automatch', 'readingmarathon', 'vhshighlighter', 'shapeshifter', 'letitride'];
export function tvApp() {
  const app = { mode: 'console', sel: 0, focused: false };
  app.setMode = (m) => { app.mode = m; app.sel = 0; };
  app.draw = (u) => {
    if (app.mode === 'mods') drawMods(u, app, ['stackstorage', 'moblevel', 'babyneeds']);
    else drawHobbies(u, app, HOBBIES);
  };
  return app;
}

// The start screen: sunset over the pampas, with a windmill, and the time in the room.
export function drawStart({ ctx, w, h, T }) {
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.8);
  for (const [at, c] of [[0, '#221f3d'], [0.45, '#6d4a78'], [0.75, '#e98ea0'], [1, '#ffcf8a']]) sky.addColorStop(at, c);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,236,200,0.22)'; ctx.beginPath(); ctx.arc(700, 446, 148, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff0cf'; ctx.beginPath(); ctx.arc(700, 446, 104, 0, 7); ctx.fill();
  const land = (color, y, ...hills) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(0, y);
    for (let i = 0; i < hills.length; i += 4) ctx.quadraticCurveTo(...hills.slice(i, i + 4));
    ctx.lineTo(w, h); ctx.fill();
  };
  land('#a45f7c', 462, 240, 420, 520, 458, 780, 492, w, 440);
  land('#5b3a62', 500, 300, 520, 560, 492, 820, 462, w, 498);
  // the windmill: a lattice tower, its wheel and its tail
  const ink = '#1b1833', x = 872, y = 268;
  ctx.strokeStyle = ink; ctx.lineCap = 'round'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x - 36, 530); ctx.moveTo(x, y); ctx.lineTo(x + 36, 530);
  for (let k = 1; k < 5; k++) { // each brace crosses to the other leg
    const a = k * 7.2, b = (k + 1) * 7.2, ya = y + a * 7.28, yb = y + b * 7.28;
    ctx.moveTo(x - a, ya); ctx.lineTo(x + b, yb); ctx.moveTo(x + a, ya); ctx.lineTo(x - b, yb);
  }
  ctx.stroke();
  ctx.fillStyle = ink;
  ctx.beginPath(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 78, y - 22); ctx.lineTo(x + 78, y + 22); ctx.lineTo(x, y + 4); ctx.fill();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, p = (r, d) => [x + Math.cos(a + d) * r, y + Math.sin(a + d) * r];
    ctx.beginPath(); ctx.moveTo(...p(14, 0)); ctx.lineTo(...p(62, -0.17)); ctx.lineTo(...p(62, 0.13)); ctx.fill();
  }
  land(ink, 548, 260, 508, 540, 536, 800, 560, w, 516);
  ctx.fillStyle = '#f3ead8';
  ctx.font = `600 150px ${SERIF}`; ctx.fillText(baTime(), 52, 176);
  ctx.font = `600 40px ${SANS}`; ctx.fillText(T.games, 60, 244);
}

// Each project's cover: its accent, its background, and its real icon (`img`, in
// public/images/hobbies/; `fill`: cropped to fill the box) or a drawing in a 100 x 100 box.
const COVERS = {
  leaguedt: { accent: '#4cd9c4', bg: '#0a323c', draw: (c) => { // the app has no icon: its name, as in its title bar
    c.font = `700 21px ${SANS}`; const w = c.measureText('League').width, x = 50 - c.measureText('LeagueDT').width / 2;
    c.fillStyle = '#0ac8b9'; c.fillText('League', x, 57); c.fillStyle = '#c8aa6e'; c.fillText('DT', x + w, 57);
  } },
  automatch: { accent: '#8fd6b8', bg: '#f3ead8', img: true },
  readingmarathon: { accent: '#ffcf8a', bg: '#26262a', img: true, fill: true },
  vhshighlighter: { accent: '#f4b393', bg: '#2f3b42', img: true },
  shapeshifter: { accent: '#a69cd9', bg: '#a69cd9', draw: (c) => { // a voice
    c.strokeStyle = '#15132a'; c.lineWidth = 7; c.beginPath();
    [14, 34, 62, 88, 50, 72, 30, 12].forEach((k, i) => { c.moveTo(11 + i * 11.2, 50 - k / 2); c.lineTo(11 + i * 11.2, 50 + k / 2); });
    c.stroke();
  } },
  letitride: { accent: '#ff9d8a', bg: '#1d5a43', draw: (c) => { // a roulette wheel
    const ring = (r, color) => { c.fillStyle = color; c.beginPath(); c.arc(50, 50, r, 0, 7); c.fill(); };
    ring(48, '#e0b45c');
    for (let i = 0; i < 18; i++) {
      c.fillStyle = i ? (i % 2 ? '#c8372d' : '#1b1a22') : '#2f9e62';
      c.beginPath(); c.moveTo(50, 50); c.arc(50, 50, 44, (i - 0.5) * Math.PI / 9, (i + 0.5) * Math.PI / 9); c.fill();
    }
    ring(27, '#e0b45c'); ring(24, '#6b3f22'); ring(7, '#e0b45c');
    c.fillStyle = '#fff6e6'; c.beginPath(); c.arc(76, 24, 5, 0, 7); c.fill();
  } }
};
// loads the real icons; calls onload after each one
export function loadCovers(onload) {
  for (const [id, c] of Object.entries(COVERS)) if (c.img) {
    c.img = Object.assign(new Image(), { onload, src: `${import.meta.env.BASE_URL}images/hobbies/${id}.webp` });
  }
}
// fills the box (rounded) with the project's cover; the icon takes `k` of its shorter side
function cover(ctx, id, x, y, w, h, radius, k) {
  const c = COVERS[id], s = Math.min(w, h) * k, x1 = x + (w - s) / 2, y1 = y + (h - s) / 2;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x, y, w, h, radius); ctx.clip();
  ctx.fillStyle = c.bg; ctx.fillRect(x, y, w, h);
  if (c.img?.naturalWidth) { if (c.fill) drawCover(ctx, c.img, x, y, w, h); else ctx.drawImage(c.img, x1, y1, s, s); }
  if (c.draw) { ctx.translate(x1, y1); ctx.scale(s / 100, s / 100); ctx.lineCap = ctx.lineJoin = 'round'; c.draw(ctx); }
  ctx.restore();
}

// The hobby projects like a TV's own menu: the chosen one large, all of them in a row below.
function drawHobbies(u, app, ids) {
  const { ctx, w, h, L, T } = u, id = ids[app.sel], p = P(id), x0 = 48;
  ctx.fillStyle = '#15132a'; ctx.fillRect(0, 0, w, h);
  cover(ctx, id, 648, 32, 328, 368, 22, 0.86);
  ctx.fillStyle = '#b9b4c9'; ctx.font = `600 22px ${SANS}`; ctx.fillText(T.games, x0, 52);
  ctx.textAlign = 'right'; ctx.fillText(baTime(), 616, 52); ctx.textAlign = 'left';
  ctx.fillStyle = '#f3ead8'; ctx.font = `600 56px ${SERIF}`; ctx.fillText(p.title, x0, 126);
  ctx.fillStyle = COVERS[id].accent; ctx.font = `20px ${MONO}`; ctx.fillText(p.tag[L], x0, 162);
  ctx.fillStyle = '#e4dccb'; ctx.font = `22px ${SANS}`;
  wrap(ctx, p.summary[L], x0, 204, 568, 30, 5);
  let x = x0;
  if (p.links[0]) {
    ctx.font = `600 20px ${SANS}`;
    const bw = ctx.measureText(T.repo).width + 40;
    ctx.fillStyle = '#f3ead8'; ctx.beginPath(); ctx.roundRect(x, 354, bw, 46, 23); ctx.fill();
    ctx.fillStyle = '#15132a'; ctx.fillText(T.repo, x + 20, 384);
    u.btn(x, 354, bw, 46, () => openUrl(p.links[0].url));
    x += bw + 16;
  }
  chips(ctx, p.stack, x, 362, 620 - x, { fg: '#e4dccb', bg: 'rgba(243,234,216,0.12)' });
  const gap = 16, cw = (w - 2 * x0 - gap * (ids.length - 1)) / ids.length, ch = 100, y = 438;
  ids.forEach((k, i) => {
    const cx = x0 + i * (cw + gap), sel = i === app.sel;
    cover(ctx, k, cx, y, cw, ch, 12, 0.92);
    if (sel) { ctx.strokeStyle = '#f3ead8'; ctx.lineWidth = 4; ctx.beginPath(); ctx.roundRect(cx - 6, y - 6, cw + 12, ch + 12, 17); ctx.stroke(); }
    ctx.fillStyle = sel ? '#f3ead8' : '#b9b4c9'; ctx.font = `600 16px ${SANS}`; ctx.textAlign = 'center';
    ctx.fillText(P(k).title, cx + cw / 2, y + ch + 30); ctx.textAlign = 'left';
    u.btn(cx - gap / 2, y - 8, cw + gap, ch + 46, () => { app.sel = i; });
  });
}

// A full-screen project sheet, shared by the screens.
function drawProjectSheet(u, p, { bg, accent, ink = '#f2f0ea', sub = '#b9b4c9', back, x0 = 40, top = 40, link = true }) {
  const { ctx, w, h, L, T } = u;
  ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
  let y = top;
  if (back) {
    ctx.font = `20px ${MONO}`; ctx.fillStyle = sub;
    ctx.fillText(`← ${T.back}`, x0, y + 16);
    u.btn(x0 - 10, y - 10, 300, 44, back);
    y += 50;
  }
  ctx.fillStyle = accent; ctx.font = `20px ${MONO}`; ctx.fillText(p.tag[L].toUpperCase(), x0, y + 10);
  if (link && p.links[0]) {
    const label = p.links[0].kind === 'repo' ? T.repo : T.visit;
    ctx.font = `bold 20px ${SANS}`;
    const bw = ctx.measureText(label).width + 40;
    ctx.fillStyle = accent; ctx.beginPath(); ctx.roundRect(w - bw - x0, y - 18, bw, 42, 21); ctx.fill();
    ctx.fillStyle = bg; ctx.fillText(label, w - bw - x0 + 20, y + 10);
    u.btn(w - bw - x0, y - 18, bw, 42, () => openUrl(p.links[0].url));
  }
  y += 52;
  ctx.fillStyle = ink; ctx.font = `600 48px ${SERIF}`; ctx.fillText(p.title, x0, y); y += 44;
  ctx.font = `21px ${SANS}`; ctx.fillStyle = sub;
  y = wrap(ctx, p.summary[L], x0, y, w - x0 * 2, 29, 7) + 6;
  y = chips(ctx, p.stack, x0, y, w - x0 * 2, { fg: accent }) + 22; // chips returns the row's bottom; text needs a baseline
  ctx.fillStyle = ink; ctx.font = `20px ${SANS}`;
  for (const f of p.features[L].slice(0, 3)) { if (y > h - 40) break; ctx.fillStyle = accent; ctx.fillText('›', x0, y); ctx.fillStyle = ink; y = wrap(ctx, f, x0 + 22, y, w - x0 * 2 - 22, 27, 2) + 4; }
  if (p.private || p.soon) { ctx.fillStyle = accent; ctx.font = `20px ${MONO}`; ctx.fillText(p.soon ? `⏳ ${T.soon}` : `🔒 ${T.private}`, x0, Math.min(y + 10, h - 30)); }
}

function drawMods(u, app, ids) {
  const { ctx, w, h, L, T } = u;
  // dirt background, Minecraft-menu style
  for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) {
    const n = (x * 7 + y * 13) % 5;
    ctx.fillStyle = ['#3b2a1d', '#46321f', '#33251a', '#4a3524', '#3f2d1e'][n]; ctx.fillRect(x, y, 32, 32);
  }
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffff55'; ctx.font = `bold 40px ${MONO}`;
  ctx.fillText(T.mods, w / 2, 62); ctx.textAlign = 'left';
  ids.forEach((id, i) => {
    const x = 40, y = 100 + i * 70, bw = 330, bh = 56, sel = i === app.sel;
    ctx.fillStyle = sel ? '#7a8fd6' : '#6b6b6b'; ctx.fillRect(x, y, bw, bh);
    ctx.fillStyle = sel ? '#c8d4ff' : '#9a9a9a'; ctx.fillRect(x, y, bw, 4); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(x, y + bh - 4, bw, 4);
    ctx.fillStyle = '#fff'; ctx.font = `bold 24px ${MONO}`; ctx.textAlign = 'center';
    ctx.fillText(P(id).title, x + bw / 2, y + 37); ctx.textAlign = 'left';
    u.btn(x, y, bw, bh, () => { app.sel = i; });
  });
  const p = P(ids[app.sel]);
  const x0 = 410, w0 = w - x0 - 40;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.fillRect(x0 - 16, 100, w0 + 32, h - 140);
  let y = 146;
  ctx.fillStyle = '#fff'; ctx.font = `bold 32px ${MONO}`; ctx.fillText(p.title, x0, y); y += 34;
  ctx.fillStyle = '#aaa'; ctx.font = `18px ${MONO}`; ctx.fillText(p.stack.join(' · '), x0, y); y += 38;
  ctx.fillStyle = '#e8e8e8'; ctx.font = `21px ${MONO}`;
  y = wrap(ctx, p.summary[L], x0, y, w0, 29, 6) + 8;
  for (const f of p.features[L].slice(0, 2)) { ctx.fillStyle = '#55ff55'; y = wrap(ctx, `+ ${f}`, x0, y, w0, 26, 2) + 2; }
  if (p.links[0]) {
    ctx.fillStyle = '#6b6b6b'; ctx.fillRect(x0, h - 96, 220, 44);
    ctx.fillStyle = '#fff'; ctx.font = `bold 20px ${MONO}`; ctx.fillText(T.repo, x0 + 20, h - 67);
    u.btn(x0, h - 96, 220, 44, () => openUrl(p.links[0].url));
  }
}

// ---------- monitor 2: a browser with the web projects ----------
// AILive's shortcut: its campfire in pixel art, drawn cell by cell in the village's own colours
const FIRE_ICON = [
  '................',
  '.......2........',
  '.......22.......',
  '......212.......',
  '......2112..2...',
  '.....21112..2...',
  '.....210112.....',
  '....2100012.....',
  '....2100012.....',
  '.....21012......',
  '..sWw.212.wWs...',
  '..swWWwwwWWws...',
  '...sswwwwwss....',
  '................',
];
const FIRE_COLORS = { 0: '#ffd864', 1: '#ef8a26', 2: '#c8361c', w: '#603d22', W: '#8d5e33', s: '#75757d' };

export function browserApp() {
  // a Windows-like desktop: the web projects are just shortcuts; one opens in a browser window.
  // AILive is a shortcut too, but it leaves the room: main.js sets app.launch, and while the
  // camera goes into the screen main.js darkens it; app.note is a line across it.
  const app = { open: null, note: null };
  const ids = ['martina', 'amankay', 'wantit'];
  const tints = { martina: '#e98ea0', amankay: '#5ab0a0', wantit: '#f2a65a' };
  const desk = (u) => {
    const { ctx, w, h } = u;
    // wallpaper: the misty forest from the photo
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#163a4a'); g.addColorStop(1, '#2f7a6a');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 28; i++) {
      const x = i * 40 + (i % 3) * 7, th = 120 + (i * 53) % 160;
      ctx.fillStyle = i % 2 ? '#0f2a30' : '#14353a';
      ctx.beginPath(); ctx.moveTo(x, h - 48); ctx.lineTo(x + 22, h - 48 - th); ctx.lineTo(x + 44, h - 48); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,240,200,0.8)'; ctx.beginPath(); ctx.arc(w - 160, 90, 22, 0, 7); ctx.fill();
    // taskbar with the real time
    ctx.fillStyle = 'rgba(20,24,32,0.85)'; ctx.fillRect(0, h - 48, w, 48);
    ctx.fillStyle = '#7aa7ff'; ctx.beginPath(); ctx.roundRect(w / 2 - 20, h - 40, 32, 32, 6); ctx.fill();
    ctx.fillStyle = '#e8ecf4'; ctx.font = `18px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(baTime(), w - 20, h - 18); ctx.textAlign = 'left';
    // desktop shortcuts
    ids.forEach((id, i) => {
      const x = 28, y = 24 + i * 112;
      ctx.fillStyle = tints[id]; ctx.beginPath(); ctx.roundRect(x + 14, y, 64, 64, 14); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = `bold 30px ${SANS}`; ctx.textAlign = 'center';
      ctx.fillText(P(id).title[0].toUpperCase(), x + 46, y + 44);
      ctx.font = `15px ${SANS}`; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 4;
      ctx.fillText(P(id).title, x + 46, y + 88);
      ctx.shadowBlur = 0; ctx.textAlign = 'left';
      u.btn(x, y, 92, 96, () => { app.open = id; });
    });
    {
      const x = 28, y = 24 + ids.length * 112, k = 3;
      ctx.fillStyle = '#142a20'; ctx.beginPath(); ctx.roundRect(x + 14, y, 64, 64, 14); ctx.fill();
      FIRE_ICON.forEach((row, j) => [...row].forEach((c, i) => {
        if (c === '.') return;
        ctx.fillStyle = FIRE_COLORS[c]; ctx.fillRect(x + 22 + i * k, y + 11 + j * k, k, k);
      }));
      ctx.fillStyle = '#fff'; ctx.font = `15px ${SANS}`; ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 4;
      ctx.fillText('AILive', x + 46, y + 88);
      ctx.shadowBlur = 0; ctx.textAlign = 'left';
      u.btn(x, y, 92, 96, () => app.launch?.());
    }
    if (!app.open) return;
    // the browser window with the project
    const p = P(app.open);
    const X = 150, Y = 26, W = w - 190, H = h - 92;
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.roundRect(X + 6, Y + 8, W, H, 12); ctx.fill();
    ctx.fillStyle = '#d7d2e2'; ctx.beginPath(); ctx.roundRect(X, Y, W, H, 12); ctx.fill();
    ctx.fillStyle = '#ece9f2'; ctx.beginPath(); ctx.roundRect(X + 12, Y + 8, 260, 34, 8); ctx.fill();
    ctx.fillStyle = '#2b2430'; ctx.font = `16px ${SANS}`; ctx.fillText(p.title, X + 26, Y + 31);
    ctx.fillStyle = '#e0534a'; ctx.beginPath(); ctx.arc(X + W - 24, Y + 24, 10, 0, 7); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = `bold 14px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText('×', X + W - 24, Y + 29); ctx.textAlign = 'left';
    u.btn(X + W - 44, Y + 4, 40, 40, () => { app.open = null; });
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(X + 12, Y + 48, W - 24, 30, 15); ctx.fill();
    ctx.fillStyle = '#6a6375'; ctx.font = `15px ${MONO}`;
    ctx.fillText(`🔒 ${(p.links[0]?.url || `${p.dir}.local`).replace(/^https?:\/\//, '')}`, X + 28, Y + 69);
    ctx.save();
    ctx.beginPath(); ctx.rect(X, Y + 86, W, H - 86); ctx.clip();
    ctx.translate(X, Y + 86);
    drawProjectSheet({ ...u, w: W, h: H - 86, btn: (x, y, bw, bh, fn) => u.btn(x + X, y + Y + 86, bw, bh, fn) }, p,
      { bg: '#f7f4fb', accent: '#7a4fd8', ink: '#2b2430', sub: '#5d566a', x0: 32, top: 22 });
    ctx.restore();
  };
  app.draw = (u) => {
    desk(u);
    const { ctx, w, h } = u;
    if (app.note) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(0, h / 2 - 40, w, 80);
      ctx.fillStyle = '#f4f0d8'; ctx.font = `26px ${MONO}`; ctx.textAlign = 'center'; ctx.fillText(app.note, w / 2, h / 2 + 9); ctx.textAlign = 'left';
    }
  };
  return app;
}

// ---------- the old laptop: the server ----------
export function serverApp() {
  const app = { sel: null, focused: false };
  const ids = ['motibot', 'vikunja', 'ailive', 'smarthome'];
  app.draw = (u) => {
    const { ctx, w, h, t, T } = u;
    if (app.sel != null) return drawProjectSheet(u, P(ids[app.sel]), { bg: '#0c0f14', accent: '#3ddc84', ink: '#e6efe9', sub: '#9aa9a2', back: () => { app.sel = null; } });
    ctx.fillStyle = '#0c0f14'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#3ddc84'; ctx.font = `22px ${MONO}`; ctx.fillText('sora@sora-srv:~$ pm2 list', 30, 50);
    ctx.fillStyle = '#6b7a74'; ctx.font = `18px ${MONO}`;
    ctx.fillText('name                 status    uptime', 30, 96);
    const rows = [['motibot', 0], ['vikunja-extra', 1], ['ailive', 2], ['smarthome', 3], ['amankay-server'], ['martina']];
    rows.forEach(([n, idx], i) => {
      const y = 136 + i * 50;
      const clickable = idx != null;
      if (clickable) { ctx.fillStyle = 'rgba(61,220,132,0.1)'; ctx.fillRect(20, y - 32, w - 40, 44); u.btn(20, y - 32, w - 40, 44, () => { app.sel = idx; }); }
      ctx.fillStyle = clickable ? '#e6efe9' : '#8a948f'; ctx.font = `20px ${MONO}`; ctx.fillText(n, 30, y);
      ctx.fillStyle = !app.focused || Math.sin(t * 3 + i) > -0.95 ? '#3ddc84' : '#0c0f14'; ctx.fillText('● online', 300, y); // blinks up close
      ctx.fillStyle = '#8a948f'; ctx.fillText(`${12 + i * 3}d`, 470, y);
      if (clickable) { ctx.fillStyle = '#3ddc84'; ctx.fillText('›', w - 50, y); }
    });
    ctx.fillStyle = '#6b7a74'; ctx.font = `17px ${MONO}`; ctx.fillText(T.serverHint, 30, h - 30);
  };
  return app;
}

// ---------- the phone: contact ----------
export function phoneApp(avatar) {
  const app = {};
  app.draw = (u) => {
    const { ctx, w, h, T } = u;
    const g = ctx.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#2b3a8f'); g.addColorStop(1, '#ff9a6b');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#fff'; ctx.font = `bold 20px ${SANS}`; ctx.fillText(baTime(), 24, 34);
    ctx.save(); ctx.beginPath(); ctx.arc(w / 2, 150, 70, 0, 7); ctx.clip();
    ctx.fillStyle = '#ddd'; ctx.fillRect(w / 2 - 70, 80, 140, 140);
    if (avatar.img) drawCover(ctx, avatar.img, w / 2 - 70, 80, 140, 140);
    ctx.restore();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
    ctx.font = `600 34px ${SERIF}`; ctx.fillText('Facundo Sorasio', w / 2, 270);
    ctx.font = `18px ${SANS}`; wrap(ctx, T.contactLead, w / 2, 304, w - 60, 24, 3);
    const colors = { Email: '#ffffff', GitHub: '#111111' };
    contact.forEach((c, i) => {
      const y = 400 + i * 100;
      ctx.fillStyle = colors[c.label]; ctx.beginPath(); ctx.roundRect(40, y, w - 80, 76, 38); ctx.fill();
      ctx.fillStyle = c.label === 'Email' ? '#2b3a8f' : '#fff';
      ctx.font = `bold 24px ${SANS}`; ctx.fillText(c.label, w / 2, y + 34);
      ctx.font = `16px ${MONO}`; ctx.fillText(c.value, w / 2, y + 60);
      u.btn(40, y, w - 80, 76, () => openUrl(c.url));
    });
    ctx.textAlign = 'left';
  };
  return app;
}

// ---------- the printer's touch screen: the print queue ----------
export function printerApp() {
  const app = { sel: 0 };
  const ids = ['showcase3d'];
  app.draw = (u) => {
    const { ctx, w, h, L, T } = u;
    ctx.fillStyle = '#151820'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#9aa'; ctx.font = `16px ${MONO}`; ctx.fillText(T.queue, 18, 28);
    ids.forEach((id, i) => {
      const y = 44 + i * 58, sel = i === app.sel;
      ctx.fillStyle = sel ? '#2a3a2e' : '#1f232c'; ctx.beginPath(); ctx.roundRect(14, y, 196, 50, 8); ctx.fill();
      ctx.fillStyle = sel ? '#2ecc71' : '#ccc'; ctx.font = `15px ${MONO}`; ctx.fillText(`${P(id).dir}.gcode`, 26, y + 31);
      u.btn(14, y, 196, 50, () => { app.sel = i; });
    });
    const p = P(ids[app.sel]);
    const x0 = 228, w0 = w - x0 - 14;
    ctx.fillStyle = '#fff'; ctx.font = `bold 24px ${SANS}`; ctx.fillText(p.title, x0, 42);
    ctx.fillStyle = '#2ecc71'; ctx.font = `13px ${MONO}`; ctx.fillText(p.tag[L].toUpperCase(), x0, 62);
    ctx.fillStyle = '#ccd'; ctx.font = `15px ${SANS}`;
    const y = wrap(ctx, p.summary[L], x0, 88, w0, 20, 8);
    ctx.fillStyle = '#9aa'; ctx.font = `13px ${MONO}`; wrap(ctx, p.stack.join(' · '), x0, y + 8, w0, 17, 2);
    if (p.links[0]) {
      ctx.fillStyle = '#2ecc71'; ctx.beginPath(); ctx.roundRect(14, h - 58, 196, 44, 22); ctx.fill();
      ctx.fillStyle = '#151820'; ctx.font = `bold 16px ${SANS}`; ctx.textAlign = 'center';
      ctx.fillText(`▶ ${p.links[0].kind === 'repo' ? T.repo : T.visit}`, 112, h - 30); ctx.textAlign = 'left';
      u.btn(14, h - 58, 196, 44, () => openUrl(p.links[0].url));
    }
  };
  return app;
}

// ---------- flat pages for the inspect view ----------
export function pageCanvas(w, h, draw, getLang) {
  const canvas = document.createElement('canvas');
  canvas.width = w * PAGE_DPR; canvas.height = h * PAGE_DPR;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const hits = [];
  // btn: a link on the page, for the inspect view; anywhere else a click turns the page over
  const btn = (x, y, bw, bh, fn) => hits.push({ x, y, bw, bh, fn });
  const click = (u, v) => { const b = hits.find((b) => u * w >= b.x && u * w <= b.x + b.bw && (1 - v) * h >= b.y && (1 - v) * h <= b.y + b.bh); b?.fn(); return !!b; };
  const page = { tex, click, redraw() { const L = getLang(); hits.length = 0; ctx.setTransform(PAGE_DPR, 0, 0, PAGE_DPR, 0, 0); ctx.clearRect(0, 0, w, h); draw(ctx, w, h, L, screenText[L], btn); tex.needsUpdate = true; } };
  page.redraw();
  return page;
}

const cardBack = (bgA, bgB, ink) => (ctx, w, h) => {
  ctx.beginPath(); ctx.roundRect(0, 0, w, h, 28); ctx.save(); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, bgA); g.addColorStop(1, bgB);
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(0,0,0,0.65)'; ctx.fillRect(0, 34, w, 50); // magnetic stripe
  ctx.restore();
  ctx.fillStyle = ink;
};

export const CARD_THEMES = {
  agents: ['#1b1430', '#3b2a86', '#fff'], python: ['#2f5f9e', '#3776ab', '#fff'], ts: ['#cfd4dc', '#8e97a6', '#14213d'],
  data: ['#b8862f', '#e8c46a', '#2b1d05'], infra: ['#0d0d10', '#2a2a33', '#fff'], game: ['#4fae3f', '#2d6e2a', '#fff'],
  mobile: ['#ff8a5c', '#e2508a', '#fff'], uni: ['#f3ead8', '#d9c7a6', '#3b2a1a']
};

// a card's skills in two columns, in order; if one is too wide for its column, the
// card lists them one per line instead
export function skillList(ctx, items, x, y, colW, lineH, maxRows) {
  const cols = items.some((it) => ctx.measureText(it).width > colW - 12) ? 1 : 2;
  items.slice(0, cols * maxRows).forEach((it, i) => ctx.fillText(it, x + (i % cols) * colW, y + Math.floor(i / cols) * lineH));
}

// back of a skill card: what is on it, in big type
export function skillBack(c) {
  const [a, b, ink] = CARD_THEMES[c.theme];
  return (ctx, w, h, L, T) => {
    cardBack(a, b, ink)(ctx, w, h);
    ctx.font = `600 30px ${SERIF}`; ctx.fillText(c.name, 28, 124);
    ctx.font = `20px ${MONO}`; ctx.globalAlpha = 0.8; ctx.fillText(c.kind[L].toUpperCase(), 28, 152); ctx.globalAlpha = 1;
    ctx.font = `22px ${MONO}`;
    skillList(ctx, c.items.map((it) => `· ${it}`), 28, 196, 240, 32, 4);
  };
}
// back of the developer ID: about me
export function idBack(ctx, w, h, L, T) {
  cardBack('#e9eef4', '#e6d9ef', '#1d2533')(ctx, w, h);
  ctx.font = `600 26px ${SERIF}`; ctx.fillText(T.aboutTitle, 28, 120);
  ctx.font = `15.5px ${SANS}`;
  let y = 148;
  for (const p of about[L]) y = wrap(ctx, p, 28, y, w - 56, 20, 5) + 6;
}

export function stickerBack(ctx, w, h, L, T) {
  const p = P('appointa');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#2b3fb8'; ctx.fillRect(0, 0, w, 60);
  ctx.fillStyle = '#fff'; ctx.font = `bold 30px ${SANS}`; ctx.fillText('Appointa', 24, 40);
  ctx.fillStyle = '#2b3fb8'; ctx.font = `15px ${MONO}`; ctx.fillText(p.tag[L].toUpperCase(), 24, 90);
  ctx.fillStyle = '#222'; ctx.font = `18px ${SANS}`;
  const y = wrap(ctx, p.summary[L], 24, 120, w - 48, 24, 6) - 8;
  chips(ctx, p.stack, 24, y, w - 48, { fg: '#2b3fb8', bg: 'rgba(43,63,184,0.1)', font: `15px ${MONO}`, h: 26 });
}

const BULL = 'M312,262C332,300 400,334 482,340C552,296 718,296 790,340C872,334 940,300 958,246C962,300 950,360 900,388L860,394C856,430 856,470 856,506Q856,522 840,522L738,522L738,612Q738,626 726,634L636,690L546,634Q534,626 534,612L534,522L428,522Q412,522 412,506C412,470 412,430 408,394L368,388C318,360 306,300 312,262Z'; // Agropampa's logo
// moulded plastic, like a real one: a neck with the pin, sloping shoulders and a raised rim
const tagShape = (ctx, w, h) => {
  const outline = (m) => {
    ctx.beginPath(); ctx.moveTo(w / 2 - 62 + m, m + 26); ctx.arcTo(w / 2 - 62 + m, m, w / 2, m, 26); ctx.arcTo(w / 2 + 62 - m, m, w / 2 + 62 - m, 60, 26);
    ctx.bezierCurveTo(w / 2 + 62 - m, 112 + m, w - m, 88 + m, w - m, 150); ctx.lineTo(w - m, h - 34); ctx.arcTo(w - m, h - m, w / 2, h - m, 34);
    ctx.arcTo(m, h - m, m, h - 80, 34); ctx.lineTo(m, 150); ctx.bezierCurveTo(m, 88 + m, w / 2 - 62 + m, 112 + m, w / 2 - 62 + m, 60); ctx.closePath();
  };
  const g = ctx.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#ffd53d'); g.addColorStop(0.55, '#f7c21c'); g.addColorStop(1, '#e5a90f');
  outline(1); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 3; outline(13); ctx.strokeStyle = 'rgba(120,80,0,0.35)'; ctx.stroke();
  outline(16); ctx.strokeStyle = 'rgba(255,240,170,0.7)'; ctx.stroke();
  for (const [r, c] of [[27, 'rgba(120,80,0,0.35)'], [25, '#ffdb55'], [13, '#8d6a10'], [10, '#d9dce0'], [4, '#7d828a']]) { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(w / 2, 52, r, 0, 7); ctx.fill(); }
};
const tagLink = (ctx, w, h, T, btn) => {
  const url = P('agropampa').links[0].url, bw = 250, x = (w - bw) / 2, y = h - 88;
  ctx.fillStyle = '#1a1614'; ctx.beginPath(); ctx.roundRect(x, y, bw, 54, 27); ctx.fill();
  ctx.fillStyle = '#ffd53d'; ctx.font = `600 22px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(T.visit, w / 2, y + 35); ctx.textAlign = 'left';
  btn(x - 10, y - 10, bw + 20, 74, () => openUrl(url));
};
export function earTag(ctx, w, h, L, T, btn) {
  tagShape(ctx, w, h);
  ctx.save(); ctx.translate(w / 2 - 635 * 0.2, 88); ctx.scale(0.2, 0.2);
  ctx.fillStyle = '#1a1614'; ctx.fill(new Path2D(BULL)); ctx.restore();
  ctx.fillStyle = '#1a1614'; ctx.textAlign = 'center';
  ctx.font = `600 40px ${SERIF}`; ctx.fillText('Agropampa', w / 2, 278);
  ctx.font = `800 108px ${SANS}`; ctx.fillText('0042', w / 2, 382);
  ctx.textAlign = 'left';
  tagLink(ctx, w, h, T, btn);
}
export function earTagBack(ctx, w, h, L, T, btn) {
  const p = P('agropampa');
  tagShape(ctx, w, h);
  ctx.fillStyle = '#1a1614'; ctx.font = `600 36px ${SERIF}`; ctx.fillText(p.title, 38, 168);
  ctx.font = `500 21px ${SANS}`;
  const y = wrap(ctx, p.summary[L], 38, 204, w - 76, 27, 6) + 8;
  ctx.font = `16px ${MONO}`; wrap(ctx, p.stack.join(' · '), 38, y, w - 76, 22, 2);
  tagLink(ctx, w, h, T, btn);
}

// the round gold tag on a dog's collar: name and job on the front, a note on the back
const tagDisc = (ctx, w, h) => {
  const r = w / 2 - 8;
  const g = ctx.createRadialGradient(w * 0.4, h * 0.38, r * 0.1, w / 2, h / 2, r);
  g.addColorStop(0, '#fff1b8'); g.addColorStop(0.6, '#e6b84a'); g.addColorStop(1, '#b8862a');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(w / 2, h / 2, r, 0, 7); ctx.fill();
  ctx.strokeStyle = '#9a6d1c'; ctx.lineWidth = 6; ctx.stroke();
  ctx.fillStyle = '#9a6d1c'; ctx.beginPath(); ctx.arc(w / 2, 34, 12, 0, 7); ctx.fill(); // the ring hole
  ctx.fillStyle = '#5a3d0c'; ctx.textAlign = 'center';
};
export const dogTag = (id) => (ctx, w, h, L, T) => {
  const [name, role] = T.tags[id];
  tagDisc(ctx, w, h);
  ctx.font = `bold 64px ${SERIF}`; ctx.fillText(name, w / 2, h / 2 + 4);
  ctx.font = `600 26px ${SANS}`; wrap(ctx, role, w / 2, h / 2 + 52, w - 120, 30, 2);
  ctx.font = '30px serif'; ctx.fillText('🐾', w / 2, h - 60);
  ctx.textAlign = 'left';
};
export const dogTagBack = (id) => (ctx, w, h, L, T) => {
  tagDisc(ctx, w, h);
  ctx.font = `27px ${HAND}`;
  const lines = T.tagBack[id], top = h / 2 + 10 - (lines.length - 1) * 17; // centred, however many lines
  lines.forEach((line, i) => wrap(ctx, line, w / 2, top + i * 34, w - 80, 30, 1));
  ctx.textAlign = 'left';
};

// the notebook in the backpack: cover, then experience and education
export function notebookPages() {
  const lined = (ctx, w, h) => {
    ctx.fillStyle = '#fbf8ef'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(80,120,200,0.25)'; ctx.lineWidth = 1;
    for (let y = 70; y < h; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = 'rgba(220,80,80,0.4)'; ctx.beginPath(); ctx.moveTo(56, 0); ctx.lineTo(56, h); ctx.stroke();
    ctx.fillStyle = '#26324d';
  };
  const pages = [(ctx, w, h, L, T) => {
    ctx.fillStyle = '#1f3a6a'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#f3ead8'; ctx.fillRect(40, 120, w - 80, 220);
    ctx.fillStyle = '#1f3a6a'; ctx.font = `bold 34px ${HAND}`;
    ctx.fillText('FIUBA', 64, 170);
    ctx.font = `30px ${HAND}`; ctx.fillText(education.title[L], 64, 214);
    const y = wrap(ctx, education.place[L], 64, 254, w - 128, 34, 2);
    ctx.fillText(education.date[L], 64, y + 6);
    ctx.fillStyle = '#f3ead8'; ctx.font = `20px ${MONO}`; ctx.fillText(T.notebookHint, 40, h - 40);
  }, (ctx, w, h, L, T) => {
    // the university page: the degree, what I use there, and what I do outside it
    lined(ctx, w, h);
    ctx.font = `bold 34px ${HAND}`; ctx.fillText(T.uniTitle, 70, 56);
    ctx.font = `bold 30px ${HAND}`; ctx.fillText(education.title[L], 70, 110);
    ctx.font = `25px ${HAND}`;
    let y = wrap(ctx, education.place[L], 70, 140, w - 110, 28, 2);
    ctx.fillStyle = '#c0392b'; ctx.fillText(education.date[L], 70, y); y += 52;
    ctx.fillStyle = '#26324d'; ctx.font = `bold 28px ${HAND}`; ctx.fillText(T.uniUses, 70, y); y += 34;
    ctx.font = `25px ${HAND}`;
    for (const item of cards.find((c) => c.theme === 'uni').items) { ctx.fillText(`– ${item}`, 78, y); y += 28; }
    y += 24;
    ctx.fillStyle = '#3a5a8c'; ctx.font = `24px ${HAND}`;
    wrap(ctx, about[L][1], 70, y, w - 110, 28, 8);
  }];
  for (let i = 0; i < experience.length; i += 2) {
    pages.push((ctx, w, h, L, T) => {
      lined(ctx, w, h);
      ctx.font = `bold 34px ${HAND}`; ctx.fillText(T.experienceTitle, 70, 56);
      let y = 110;
      for (const e of experience.slice(i, i + 2)) {
        ctx.fillStyle = '#c0392b'; ctx.font = `26px ${HAND}`; ctx.fillText(e.date, 70, y);
        ctx.fillStyle = '#26324d'; ctx.font = `bold 30px ${HAND}`; ctx.fillText(e.title[L], 70, y + 30); y += 64;
        ctx.font = `25px ${HAND}`;
        for (const pt of e.points[L]) y = wrap(ctx, `– ${pt}`, 78, y, w - 110, 28, 3);
        y += 22;
      }
    });
  }
  return pages;
}
