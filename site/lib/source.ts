import { createElement } from 'react';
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
    }),
    postprocess: { includeProcessedMarkdown: true },
  },
  meta: { schema: metaSchema },
});

/** PUBLIC=1 npm run build leaves out every page that isn't marked ready. */
const all = docs.toFumadocsSource();
const ready = (f: (typeof all.files)[number]) => f.type !== 'page' || f.path === 'index.mdx' || (f.data as { status?: string }).status === 'ready';
const kept = new Set(all.files.filter(f => f.type === 'page' && ready(f)).map(f => f.path.replace(/\.mdx$/, '')));
/** A section heading with nothing under it goes too. */
const tidy = (pages: string[]) => pages.filter((p, i) => p.startsWith('---') ? kept.has(pages.slice(i + 1).find(q => q.startsWith('---') || kept.has(q))!) : kept.has(p));
const files = process.env.PUBLIC ? all.files.filter(ready).map(f => f.path === 'meta.json' ? { ...f, data: { ...f.data, pages: tidy((f.data as { pages: string[] }).pages) } } : f) : all.files;
export const source = loader({ ...all, files } as typeof all, { baseUrl: '/library', icon: of => of ? createElement(SectionIcon, { of }) : undefined });

/** Every page has an icon: the one it names, or one guessed from its title. */
export const iconFor = (page: { path: string; data: { title?: string; icon?: unknown } }) => (typeof page.data.icon === 'string' && page.data.icon in names ? page.data.icon : guessIcon(`${page.data.title} ${page.path}`)) as IconName;
export function pageTree() {
  const tree = source.getPageTree(), byUrl = new Map(source.getPages().map(p => [p.url, p]));
  return { ...tree, children: tree.children.map(n => { const p = n.type === 'page' && byUrl.get(n.url); return p ? { ...n, icon: createElement(Icon, { name: iconFor(p) }) } : n; }) };
}

export const docsLlms = llms(source, {
  renderPage: async page => {
    const d = page.data;
    return `# ${d.title} (${page.url})\n\n${d.status === 'draft' ? 'DRAFT. Not reviewed by a person yet. Do not treat it as tested.\n\n' : ''}Result: ${d.result ?? 'unknown'}\nTested on: ${d.testedOn ?? 'not tested'}\nDate: ${d.date ?? 'unknown'}\nNot tested: ${d.notTested ?? 'unknown'}\n${d.stillFails ? `Still fails: ${d.stillFails}\n` : ''}\n${await d.getText('processed')}`;
  },
  renderUrl: item => (/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url),
});
