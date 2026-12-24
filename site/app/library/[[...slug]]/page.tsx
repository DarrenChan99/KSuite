import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Pencil } from 'lucide-react';
import { DocsBody, DocsPage } from 'fumadocs-ui/layouts/docs/page';
import defaults from 'fumadocs-ui/mdx';
import { Card, Cards } from 'fumadocs-ui/components/card';
import { source } from '@/lib/source';
import { CopyToAgent } from '@/components/copy-to-agent';
import * as diagrams from '@/components/diagrams';
import { Write } from '@/components/write';
import { Byline, Testing } from '@/components/proof';
import { CopySelection, MathBox } from '@/components/copy';
import type { ComponentProps } from 'react';

/** KaTeX writes a display equation as a span with this class. It gets the copy buttons. */
const span = (p: ComponentProps<'span'>) => p.className === 'katex-display' ? <MathBox><span {...p} /></MathBox> : <span {...p} />;

type P = { params: Promise<{ slug?: string[] }> };

export default async function Page({ params }: P) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  const { body: Body, toc } = await page.data.load();
  const d = page.data;
  const Pages = () => { const list = source.getPages().filter(p => p.slugs.length); return list.length ? <><h2 className="sr-only">Pages</h2><Cards>{list.map(p => <Card key={p.url} href={p.url} title={p.data.title}>{p.data.description}</Card>)}</Cards></> : <><p>No page is ready yet. A page goes up once it has been tested on a robot and a person has checked it.</p><p><Link href="/">Back to K Suite</Link></p></>; };
  return <DocsPage toc={toc} tableOfContent={{ style: 'clerk' }}>
    <div className="lib-head"><h1>{d.title}{d.status === 'draft' && page.slugs.length > 0 && <span className="draft">Draft</span>}</h1><p>{d.description}</p><Byline d={d} />
      <div className="lib-do">{page.slugs.length > 0 && <CopyToAgent url={`/llms.mdx${page.url}.md`} />}{process.env.K_WRITE && <a className="lib-edit" href={`${process.env.K_WRITE}/#${page.slugs.join('/') || 'index'}`}><Pencil />Edit</a>}</div></div>
    <DocsBody><CopySelection /><Body components={{ ...defaults, ...diagrams, span, Write, Pages } as any} /></DocsBody>
    <Testing d={d} />
  </DocsPage>;
}

export const generateStaticParams = () => source.generateParams();
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return { title: page.slugs.length ? page.data.title : 'K Library', description: page.data.description };
}
