// Stops the build if a page marked ready still has gaps, a long or unexplained snippet, or no proof, or if any page names an icon that doesn't exist.
import { readdirSync, readFileSync } from 'node:fs';
const icons = JSON.parse(readFileSync(new URL('../lib/icons.json', import.meta.url), 'utf8')), ideas = JSON.parse(readFileSync(new URL('../lib/ideas.json', import.meta.url), 'utf8'));
const dir = new URL('../content/library/', import.meta.url), bad = [], heavy = [];
let ready = 0, draft = 0;
for (const f of readdirSync(dir, { recursive: true })) {
  if (!f.endsWith('.mdx') || f === 'index.mdx') continue;
  const t = readFileSync(new URL(f, dir), 'utf8'), head = t.split('---')[1] ?? '';
  const icon = head.match(/^icon:\s*(\S+)/m)?.[1];
  if (icon && !(icon in icons)) bad.push(`${f}: there is no icon called ${icon}. Pick one from lib/icons.json`);
  // Code comes as small snippets: one idea, a title, and words right after it that say what it does.
  const wrong = [];
  for (const m of t.matchAll(/^[ \t]*```java([^\n]*)\n([\s\S]*?)^[ \t]*```[ \t]*$/gm)) {
    const line = t.slice(0, m.index).split('\n').length, n = m[2].replace(/\n$/, '').split('\n').length, after = t.slice(m.index + m[0].length).trimStart();
    if (n > 8) wrong.push(`line ${line}: ${n} lines, 8 is the most`);
    if (!/title="[^"]+"/.test(m[1])) wrong.push(`line ${line}: no title. Write \`\`\`java title="Read the speed"`);
    if (!after || /^(```|#|<|\||\$\$)/.test(after)) wrong.push(`line ${line}: say what it does in words right after it`);
  }
  if (!/^status:\s*ready/m.test(head)) { draft++; if (wrong.length) heavy.push(`${f}: ${wrong.join('; ')}`); continue; }
  ready++;
  for (const w of wrong) bad.push(`${f}, ${w}`);
  const gaps = (t.match(/<Write/g) ?? []).length;
  if (gaps) bad.push(`${f}: ${gaps} gap${gaps > 1 ? 's' : ''} left to write`);
  for (const k of ['testedOn', 'date', 'notTested']) if (!new RegExp(`^${k}:\\s*\\S`, 'm').test(head)) bad.push(`${f}: ${k} is missing`);
}
for (const i of ideas) if (!(i.icon in icons)) bad.push(`ideas.json, ${i.title}: there is no icon called ${i.icon}`);
// Every page sits under a topic in meta.json, once. A page nobody listed would be missing from the site's menus.
// "coming" in meta.json holds pages still being written on another branch, so they have a home before their file arrives.
const { pages: listed, coming = [] } = JSON.parse(readFileSync(new URL('meta.json', dir), 'utf8')), names = readdirSync(dir).filter(f => f.endsWith('.mdx')).map(f => f.slice(0, -4));
for (const n of names) if (!listed.includes(n)) bad.push(`${n}.mdx: add it to content/library/meta.json, under a topic`);
for (const [i, p] of listed.entries()) { if (listed.indexOf(p) !== i) bad.push(`meta.json: ${p} is listed twice`); if (!p.startsWith('---') && !names.includes(p) && !coming.includes(p)) bad.push(`meta.json: there is no page called ${p}`); }
// Search finds a page by the other things people call it. A name on two pages sends half of them to the wrong one, so it needs a reason here.
const SHARED = {
  'limit switch': 'switches and homing in general, and the one sensor', 'touch sensor': 'the same pair',
  'current sensing': 'current as a sensor in general, and feeling for a game piece', 'stall detection': 'the same pair', getcurrent: 'the same pair', 'object detection': 'by camera, or by motor current',
  sysid: 'what the numbers are (feedforward) and how to fit them', ks: 'the same pair', kv: 'the same pair', ka: 'the same pair', characterization: 'the same pair', kg: 'the gravity term, and fitting it',
}, named = new Map();
for (const n of names) {
  if (n === 'index') continue;
  const list = readFileSync(new URL(`${n}.mdx`, dir), 'utf8').split('\n---')[0].match(/^aliases:\s*\[(.*)\]\s*$/m)?.[1].split(',').map(a => a.trim().replace(/^["']|["']$/g, '').toLowerCase()).filter(Boolean);
  if (!list?.length) bad.push(`${n}.mdx: add aliases: [words someone would type to find it]`);
  for (const a of list ?? []) { if (named.has(a) && named.get(a) !== n && !(a in SHARED)) bad.push(`${n}.mdx: "${a}" is already a name for ${named.get(a)}. Keep it on one, or give the reason in SHARED in check.mjs`); named.set(a, n); }
}
// A Try must name a slider its figure has. A question must have its answer among its options, and a figure that plays by itself must have the sliders it names.
const parts = new URL('../components/', import.meta.url), drawn = readdirSync(parts).filter(f => /^(figures.*|concepts|labs)\.tsx$/.test(f)).map(f => readFileSync(new URL(f, parts), 'utf8')).join('').split(/^export function /m);
const sliders = fig => [...(drawn.find(d => d.startsWith(`${fig}(`)) ?? '').matchAll(/<Slide name=(?:"([^"]+)"|\{'([^']+)'\})/g)].map(m => m[1] ?? m[2]);
for (const n of names) {
  const t = readFileSync(new URL(`${n}.mdx`, dir), 'utf8');
  for (const [, moves, fig] of t.matchAll(/<Auto moves=\{\{([\s\S]*?)\}\}>\s*<(\w+)/g)) for (const [, , key] of moves.matchAll(/(["']?)([^"',:{}\[\]]+)\1\s*:/g)) if (!sliders(fig).includes(key.trim())) bad.push(`${n}.mdx: ${fig} has no slider called ${key.trim()}`);
  for (const [, key, fig] of t.matchAll(/<Try [^\n]*?slider="([^"]+)"[^\n]*>\s*<(\w+)/g)) if (!sliders(fig).includes(key)) bad.push(`${n}.mdx: ${fig} has no slider called ${key}`);
  for (const [tag, options, answer] of t.matchAll(/<Guess [^\n]*?options=\{(\[[^\n]*?\])\}[^\n]*?answer=\{(\d+)\}/g)) { let o; try { o = JSON.parse(options); } catch { bad.push(`${n}.mdx: write the options of ${tag.slice(0, 40)}... as ["a", "b"]`); continue; } if (!(answer < o.length)) bad.push(`${n}.mdx: a Guess has answer ${answer} and only ${o.length} options`); }
}
console.log(`${ready} ready, ${draft} draft`);
if (heavy.length) console.log(`Warning: ${heavy.length} drafts have snippets to fix before they can be ready:\n  ${heavy.join('\n  ')}`);
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
