import test from 'node:test';
import assert from 'node:assert/strict';
import { pose, strips } from '../src/notepad.js';

const area = (q) => Math.abs(q.reduce((sum, [x, y], i) => { const [a, b] = q[(i + 1) % q.length]; return sum + x * b - a * y; }, 0)) / 2;

for (const [w, h] of [[610, 460], [270, 660]]) {
  test(`a ${w} x ${h} page moves like paper: bound, unstretched and without jumps`, () => {
    let before;
    for (let t = 0; t <= 1; t += 0.005) {
      const p = pose(w, h, t), l = strips(w, h, p);
      assert.ok(p.from >= w * p.sin - 0.01, `the wire holds the whole top edge at ${t}`);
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
}
