import { source } from '@/lib/source';
import { docsSource } from '@/lib/docs-source';
import { createFromSource } from 'fumadocs-core/search/server';

export const revalidate = false;

// One search for both: the library's pages and the docs'.
const both = { ...source, getPages: () => [...source.getPages(), ...docsSource.getPages()] } as typeof source;
export const { staticGET: GET } = createFromSource(both, {
  // https://docs.orama.com/docs/orama-js/supported-languages
  language: 'english',
});
