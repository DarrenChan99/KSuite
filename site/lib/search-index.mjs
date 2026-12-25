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
    const page = read(path.join(dir, `${slug}.mdx`), `/library/${slug}/`, topic, sub);
    if (!onlyReady || page.status === 'ready') out.push(page.doc);
  }
  return out;
}

/** The tools' guides, in the same search. @returns {import('./search.mjs').Doc[]} */
export function guideIndex(dir = path.join(process.cwd(), 'content/docs')) {
  let sub = '';
  return JSON.parse(readFileSync(path.join(dir, 'meta.json'), 'utf8')).pages.flatMap(slug => {
    const h = /^---(.*)---$/.exec(slug); if (h) { sub = h[1]; return []; }
    return [read(path.join(dir, `${slug}.mdx`), `/docs/${slug.replace(/(^|\/)index$/, '$1')}`.replace(/\/?$/, '/'), 'Guides', sub).doc];
  });
}

function read(file, url, topic, sub) {
  const [, head, body] = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(readFileSync(file, 'utf8')), y = parse(head);
  const text = body.replace(/<Write[\s\S]*?<\/Write>|<Write[^>]*\/>|\$\$[\s\S]*?\$\$|\]\([^)]*\)/g, ' ').toLowerCase();
  return { status: y.status, doc: { url, title: y.title, desc: y.description ?? '', topic, sub, aliases: y.aliases ?? [], heads: [...body.matchAll(/^##+ (.+)$/gm)].map(m => m[1]), words: [...new Set(text.match(/[a-z][a-z0-9]{2,}/g))].join(' ') } };
}
