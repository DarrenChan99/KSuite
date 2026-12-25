// Every library page has a drawing and a short name of its own, and nothing is left over.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = p => readFileSync(new URL(p, import.meta.url), 'utf8');
const pages = JSON.parse(read('../content/library/meta.json')).pages.filter(p => !p.startsWith('---')).sort();
const labels = JSON.parse(read('../lib/nav.json'));
const art = [...read('../components/page-icons.tsx').matchAll(/^  '?([a-z0-9-]+)'?: <>/gm)].map(m => m[1]);

assert.deepEqual(Object.keys(labels).sort(), pages, 'lib/nav.json needs one label for each page in meta.json, and no others');
assert.deepEqual(art.sort(), pages, 'components/page-icons.tsx needs one drawing for each page in meta.json, and no others');
for (const [page, label] of Object.entries(labels)) assert.ok(label.length <= 18 && /^\S+( \S+){0,2}$/.test(label), `${page}: "${label}" is over 3 words or 18 characters`);
assert.equal(new Set(Object.values(labels).map(l => l.toLowerCase())).size, pages.length, 'two pages share a label');
console.log(`nav: ${pages.length} pages have a drawing and a label`);
