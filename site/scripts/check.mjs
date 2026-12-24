// Stops the build if a page marked ready still has gaps or has no proof.
import { readdirSync, readFileSync } from 'node:fs';
const dir = new URL('../content/library/', import.meta.url), bad = [];
let ready = 0, draft = 0;
for (const f of readdirSync(dir, { recursive: true })) {
  if (!f.endsWith('.mdx') || f === 'index.mdx') continue;
  const t = readFileSync(new URL(f, dir), 'utf8'), head = t.split('---')[1] ?? '';
  if (!/^status:\s*ready/m.test(head)) { draft++; continue; }
  ready++;
  const gaps = (t.match(/<Write/g) ?? []).length;
  if (gaps) bad.push(`${f}: ${gaps} gap${gaps > 1 ? 's' : ''} left to write`);
  for (const k of ['testedOn', 'date', 'notTested']) if (!new RegExp(`^${k}:\\s*\\S`, 'm').test(head)) bad.push(`${f}: ${k} is missing`);
}
console.log(`${ready} ready, ${draft} draft`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
