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
// Every page sits under a topic in meta.json, once. A page nobody listed would be missing from the site's menus.
const listed = JSON.parse(readFileSync(new URL('meta.json', dir), 'utf8')).pages, names = readdirSync(dir).filter(f => f.endsWith('.mdx')).map(f => f.slice(0, -4));
for (const n of names) if (!listed.includes(n)) bad.push(`${n}.mdx: add it to content/library/meta.json, under a topic`);
for (const [i, p] of listed.entries()) { if (listed.indexOf(p) !== i) bad.push(`meta.json: ${p} is listed twice`); if (!p.startsWith('---') && !names.includes(p)) bad.push(`meta.json: there is no page called ${p}`); }
// Search finds a page by the other things people call it. A name on two pages sends half of them to the wrong one, so it needs a reason here.
const SHARED = {}, named = new Map();
for (const n of names) {
  if (n === 'index') continue;
  const list = readFileSync(new URL(`${n}.mdx`, dir), 'utf8').split('\n---')[0].match(/^aliases:\s*\[(.*)\]\s*$/m)?.[1].split(',').map(a => a.trim().replace(/^["']|["']$/g, '').toLowerCase()).filter(Boolean);
  if (!list?.length) bad.push(`${n}.mdx: add aliases: [words someone would type to find it]`);
  for (const a of list ?? []) { if (named.has(a) && named.get(a) !== n && !(a in SHARED)) bad.push(`${n}.mdx: "${a}" is already a name for ${named.get(a)}. Keep it on one, or give the reason in SHARED in check.mjs`); named.set(a, n); }
}
// An Aim must name a slider its figure has. A question must have its answer among its options, and a figure that plays by itself must have the sliders it names.
const parts = new URL('../components/', import.meta.url), drawn = readdirSync(parts).filter(f => /^(figures.*|concepts|labs)\.tsx$/.test(f)).map(f => readFileSync(new URL(f, parts), 'utf8')).join('').split(/^export function /m);
const sliders = fig => [...(drawn.find(d => d.startsWith(`${fig}(`)) ?? '').matchAll(/<Slide name=(?:"([^"]+)"|\{'([^']+)'\})/g)].map(m => m[1] ?? m[2]);
for (const n of names) {
  const t = readFileSync(new URL(`${n}.mdx`, dir), 'utf8');
  for (const [, moves, fig] of t.matchAll(/<Auto moves=\{\{([\s\S]*?)\}\}>\s*<(\w+)/g)) for (const [, , key] of moves.matchAll(/(["']?)([^"',:{}\[\]]+)\1\s*:/g)) if (!sliders(fig).includes(key.trim())) bad.push(`${n}.mdx: ${fig} has no slider called ${key.trim()}`);
  for (const [, key, fig] of t.matchAll(/<Aim [^\n]*?slider="([^"]+)"[^\n]*>\s*<(\w+)/g)) if (!sliders(fig).includes(key)) bad.push(`${n}.mdx: ${fig} has no slider called ${key}`);
  for (const [tag, options, answer] of t.matchAll(/<Guess [^\n]*?options=\{(\[[^\n]*?\])\}[^\n]*?answer=\{(\d+)\}/g)) { let o; try { o = JSON.parse(options); } catch { bad.push(`${n}.mdx: write the options of ${tag.slice(0, 40)}... as ["a", "b"]`); continue; } if (!(answer < o.length)) bad.push(`${n}.mdx: a Guess has answer ${answer} and only ${o.length} options`); }
}
console.log(`${ready} ready, ${draft} draft`);
if (heavy.length) console.log(`${heavy.length} pages have more than six lines of Java, so they can't be marked ready yet:\n  ${heavy.join(', ')}`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
