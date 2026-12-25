// The shape drafts: every page has a place in every shape, names on the map don't cover each other, and the track is one closed line.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROBLEMS } from '../lib/problems.mjs';
import { HOMES, KINDS, PARTS, ROBOT_LOOP, YOUR_LOOP, layout, links, track } from '../lib/shapes.mjs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const { pages: listed } = JSON.parse(read('../content/library/meta.json')), nav = JSON.parse(read('../lib/nav.json'));
const pages = listed.filter(p => !p.startsWith('---') && p !== 'index'), group = {}; let at = '';
for (const p of listed) { const h = /^---\[(\w+)\]/.exec(p); if (h) at = h[1]; else if (!p.startsWith('---')) group[p] = at; }
for (const [name, places] of [['robot', PARTS], ['loop', [...ROBOT_LOOP, ...YOUR_LOOP]]]) assert.deepEqual(places.flatMap(p => p.pages).sort(), [...pages].sort(), `${name}: each page once`);
assert.equal(KINDS.flatMap(k => k.says).length, PROBLEMS.length);
for (const p of PROBLEMS) assert.equal(KINDS.flatMap(k => k.says).filter(s => p.say.startsWith(s)).length, 1, `one kind for "${p.say}"`);

const pairs = links(pages.map(p => [p, read(`../content/library/${p}.mdx`)]));
assert.ok(pairs.some(([a, b]) => a === 'falling-lift' && b === 'counterbalance'));
for (const [way, W, H, w] of [['wide', 1330, 700, l => l.length * 7.4 + 42], ['tall', 358, 2300, l => l.length * 7.7 + 18]]) {
  const m = layout(pages.map(p => ({ id: p, group: group[p], w: w(nav[p]), h: 28 })), pairs, HOMES[way], W, H);
  for (const [i, a] of m.entries()) { assert.ok(a.x - a.w / 2 >= -1 && a.x + a.w / 2 <= W + 1 && a.y >= 13 && a.y <= H - 13, `${way}: ${a.id} is off the sheet`); for (const b of m.slice(i + 1)) assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 - 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 2, `${way}: ${a.id} covers ${b.id}`); }
}
{ let last = track(0, 900, 500), far = 0; for (let i = 1; i <= 2000; i++) { const p = track(i / 2000, 900, 500); far = Math.max(far, Math.hypot(p[0] - last[0], p[1] - last[1])); last = p; } assert.ok(far < 1.3, 'the track has no jump'); assert.ok(Math.hypot(last[0] - 450, last[1]) < 1e-6); }
console.log(`shapes: ${pages.length} pages placed in each shape, ${pairs.length} links, no names overlap`);
