import { createElement, type ReactNode } from 'react';
import type { Folder, Node, Root } from 'fumadocs-core/page-tree';
import { SectionIcon } from '@/components/section';
import { Icon, type IconName } from '@/components/icons';
import names from './icons.json';
import { guessIcon } from './guess-icon.mjs';
import { llms, loader } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';

const docs = defineDocs({
  dir: 'content/library',
  docs: {
    schema: pageSchema.extend({
      status: z.enum(['draft', 'ready']).default('draft'),
      result: z.string().optional(),
      testedOn: z.string().optional(),
      date: z.string().optional(),
      notTested: z.string().optional(),
      stillFails: z.string().optional(),
      aliases: z.array(z.string()).default([]),
    }),
    postprocess: { includeProcessedMarkdown: true },
  },
  meta: { schema: metaSchema },
});

/** PUBLIC=1 npm run build leaves out every page that isn't marked ready. A heading with nothing left under it isn't shown. */
const all = docs.toFumadocsSource();
const ready = (f: (typeof all.files)[number]) => f.type !== 'page' || f.path === 'index.mdx' || (f.data as { status?: string }).status === 'ready';
const files = process.env.PUBLIC ? all.files.filter(ready) : all.files;
export const source = loader({ ...all, files } as typeof all, { baseUrl: '/library', icon: of => of ? createElement(SectionIcon, { of }) : undefined });

/** Every page has an icon: the one it names, or one guessed from its title. */
export const iconFor = (page: { path: string; data: { title?: string; icon?: unknown } }) => (typeof page.data.icon === 'string' && page.data.icon in names ? page.data.icon : guessIcon(`${page.data.title} ${page.path}`)) as IconName;
/** meta.json has two kinds of heading: "---[key]Topic---" and "---Subtopic---". This nests the pages under both. Addresses don't change. */
export function pageTree(): Root {
  const tree = source.getPageTree(), byUrl = new Map(source.getPages().map(p => [p.url, p]));
  const top: Node[] = [], folder = (name: string, icon?: ReactNode): Folder => ({ type: 'folder', $id: `f:${name}`, name, icon, children: [] });
  let topic: Folder | undefined, sub: Folder | undefined;
  for (const n of tree.children) {
    if (n.type === 'separator') {
      if (n.icon || !topic) { topic = folder(String(n.name), n.icon); sub = undefined; top.push(topic); } else { sub = folder(String(n.name)); topic.children.push(sub); }
      continue;
    }
    const p = n.type === 'page' && byUrl.get(n.url);
    (sub ?? topic)?.children.push(p ? { ...n, icon: createElement(Icon, { name: iconFor(p) }) } : n) ?? top.push(n);
  }
  const full = (l: Node[]): Node[] => l.flatMap((n): Node[] => { if (n.type !== 'folder') return [n]; const c = full(n.children); return c.length ? [{ ...n, children: c }] : []; });
  return { ...tree, children: full(top) };
}

/** Previous and next stay inside the page's subtopic. */
export function neighbours(url: string) {
  const find = (l: Node[]): Node[] | undefined => l.some(n => n.type === 'page' && n.url === url) ? l : l.reduce<Node[] | undefined>((got, n) => got ?? (n.type === 'folder' ? find(n.children) : undefined), undefined);
  const list = (find(pageTree().children) ?? []).flatMap(n => n.type === 'page' ? [{ name: n.name, url: n.url }] : []), i = list.findIndex(p => p.url === url);
  return { previous: list[i - 1], next: list[i + 1] };
}

export const docsLlms = llms(source, {
  renderPage: async page => {
    const d = page.data;
    return `# ${d.title} (${page.url})\n\n${d.status === 'draft' ? 'DRAFT. Not reviewed by a person yet. Do not treat it as tested.\n\n' : ''}Result: ${d.result ?? 'unknown'}\nTested on: ${d.testedOn ?? 'not tested'}\nDate: ${d.date ?? 'unknown'}\nNot tested: ${d.notTested ?? 'unknown'}\n${d.stillFails ? `Still fails: ${d.stillFails}\n` : ''}\n${await d.getText('processed')}`;
  },
  renderUrl: item => (/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url),
});
