import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { DocsBody, DocsPage } from 'fumadocs-ui/layouts/docs/page';
import defaults from 'fumadocs-ui/mdx';
import { Card, Cards } from 'fumadocs-ui/components/card';
import { source } from '@/lib/source';
import { CopyToAgent } from '@/components/copy-to-agent';
import * as figures from '@/components/figures';
import { Write } from '@/components/write';

type P = { params: Promise<{ slug?: string[] }> };

export default async function Page({ params }: P) {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  const { body: Body, toc } = await page.data.load();
  const d = page.data;
  const Pages = () => { const list = source.getPages().filter(p => p.slugs.length); return list.length ? <><h2 className="sr-only">Pages</h2><Cards>{list.map(p => <Card key={p.url} href={p.url} title={p.data.title}>{p.data.description}</Card>)}</Cards></> : <p>The first pages are being written.</p>; };
  const proof = [['Result', d.result], ['Tested on', d.testedOn], ['Date', d.date], ['Not tested', d.notTested], ['Still fails', d.stillFails]].filter(r => r[1]);
  return <DocsPage toc={toc} tableOfContent={{ style: 'clerk' }}>
    <div className="lib-head"><h1>{d.title}{d.status === 'draft' && page.slugs.length > 0 && <span className="draft">Draft</span>}</h1><p>{d.description}</p>
      {page.slugs.length > 0 && <CopyToAgent url={`/llms.mdx${page.url}.md`} />}</div>
    {proof.length > 0 && <dl className="proof">{proof.map(([k, v]) => <div key={k} data-k={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
    <DocsBody><Body components={{ ...defaults, ...figures, Write, Pages } as any} /></DocsBody>
  </DocsPage>;
}

export const generateStaticParams = () => source.generateParams();
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return { title: page.slugs.length ? page.data.title : 'K Library', description: page.data.description };
}
