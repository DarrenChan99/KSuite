import { loader } from 'fumadocs-core/source';
import { defineDocs } from 'fumadocs-mdx/macro';
import { metaSchema, pageSchema } from 'fumadocs-core/source/schema';
import { z } from 'zod';

/** How to use the tools. The library (lib/source.ts) teaches the math; this says which button to press. */
const docs = defineDocs({
  dir: 'content/docs',
  docs: { schema: pageSchema.extend({ tested: z.string().optional(), aliases: z.array(z.string()).optional() }) },
  meta: { schema: metaSchema },
});

export const docsSource = loader(docs.toFumadocsSource(), { baseUrl: '/docs' });
