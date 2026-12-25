// Stops the build if a page marked ready still has gaps or has no proof, or if any page names an icon that doesn't exist.
import { readdirSync, readFileSync } from 'node:fs';
const icons = JSON.parse(readFileSync(new URL('../lib/icons.json', import.meta.url), 'utf8')), ideas = JSON.parse(readFileSync(new URL('../lib/ideas.json', import.meta.url), 'utf8'));
const dir = new URL('../content/library/', import.meta.url), bad = [];
let ready = 0, draft = 0;
for (const f of readdirSync(dir, { recursive: true })) {
  if (!f.endsWith('.mdx') || f === 'index.mdx') continue;
  const t = readFileSync(new URL(f, dir), 'utf8'), head = t.split('---')[1] ?? '';
  const icon = head.match(/^icon:\s*(\S+)/m)?.[1];
  if (icon && !(icon in icons)) bad.push(`${f}: there is no icon called ${icon}. Pick one from lib/icons.json`);
  if (!/^status:\s*ready/m.test(head)) { draft++; continue; }
  ready++;
  const gaps = (t.match(/<Write/g) ?? []).length;
  if (gaps) bad.push(`${f}: ${gaps} gap${gaps > 1 ? 's' : ''} left to write`);
  for (const k of ['testedOn', 'date', 'notTested']) if (!new RegExp(`^${k}:\\s*\\S`, 'm').test(head)) bad.push(`${f}: ${k} is missing`);
}
for (const i of ideas) if (!(i.icon in icons)) bad.push(`ideas.json, ${i.title}: there is no icon called ${i.icon}`);
console.log(`${ready} ready, ${draft} draft`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
