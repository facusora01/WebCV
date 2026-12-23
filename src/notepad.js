// The classic CV's notepad: pages turned over a wire binding, as real sheets of paper. A sheet
// bends without stretching, so it is always a flat page rolled along one direction; pose() says
// how at each moment and the rest is drawing it: perspective, matt light and a soft shadow.
//
// Coordinates are the page's own: x to the right, y down from its holes, z towards the eye.
// The holes ride the wire, a ring seen from above: from the pad, over the top, to the back. The
// margin past the holes stays inside the ring, so the wire is always seen over it.

const RAD = Math.PI / 180;
// From the page's top edge to its holes, and the wire's radius. The margin has to be shorter than
// the radius: that is what keeps the pages' top edges from going through each other.
export const HOLE = 9, RING = 12;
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
const TIP = [[0, 0], [0.06, 44], [0.16, 76], [0.3, 100], [0.42, 122], [0.55, 150], [0.7, 180], [0.84, 216], [1, 276]]; // the free edge's angle
const ROOT = [[0.3, 0], [0.42, 60], [0.55, 120], [0.7, 167], [0.84, 210], [1, 272]]; // the angle at the holes

// How a w x h sheet lies at moment t: 0 flat on the pad, 1 out of sight behind it. It is flat up
// to `from`, measured along the direction `tilt`, and past it takes the angle(s) of its curve.
export function pose(w, h, t) {
  const x = Math.min(1, t / 0.3), lift = x * (2 - x), tilt = 0.8 * (1 - smooth(x));
  const sin = Math.sin(tilt), cos = Math.cos(tilt);
  const from = w * sin + h * cos * (1 - lift), long = h * (0.75 - 0.25 * smooth(t));
  const tip = through(TIP, t) * RAD, root = t <= 0.3 ? 0 : Math.max(0, through(ROOT, t)) * RAD;
  return { sin, cos, root, from, end: w * sin + h * cos, angle: (s) => root + (tip - root) * smooth((s - from) / long) };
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
  const page = [[0, -HOLE], [w, -HOLE], [w, h], [0, h]], out = [];
  const run = (from, step, count, y, z, more) => {
    for (let i = 0; i < count && step > 0.01; i++) {
      const s = from + i * step, a = p.angle(s + step / 2), y1 = y + Math.cos(a) * step, z1 = z + Math.sin(a) * step;
      out.push({ s, step, a, y, z, y1, z1, piece: cut(cut(page, p, s - LAP, 1), p, s + step + LAP, -1), ...more });
      y = y1; z = z1;
    }
  };
  // where the holes are on the wire; the page turns around it once it has lifted all the way up
  const y = p.from + RING * (Math.cos(p.root) - 1), z = RING * Math.sin(p.root);
  if (p.root > 0) run(-HOLE, HOLE / 4, 4, y - HOLE * Math.cos(p.root), z - HOLE * Math.sin(p.root), { margin: true });
  run(p.from, (p.end - p.from) / n, n, y, z);
  return out;
}

export const eyeOf = (w, h) => [w / 2, h * 0.42, 4.2 * Math.max(h, 480)]; // where it is seen from

