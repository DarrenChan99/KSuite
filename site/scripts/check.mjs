// Stops the build if a page marked ready still has gaps or has no proof, or if any page names an icon that doesn't exist.
import { readdirSync, readFileSync } from 'node:fs';
const icons = JSON.parse(readFileSync(new URL('../lib/icons.json', import.meta.url), 'utf8')), ideas = JSON.parse(readFileSync(new URL('../lib/ideas.json', import.meta.url), 'utf8'));
const dir = new URL('../content/library/', import.meta.url), bad = [], heavy = [];
let ready = 0, draft = 0;
for (const f of readdirSync(dir, { recursive: true })) {
  if (!f.endsWith('.mdx') || f === 'index.mdx') continue;
  const t = readFileSync(new URL(f, dir), 'utf8'), head = t.split('---')[1] ?? '';
  const icon = head.match(/^icon:\s*(\S+)/m)?.[1];
  if (icon && !(icon in icons)) bad.push(`${f}: there is no icon called ${icon}. Pick one from lib/icons.json`);
  // The library teaches how to work it out. A page is not a place to copy finished robot code from.
  const code = [...t.matchAll(/^```java[^\n]*\n([\s\S]*?)^```/gm)].reduce((n, m) => n + m[1].trim().split('\n').length, 0);
  if (code > 6) heavy.push(`${f} ${code}`);
  if (!/^status:\s*ready/m.test(head)) { draft++; continue; }
  ready++;
  if (code > 6) bad.push(`${f}: ${code} lines of Java. Six is the most. Show the idea and how to test it, not the finished code`);
  const gaps = (t.match(/<Write/g) ?? []).length;
  if (gaps) bad.push(`${f}: ${gaps} gap${gaps > 1 ? 's' : ''} left to write`);
  for (const k of ['testedOn', 'date', 'notTested']) if (!new RegExp(`^${k}:\\s*\\S`, 'm').test(head)) bad.push(`${f}: ${k} is missing`);
}
for (const i of ideas) if (!(i.icon in icons)) bad.push(`ideas.json, ${i.title}: there is no icon called ${i.icon}`);
console.log(`${ready} ready, ${draft} draft`);
if (heavy.length) console.log(`${heavy.length} pages have more than six lines of Java, so they can't be marked ready yet:\n  ${heavy.join(', ')}`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
