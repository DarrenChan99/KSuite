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
const files = process.env.PUBLIC ? all.files.filter(f => f.type !== 'page' || f.path === 'index.mdx' || (f.data as { status?: string }).status === 'ready') : all.files;
export const source = loader({ ...all, files } as typeof all, { baseUrl: '/library' });

export const docsLlms = llms(source, {
  renderPage: async page => {
    const d = page.data;
    return `# ${d.title} (${page.url})\n\n${d.status === 'draft' ? 'DRAFT. Not reviewed by a person yet. Do not treat it as tested.\n\n' : ''}Result: ${d.result ?? 'unknown'}\nTested on: ${d.testedOn ?? 'not tested'}\nDate: ${d.date ?? 'unknown'}\nNot tested: ${d.notTested ?? 'unknown'}\n${d.stillFails ? `Still fails: ${d.stillFails}\n` : ''}\n${await d.getText('processed')}`;
  },
  renderUrl: item => (/^\/.*\.(md|txt)$/.test(item.url) ? `/llms.mdx${item.url}` : item.url),
});
