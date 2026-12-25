// The front page holds every page once, and each fault page's branches say what its own table says and lead somewhere real.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FAULTS } from '../lib/faults.mjs';
import { BESIDE, PARTS } from '../lib/parts.mjs';

const pages = JSON.parse(readFileSync(new URL('../content/library/meta.json', import.meta.url), 'utf8')).pages.filter(p => !p.startsWith('---') && p !== 'index');
assert.deepEqual([...PARTS, ...BESIDE].flatMap(p => p.pages).sort(), [...pages].sort(), 'lib/parts.mjs needs each page in meta.json once, under one part');

const text = Object.fromEntries(pages.map(p => [p, readFileSync(new URL(`../content/library/${p}.mdx`, import.meta.url), 'utf8')]));
const heads = p => [...text[p].matchAll(/^## (.+)$/gm)].map(m => m[1].toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-'));
const tables = Object.fromEntries(pages.flatMap(p => { const t = /^\| Likely cause[^|]*\| Quick test \|\n\|[^\n]*\n((?:\|.*\n)+)/m.exec(text[p]); return t ? [[p, t[1].trim().split('\n').map(r => r.split('|')[1].trim())]] : []; }));
assert.deepEqual(Object.keys(FAULTS).sort(), Object.keys(tables).sort(), 'lib/faults.mjs needs each page that has a "Likely cause | Quick test" table, and no others');
for (const [page, rows] of Object.entries(FAULTS)) {
  assert.deepEqual(rows.map(r => r[0]), tables[page], `${page}: the causes in lib/faults.mjs and in the page differ`);
  for (const [cause, where] of rows) { if (!where) continue; const [to, id] = where.split('#'); assert.ok(!to || pages.includes(to), `${page}, ${cause}: no page called ${to}`); assert.ok(id === undefined || heads(to || page).includes(id), `${page}, ${cause}: no heading for ${where}`); }
}
console.log(`parts: ${pages.length} pages in ${PARTS.length + BESIDE.length} places, ${Object.keys(FAULTS).length} fault pages match their tables`);
