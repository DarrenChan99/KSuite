import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { DocsBody, DocsPage } from 'fumadocs-ui/layouts/docs/page';
import defaults from 'fumadocs-ui/mdx';
import { docsSource } from '@/lib/docs-source';
import { Clip, Note, Shot } from '@/components/docs';

type P = { params: Promise<{ slug?: string[] }> };

export default async function Page({ params }: P) {
  const page = docsSource.getPage((await params).slug);
  if (!page) notFound();
  const { body: Body, toc } = await page.data.load();
  const d = page.data;
  return <DocsPage toc={toc} tableOfContent={{ style: 'clerk' }}>
    <div className="lib-head"><h1>{d.title}</h1><p>{d.description}</p>{d.tested && <p className="docs-tested">How far this is tested: {d.tested}</p>}</div>
    <DocsBody><Body components={{ ...defaults, Shot, Clip, Note } as any} /></DocsBody>
  </DocsPage>;
}

export const generateStaticParams = () => docsSource.generateParams();
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const page = docsSource.getPage((await params).slug);
  if (!page) notFound();
  return { title: page.data.title, description: page.data.description };
}