// The poses say where the sheet goes, not how fast. This gives the moment for each part of the
// time (0 to 1) so that the paper itself speeds up once and slows down once: it measures how far
// the sheet travels, half as it is and half as it is seen.
export function pace(w, h, n = 120) {
  const [, cy, eye] = eyeOf(w, h), far = [0];
  let before;
  for (let i = 0; i <= n; i++) {
    const p = pose(w, h, i / n), l = strips(w, h, p, 24).filter((x) => !x.margin);
    const spots = [0.25, 0.5, 0.75, 1].map((k) => {
      const s = k * p.end, on = l.find((x) => x.s + x.step >= s - 1e-6);
      const y = s <= p.from || !on ? s : on.y1, z = s <= p.from || !on ? 0 : on.z1;
      return [y, z, cy + (y - cy) * eye / (eye - z)];
    });
    if (before) far.push(far.at(-1) + 1 + spots.reduce((sum, a, k) => sum + Math.hypot(a[0] - before[k][0], a[1] - before[k][1]) + Math.abs(a[2] - before[k][2]), 0));
    before = spots;
  }
  return (u) => {
    if (u <= 0 || u >= 1) return u <= 0 ? 0 : 1;
    const goal = (0.3 * u + 0.7 * (1 - Math.cos(Math.PI * u)) / 2) * far[n], i = far.findIndex((d) => d >= goal);
    return (i - (far[i] - goal) / (far[i] - far[i - 1])) / n;
  };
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

// Turns `pages` on two canvases stretched over them: what passes inside the wire and what goes over it. go(from, to) sends every page in
// between on its way, on top of whatever is already in the air.
export function notepad(pages, [inside, over], { time = 1200 } = {}) {
  const layers = [inside, over].map((c) => c.getContext('2d')), pictures = new Map();
  let air = [], frame = 0, last = 0, w = 0, h = 0, dpr = 1, rest = 0, when;
  const photo = (i) => {
    const key = `${w}x${h}`;
    if (pictures.get(i)?.key !== key) pictures.set(i, { key, can: picture(pages[i], w, h + HOLE, dpr) });
    return pictures.get(i).can;
  };
  const measure = () => {
    const d = Math.min(2, devicePixelRatio || 1);
    if (w === pages[0].offsetWidth && h === pages[0].offsetHeight - HOLE && d === dpr) return;
    w = pages[0].offsetWidth; h = pages[0].offsetHeight - HOLE; dpr = d;
    when = pace(w, h);
    for (const c of [inside, over]) { c.width = Math.round(c.offsetWidth * dpr); c.height = Math.round(c.offsetHeight * dpr); }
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
      const p = pose(w, h, f.t), flat = cut([[0, -HOLE], [w, -HOLE], [w, h], [0, h]], p, p.from + 2, -1);
      page.style.clipPath = p.root > 0 ? 'inset(100%)' : `polygon(${flat.map(([x, y]) => `${x.toFixed(1)}px ${(y + HOLE).toFixed(1)}px`).join(',')})`;
    });
  };
  // the pad hides what is behind it
  const behind = (ctx) => { ctx.beginPath(); ctx.rect(-w, -9 * h, 3 * w, 9 * h - HOLE); ctx.clip(); };
  const draw = () => {
    for (const ctx of layers) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, inside.width, inside.height); }
    const ox = -inside.offsetLeft, oy = -inside.offsetTop + HOLE, rings = Math.round(w / 28);
    const [cx, cy, eye] = eyeOf(w, h);
    const base = new DOMMatrix([dpr, 0, 0, dpr, ox * dpr, oy * dpr]);
    const all = [];
    for (const f of air) {
      const p = pose(w, h, f.t), ctx = layers[0];
      const spot = (x, y, l) => { // a point of the page, on strip l, seen from the eye
        const s = x * p.sin + y * p.cos, q = (s - l.s) / l.step, d = l.y + (l.y1 - l.y) * q - s, z = l.z + (l.z1 - l.z) * q;
        const g = eye / (eye - z), X = x + d * p.sin, Y = y + d * p.cos;
        return [cx + (X - cx) * g, cy + (Y - cy) * g];
      };
      const list = strips(w, h, p).filter((l) => l.piece.length > 2);
      list.forEach((l) => { l.seen = l.piece.map(([x, y]) => spot(x, y, l)); l.spot = spot; l.p = p; l.f = f; l.high = (l.z + l.z1) / 2; });
      all.push(...list);
      // the shadow: soft and far when the sheet is high, dark and close when it is about to land
      const top = Math.max(0, ...list.map((l) => l.z1));
      for (const hidden of [false, true]) {
        const lit = list.filter((l) => l.high < 0 === hidden);
        if (!lit.length) continue;
        ctx.save();
        ctx.setTransform(base);
        if (hidden) behind(ctx);
        ctx.shadowColor = `rgba(38, 34, 46, ${0.34 - 0.18 * Math.min(1, top / h)})`;
        ctx.shadowBlur = (5 + top * 0.09) * dpr;
        ctx.shadowOffsetX = (9000 + 2 + top * 0.05) * dpr; ctx.shadowOffsetY = (3 + top * 0.09) * dpr;
        ctx.beginPath();
        for (const l of lit) l.seen.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](x - 9000, y));
        ctx.fill();
        ctx.restore();
      }
    }
    all.sort((a, b) => a.high - b.high);
    for (const l of all) {
      const { p, spot } = l, ctx = layers[l.margin || l.high < RING ? 0 : 1];
      const mid = l.piece.reduce((c, q) => [c[0] + q[0] / l.piece.length, c[1] + q[1] / l.piece.length], [0, 0]);
      // seen from the eye, a thin strip is nearly a flat, skewed copy of its piece of page
      const c0 = spot(...mid, l), dx = spot(mid[0] + 1, mid[1], l), dy = spot(mid[0], mid[1] + 1, l);
      const a = dx[0] - c0[0], b = dx[1] - c0[1], c = dy[0] - c0[0], d = dy[1] - c0[1];
      const front = a * d - b * c > 0, side = front ? 1 : -1;
      if (front && l.high < 0) continue; // behind the pad, a page's front faces away
      const facing = side * (-Math.sin(l.a) * (p.sin * LIGHT[0] + p.cos * LIGHT[1]) + Math.cos(l.a) * LIGHT[2]);
      const tone = Math.min(1, 0.9 + 0.1 * Math.max(0, facing) / LIGHT[2]), paper = front ? PAPER : BACK;
      ctx.save();
      ctx.setTransform(base);
      if (l.high < 0) behind(ctx);
      ctx.beginPath();
      l.seen.forEach((q, i) => ctx[i ? 'lineTo' : 'moveTo'](...q));
      ctx.closePath();
      // in the shade paper turns a little warmer, not grey
      ctx.fillStyle = `rgb(${paper.map((v, i) => Math.round(v * tone ** [0.85, 1, 1.2][i]))})`;
      ctx.fill();
      ctx.clip();
      ctx.transform(a, b, c, d, c0[0] - a * mid[0] - c * mid[1], c0[1] - b * mid[0] - d * mid[1]);
      ctx.globalAlpha = front ? 1 : 0.045; // from behind, the ink barely shows through
      ctx.drawImage(photo(l.f.i), 0, -HOLE, w, h + HOLE);
      if (p.root > 0 && l.s < 5) { // the holes, on both sides of the paper
        ctx.globalAlpha = 1; ctx.fillStyle = '#4a4a50'; ctx.beginPath();
        for (let k = 0; k < rings; k++) { const x = (k + 0.46) * w / rings; ctx.moveTo(x + 4, 0); ctx.arc(x, 0, 4, 0, 7); }
        ctx.fill();
      }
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
      if (f.peek && f.t > f.peek) { f.dir = -1; f.peek = 0; }
      f.was = f.t0;
      f.t = when(f.t0);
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
    peek() { if (!air.length) { send(rest, 1, 0.1); start(); } }
  };
}
