// The docs' own rules: links and pictures exist, and every code block is short, titled and followed by words.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const site = fileURLToPath(new URL('..', import.meta.url)), dir = site + 'content/docs/', bad = [];
const pages = readdirSync(dir, { recursive: true }).filter(f => f.endsWith('.mdx')).map(f => f.replaceAll('\\', '/'));
const listed = JSON.parse(readFileSync(dir + 'meta.json', 'utf8')).pages.filter(p => !p.startsWith('---'));
for (const p of listed) if (!pages.includes(p + '.mdx')) bad.push(`meta.json: there is no page ${p}`);
for (const f of pages) {
  const t = readFileSync(dir + f, 'utf8');
  if (!listed.includes(f.slice(0, -4))) bad.push(`${f}: not in meta.json`);
  for (const [, to] of t.matchAll(/(?:\]\(|(?:src|poster)=")(\/[^)"?#]*)/g)) {
    const page = to.match(/^\/docs\/?(.*?)\/?$/)?.[1];
    if (page !== undefined && !/\.\w+$/.test(to)) { if (page && !pages.includes(page + '.mdx') && !pages.includes(page + '/index.mdx')) bad.push(`${f}: broken link ${to}`); }
    else if (!to.startsWith('/dash-demo/') && !existsSync(site + 'public' + to)) bad.push(`${f}: missing file public${to}`);
  }
  const blocks = [...t.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```$/gm)];
  blocks.forEach((b, i) => {
    const after = t.slice(b.index + b[0].length, blocks[i + 1]?.index).trim();
    if (!/title="[^"]+"/.test(b[2])) bad.push(`${f}: a ${b[1]} block has no title`);
    if (b[3].trim().split('\n').length > 8) bad.push(`${f}: a ${b[1]} block is over 8 lines`);
    if (!after || /^(```|#)/.test(after)) bad.push(`${f}: a ${b[1]} block has no words after it`);
  });
}
if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
console.log(`ok  ${pages.length} docs pages`);
