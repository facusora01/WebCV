// The classic CV's notepad: pages turned over a wire binding, as real sheets of paper. A sheet
// bends without stretching, so it is always a flat page rolled along one direction; pose() says
// how at each moment and the rest is drawing it: perspective, matt light and a soft shadow.
//
// Coordinates are the page's own: x to the right, y down from the binding, z towards the eye.

const RAD = Math.PI / 180;
export const BOUND = 24; // the strip held by the wire, which never leaves the pad
const LAP = 0.8;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

// a smooth curve through [moment, value] points, without stopping at them
function through(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && t > keys[i + 1][0]) i++;
  const slope = (j) => { const a = keys[Math.max(0, j - 1)], b = keys[Math.min(keys.length - 1, j + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); };
  const [t0, v0] = keys[i], [t1, v1] = keys[i + 1], d = t1 - t0, x = (t - t0) / d;
  return v0 + (v1 - v0) * smooth(x) + d * x * (1 - x) * ((1 - x) * slope(i) - x * slope(i + 1));
}

// Taken from footage of real pages: the corner leads, the sheet follows in one wide curve,
// straightens as it goes over the top, and hangs down behind the pad.
const TIP = [[0, 0], [0.08, 58], [0.2, 88], [0.36, 112], [0.52, 138], [0.7, 172], [0.84, 208], [1, 272]]; // the free edge's angle
const ROOT = [[0.3, 0], [0.42, 26], [0.56, 84], [0.7, 146], [0.84, 196], [1, 268]]; // the angle at the wire

// How a w x h sheet lies at moment t: 0 flat on the pad, 1 out of sight behind it. It is flat up
// to `from`, measured along the direction `tilt`, and past it takes the angle(s) of its curve.
export function pose(w, h, t) {
  const x = Math.min(1, t / 0.4), lift = x * (2 - x), tilt = 0.8 * (1 - smooth(x));
  const sin = Math.sin(tilt), cos = Math.cos(tilt);
  const from = w * sin + h * cos * (1 - lift), long = h * (0.75 - 0.25 * smooth(t));
  const tip = through(TIP, t) * RAD, root = t <= 0.3 ? 0 : Math.max(0, through(ROOT, t)) * RAD;
  return { sin, cos, from, end: w * sin + h * cos, angle: (s) => root + (tip - root) * smooth((s - from) / long), over: smooth((t - 0.4) / 0.3) };
}

// the part of a polygon where side * (distance along the pose's direction - at) >= 0
export function cut(poly, { sin, cos }, at, side) {
  const out = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], da = side * (a[0] * sin + a[1] * cos - at), db = side * (b[0] * sin + b[1] * cos - at);
    if (da >= 0) out.push(a);
    if (da * db < 0) out.push([0, 1].map((k) => a[k] + (b[k] - a[k]) * da / (da - db)));
  });
  return out;
}

// The bent part of a sheet as thin flat strips: the piece of page each one is, and where its two
// ends are, along the direction (y) and in height (z). Pieces overlap a little, so no seams show.
export function strips(w, h, p, n = 40) {
  const page = [[0, 0], [w, 0], [w, h], [0, h]], step = (p.end - p.from) / n, out = [];
  let y = p.from, z = 0;
  for (let i = 0; i < n && step > 0.01; i++) {
    const s = p.from + i * step, a = p.angle(s + step / 2), y1 = y + Math.cos(a) * step, z1 = z + Math.sin(a) * step;
    out.push({ s, step, a, y, z, y1, z1, piece: cut(cut(page, p, s - LAP, 1), p, s + step + LAP, -1) });
    y = y1; z = z1;
  }
  return out;
}

