import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Pencil } from 'lucide-react';
import { DocsBody, DocsPage } from 'fumadocs-ui/layouts/docs/page';
import defaults from 'fumadocs-ui/mdx';
import { iconFor, neighbours, slugOf, source } from '@/lib/source';
import * as diagrams from '@/components/diagrams';
import { Icon } from '@/components/icons';
import { Pages } from '@/components/shelf';
import { faultLayout, isFault } from '@/components/fault';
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
  // The front page is the robot: full width, with its own heading and no menus beside it.
  if (!page.slugs.length) return <DocsPage full footer={{ enabled: false }} breadcrumb={{ enabled: false }} tableOfContentPopover={{ enabled: false }}>
    <DocsBody><Body components={{ ...defaults, Pages } as any} /></DocsBody>
  </DocsPage>;
  const fault = isFault(slugOf(page));
  return <DocsPage toc={toc} full={fault} tableOfContent={{ style: 'clerk', enabled: !fault }} footer={{ items: neighbours(page.url) }}>
    <div className="lib-head"><Icon name={iconFor(page)} page={slugOf(page)} /><h1>{d.title}{d.status === 'draft' && <span className="draft">Draft</span>}</h1><p>{d.description}</p><Byline d={d} />
      <div className="lib-do">{process.env.K_WRITE && <a className="lib-edit" href={`${process.env.K_WRITE}/#${page.slugs.join('/')}`}><Pencil />Edit</a>}</div></div>
    <DocsBody><CopySelection /><Body components={{ ...defaults, ...diagrams, span, Write, Pages, ...(fault && { wrapper: faultLayout(slugOf(page)) }) } as any} /></DocsBody>
    <Testing d={d} />
  </DocsPage>;
}

export const generateStaticParams = () => source.generateParams();
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const page = source.getPage((await params).slug);
  if (!page) notFound();
  return { title: page.slugs.length ? page.data.title : 'K Library', description: page.data.description };
}
