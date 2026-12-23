import test from 'node:test';
import assert from 'node:assert/strict';
import { pose, strips, pace, HOLE, RING } from '../src/notepad.js';

const area = (q) => Math.abs(q.reduce((sum, [x, y], i) => { const [a, b] = q[(i + 1) % q.length]; return sum + x * b - a * y; }, 0)) / 2;

for (const [w, h] of [[610, 460], [270, 660]]) {
  test(`a ${w} x ${h} page moves like paper: bound, unstretched and without jumps`, () => {
    let before;
    for (let t = 0; t <= 1; t += 0.005) {
      const p = pose(w, h, t), l = strips(w, h, p);
      assert.ok(p.from >= w * p.sin - 0.01, `the wire holds the whole top edge at ${t}`);
      if (p.root > 0) {
        assert.equal(p.from, 0, 'it only turns around the wire once lifted all the way up');
        const hole = l.find((s) => !s.margin), edge = l[0];
        assert.ok(Math.abs(Math.hypot(hole.y + RING, hole.z) - RING) < 1e-6, `the holes are on the wire at ${t}`);
        // the margin points at the ring's centre and stops short of it, as every other page's does
        assert.ok(Math.abs(Math.hypot(edge.y + RING, edge.z) - (RING - HOLE)) < 1e-6 && HOLE < RING, 'top edges never cross');
      }
      for (const s of l) assert.ok(Math.abs(Math.hypot(s.y1 - s.y, s.z1 - s.z) - s.step) < 1e-6, 'no stretching');
      const tip = l.length ? [l.at(-1).y1, l.at(-1).z1] : [p.end, 0];
      // the free edge travels about 2.5 h in all: no single step may take a big bite of it
      if (before) assert.ok(Math.hypot(tip[0] - before[0], tip[1] - before[1]) < h * 0.06, `no jump at ${t}`);
      before = tip;
    }
  });

  test(`a ${w} x ${h} page starts flat on the pad and ends out of sight behind it`, () => {
    assert.ok(strips(w, h, pose(w, h, 0)).reduce((sum, l) => sum + area(l.piece), 0) < w * h * 0.01);
    const last = strips(w, h, pose(w, h, 1)).at(-1);
    assert.ok(last.z1 < -h * 0.8 && Math.abs(last.y1) < h * 0.1);
  });

  test(`a ${w} x ${h} page speeds up once and slows down once`, () => {
    const when = pace(w, h), tip = (u) => { const p = pose(w, h, when(u)), l = strips(w, h, p).at(-1); return l ? [l.y1, l.z1] : [p.end, 0]; };
    const speed = Array.from({ length: 24 }, (_, i) => { const a = tip(i / 24), b = tip((i + 1) / 24); return Math.hypot(b[0] - a[0], b[1] - a[1]); });
    const mean = speed.reduce((a, b) => a + b) / 24;
    assert.ok(Math.max(...speed) < mean * 2.2, `no lurches: ${speed.map(Math.round)}`);
    assert.ok(Math.min(...speed.slice(4, 20)) > mean * 0.45, `no stops on the way: ${speed.map(Math.round)}`);
    assert.equal(when(0), 0); assert.equal(when(1), 1);
  });
}
