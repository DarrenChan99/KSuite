// What search knows about each page, read from the files. Runs at build time and in the test.
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { parse } from 'yaml';

/** @returns {import('./search.mjs').Doc[]} */
export function buildIndex(dir = path.join(process.cwd(), 'content/library'), onlyReady = false) {
  const listed = JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8')).pages, have = new Set(readdirSync(dir)), out = [];
  let topic = '', sub = '';
  for (const slug of listed) {
    const h = /^---(\[\w+\])?(.*)---$/.exec(slug);
    if (h) { if (h[1]) { topic = h[2]; sub = ''; } else sub = h[2]; continue; }
    if (slug === 'index' || !have.has(`${slug}.mdx`)) continue;
    const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(path.join(dir, `${slug}.mdx`), 'utf8')), y = parse(head);
    if (onlyReady && y.status !== 'ready') continue;
    const text = body.replace(/<Write[\s\S]*?<\/Write>|<Write[^>]*\/>|\$\$[\s\S]*?\$\$|\]\([^)]*\)/g, ' ').toLowerCase();
    out.push({ url: `/library/${slug}/`, title: y.title, desc: y.description ?? '', topic, sub, aliases: y.aliases ?? [], heads: [...body.matchAll(/^##+ (.+)$/gm)].map(m => m[1]), words: [...new Set(text.match(/[a-z][a-z0-9]{2,}/g))].join(' ') });
  }
  return out;
}
