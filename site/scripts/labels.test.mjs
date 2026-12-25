// Names on a drawing must not cover each other or the spots they name, and must stay on the drawing.
import assert from 'node:assert/strict';
import { place, room } from '../lib/labels.ts';

let seed = 3; const r = k => (seed = seed * 48271 % 2147483647) % k;
for (let round = 0; round < 300; round++) {
  const W = 270 + r(410), H = 200 + r(160), tags = Array.from({ length: 1 + r(4) }, () => ({ x: 10 + r(W - 20), y: 10 + r(H - 20), text: 'abcdefghijklmnopqrstuv'.slice(0, 4 + r(16)) }));
  const boxes = place(tags, W, H).map((p, i) => { assert.ok(p.free, 'no room found'); const { w, h } = room(tags[i].text), y = p.y - 17 * 0.34; return [p.x - w / 2, y - h / 2, p.x + w / 2, y + h / 2]; });
  for (const [i, a] of boxes.entries()) {
    assert.ok(a[0] >= -0.01 && a[1] >= -0.01 && a[2] <= W + 0.01 && a[3] <= H + 0.01, 'off the drawing');
    for (const b of boxes.slice(i + 1)) assert.ok(!(a[0] < b[2] - 0.01 && b[0] < a[2] - 0.01 && a[1] < b[3] - 0.01 && b[1] < a[3] - 0.01), 'two names overlap');
    for (const t of tags) assert.ok(!(a[0] < t.x && t.x < a[2] && a[1] < t.y && t.y < a[3]), 'a name covers a spot');
  }
}
console.log('ok  labels: 300 random drawings, no name covers another');