// A picture of a page's front, for when it bends: the page itself can't, being HTML.
function picture(card, w, h, dpr) {
  const can = document.createElement('canvas'), ctx = can.getContext('2d');
  can.width = Math.ceil(w * dpr); can.height = Math.ceil(h * dpr);
  ctx.scale(dpr, dpr);
  // from the screen back to the page, undoing the sheet's tilt
  const m = new DOMMatrix(getComputedStyle(card.closest('.cv-sheet')).transform), turn = Math.atan2(m.b, m.a);
  const box = card.getBoundingClientRect(), k = box.width / (w * Math.cos(turn) + h * Math.abs(Math.sin(turn)));
  const place = (r) => {
    const x = (r.left + r.width / 2 - box.left - box.width / 2) / k, y = (r.top + r.height / 2 - box.top - box.height / 2) / k;
    return [x * Math.cos(turn) + y * Math.sin(turn) + w / 2, y * Math.cos(turn) - x * Math.sin(turn) + h / 2];
  };
  const at = (el, r, draw) => {
    ctx.save();
    ctx.translate(...place(r));
    ctx.rotate((parseFloat(getComputedStyle(el).rotate) || 0) * RAD);
    draw(getComputedStyle(el));
    ctx.restore();
  };
  const write = (el, text, r) => at(el, r, (cs) => {
    ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; ctx.fillStyle = cs.color;
    ctx.letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    const f = ctx.measureText('x'); // where the browser puts the baseline: the font's box, centred
    ctx.fillText(cs.textTransform === 'uppercase' ? text.toUpperCase() : text, 0, (f.fontBoundingBoxAscent - f.fontBoundingBoxDescent) / 2);
  });
  for (const el of card.querySelectorAll('.cv-tags span, .cv-stack span, .cv-links a, .cv-links em')) {
    at(el, el.getBoundingClientRect(), (cs) => {
      const a = el.offsetWidth / 2, b = el.offsetHeight / 2, fill = cs.getPropertyValue('--flag') || cs.getPropertyValue('--tape');
      ctx.beginPath();
      if (el.closest('.cv-tags')) [[-a, -b], [a, -b], [a - 9, 0], [a, b], [-a, b]].forEach((q) => ctx.lineTo(...q));
      else ctx.roundRect(-a + 1, -b + 1, a * 2 - 2, b * 2 - 2, fill ? 1 : 4);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); } else { ctx.strokeStyle = cs.color; ctx.lineWidth = 2; ctx.stroke(); }
    });
  }
  for (const svg of card.querySelectorAll('svg')) {
    at(svg, svg.getBoundingClientRect(), (cs) => {
      ctx.scale(26 / 64, 26 / 64); ctx.translate(-32, -20);
      ctx.strokeStyle = cs.color; ctx.lineWidth = 5; ctx.lineCap = 'round';
      for (const q of svg.children) ctx.stroke(new Path2D(q.getAttribute('d')));
    });
  }
  const range = document.createRange(), walk = document.createTreeWalker(card, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const node = walk.currentNode, lines = [];
    for (const word of node.data.matchAll(/\S+/g)) { // words, gathered into the lines the browser made
      range.setStart(node, word.index); range.setEnd(node, word.index + word[0].length);
      const x = range.getBoundingClientRect(), last = lines.at(-1);
      if (last && x.left > last.right - 1) { last.right = x.right; last.end = word.index + word[0].length; } else lines.push({ start: word.index, end: word.index + word[0].length, right: x.right });
    }
    for (const l of lines) {
      range.setStart(node, l.start); range.setEnd(node, l.end);
      write(node.parentElement, node.data.slice(l.start, l.end), range.getBoundingClientRect());
    }
  }
  ctx.font = getComputedStyle(card).font; ctx.fillStyle = '#b83224';
  for (const li of card.querySelectorAll('li')) ctx.fillText('–', li.offsetLeft + 2, li.offsetTop + 18);
  return can;
}

const PAPER = [255, 254, 250], BACK = [252, 248, 238]; // matt: only darker or lighter, never a shine
const LIGHT = [-0.2, -0.42, 0.885];

