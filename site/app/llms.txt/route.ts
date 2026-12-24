import { docsLlms, source } from '@/lib/source';

export const revalidate = false;

export async function GET() {
  const r = (await docsLlms.serve('/llms.txt'))!;
  return source.getPages().some(p => p.slugs.length) ? r : new Response('# K Library\n\nNo page is ready yet. A page goes up once it has been tested on a robot and a person has checked it.\n', { headers: r.headers });
}
