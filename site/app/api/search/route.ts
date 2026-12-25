import { buildIndex, guideIndex } from '@/lib/search-index.mjs';

export const revalidate = false;
/** One small file the search box reads. It works on a static host. */
export const GET = () => Response.json([...buildIndex(undefined, !!process.env.PUBLIC), ...guideIndex()]);