// Turns `pages` on `canvas`, which is stretched over them. go(from, to) sends every page in
// between on its way, on top of whatever is already in the air.
export function notepad(pages, canvas, { time = 1150 } = {}) {
  const ctx = canvas.getContext('2d'), pictures = new Map();
  let air = [], frame = 0, last = 0, w = 0, h = 0, dpr = 1, rest = 0;
  const photo = (i) => {
    const key = `${w}x${h}`;
    if (pictures.get(i)?.key !== key) pictures.set(i, { key, can: picture(pages[i], w, h + BOUND, dpr) });
    return pictures.get(i).can;
  };
  const measure = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    if (w === pages[0].offsetWidth && h === pages[0].offsetHeight - BOUND && d === dpr) return;
    w = pages[0].offsetWidth; h = pages[0].offsetHeight - BOUND; dpr = d;
    canvas.width = Math.round(canvas.offsetWidth * dpr); canvas.height = Math.round(canvas.offsetHeight * dpr);
  };
  // which pages lie on the pad: the one to rest on, those in the air (what is still flat of
  // them) and the one they uncover
  const lay = () => {
    const under = air.length ? Math.max(...air.map((f) => f.i)) + 1 : rest;
    pages.forEach((page, i) => {
      const f = air.find((x) => x.i === i);
      page.classList.toggle('on', i === rest || i === under || !!f);
      page.style.clipPath = '';
      if (!f) return;
      const p = pose(w, h, f.t), flat = cut([[0, 0], [w, 0], [w, h], [0, h]], p, p.from + 2, -1).map(([x, y]) => `${x.toFixed(1)}px ${(y + BOUND).toFixed(1)}px`);
      // the bound strip stays; past it, what hasn't lifted yet
      page.style.clipPath = flat.length > 2 && p.from > 0.5 ? `polygon(0 0, ${w}px 0, ${w}px ${BOUND}px, ${flat.slice(1).join(',')}, 0 ${BOUND}px)` : `inset(0 0 ${h}px 0)`;
    });
  };
  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const ox = -canvas.offsetLeft, oy = -canvas.offsetTop + BOUND;
    const eye = 4.2 * Math.max(h, 480), cx = w / 2, cy = h * 0.42;
    const base = new DOMMatrix([dpr, 0, 0, dpr, ox * dpr, oy * dpr]);
    const all = [];
    for (const f of air) {
      const p = pose(w, h, f.t), rise = -0.6 * BOUND * p.over; // over the top it hangs from the wire's crown
      const spot = (x, y, l) => { // a point of the page, on strip l, seen from the eye
        const s = x * p.sin + y * p.cos, q = (s - l.s) / l.step, d = l.y + (l.y1 - l.y) * q - s, z = l.z + (l.z1 - l.z) * q;
        const g = eye / (eye - z), X = x + d * p.sin, Y = y + d * p.cos + rise;
        return [cx + (X - cx) * g, cy + (Y - cy) * g];
      };
      const list = strips(w, h, p).filter((l) => l.piece.length > 2 && !(l.z + l.z1 < 0 && l.y1 > 0));
      list.forEach((l) => { l.seen = l.piece.map(([x, y]) => spot(x, y, l)); l.spot = spot; l.p = p; l.f = f; l.high = (l.z + l.z1) / 2; });
      all.push(...list);
      // the shadow: soft and far when the sheet is high, dark and close when it is about to land
      const top = Math.max(0, ...list.map((l) => l.z1));
      if (list.length) {
        ctx.save();
        ctx.setTransform(base);
        ctx.shadowColor = `rgba(38, 34, 46, ${0.34 - 0.18 * Math.min(1, top / h)})`;
        ctx.shadowBlur = (5 + top * 0.09) * dpr;
        ctx.shadowOffsetX = (9000 + 2 + top * 0.05) * dpr; ctx.shadowOffsetY = (3 + top * 0.09) * dpr;
        ctx.beginPath();
        for (const l of list) l.seen.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x - 9000, y));
        ctx.fill();
        ctx.restore();
      }
    }
    all.sort((a, b) => a.high - b.high);
    for (const l of all) {
      const { p, spot } = l;
      const mid = l.piece.reduce((c, q) => [c[0] + q[0] / l.piece.length, c[1] + q[1] / l.piece.length], [0, 0]);
      // seen from the eye, a thin strip is nearly a flat, skewed copy of its piece of page
      const c0 = spot(...mid, l), dx = spot(mid[0] + 1, mid[1], l), dy = spot(mid[0], mid[1] + 1, l);
      const a = dx[0] - c0[0], b = dx[1] - c0[1], c = dy[0] - c0[0], d = dy[1] - c0[1];
      const front = a * d - b * c > 0, side = front ? 1 : -1;
      const facing = side * (-Math.sin(l.a) * (p.sin * LIGHT[0] + p.cos * LIGHT[1]) + Math.cos(l.a) * LIGHT[2]);
      const tone = Math.min(1, 0.9 + 0.1 * Math.max(0, facing) / LIGHT[2]), paper = front ? PAPER : BACK;
      ctx.setTransform(base);
      ctx.beginPath();
      l.seen.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...q));
      ctx.closePath();
      // in the shade paper turns a little warmer, not grey
      ctx.fillStyle = `rgb(${paper.map((v, i) => Math.round(v * tone ** [0.85, 1, 1.2][i]))})`;
      ctx.fill();
      ctx.save();
      ctx.clip();
      ctx.transform(a, b, c, d, c0[0] - a * mid[0] - c * mid[1], c0[1] - b * mid[0] - d * mid[1]);
      ctx.globalAlpha = front ? 1 : 0.045; // from behind, the ink barely shows through
      ctx.drawImage(photo(l.f.i), 0, -BOUND, w, h + BOUND);
      ctx.restore();
    }
  };
  const tick = (now) => {
    const dt = Math.min(40, now - last) / time;
    last = now;
    for (const f of air) f.t0 += f.dir * dt;
    // sheets never go through each other: the lower one waits for the one above
    const byPage = [...air].sort((a, b) => a.i - b.i), GAP = 0.09;
    byPage.forEach((f, k) => { const above = byPage[k - 1]; if (above && f.dir > 0 && above.i === f.i - 1) f.t0 = Math.min(f.t0, Math.max(f.was, above.t0 - GAP)); });
    byPage.reverse().forEach((f, k) => { const below = byPage[k - 1]; if (below && f.dir < 0 && below.i === f.i + 1) f.t0 = Math.max(f.t0, Math.min(f.was, below.t0 + GAP)); });
    for (const f of air) {
      if (f.peek && f.t0 > f.peek) { f.dir = -1; f.peek = 0; }
      f.was = f.t0;
      const u = Math.min(1, Math.max(0, f.t0));
      f.t = 0.35 * u + 0.65 * (1 - Math.cos(Math.PI * u)) / 2; // starts and lands softly
    }
    air = air.filter((f) => (f.dir > 0 ? f.t0 < 1 : f.t0 > 0));
    lay(); draw();
    frame = air.length ? requestAnimationFrame(tick) : 0;
  };
  const send = (i, dir, peek = 0) => {
    const f = air.find((x) => x.i === i);
    if (f) { f.dir = dir; f.peek = 0; } else { const t0 = dir > 0 ? 0 : 1; air.push({ i, dir, peek, t0, was: t0, t: t0 }); }
  };
  const start = () => { measure(); if (!frame && air.length) { last = performance.now(); frame = requestAnimationFrame(tick); } };
  pages.forEach((page, i) => { page.style.zIndex = pages.length - i; });
  lay();
  return {
    go(from, to, still) {
      rest = to;
      if (still) { air = []; lay(); return; }
      for (let i = from; i < to; i++) send(i, 1);
      for (let i = from - 1; i >= to; i--) send(i, -1);
      start(); lay();
    },
    peek() { if (!air.length) { send(rest, 1, 0.24); start(); } }
  };
}
