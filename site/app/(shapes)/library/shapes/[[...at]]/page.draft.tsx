import { Children, isValidElement, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import defaults from 'fumadocs-ui/mdx';
import { iconFor, pageTree, shortFor, slugOf, source } from '@/lib/source';
import { HOMES, SHAPES, SHOWN, layout, links, type Shape } from '@/lib/shapes.mjs';
import * as diagrams from '@/components/diagrams';
import { CopySelection, MathBox } from '@/components/copy';
import { Write } from '@/components/write';
import { Shell } from '@/components/shapes-shell';
import { BranchFront, LoopFront, MapFront, RobotFront, type Leaf, type Topic } from '@/components/shapes-front';
import { BranchPage, LoopPage, MapPage, RobotPage, type Parts } from '@/components/shapes-inside';
import '../shapes.css';

/** Four drafts for Ken to click: /library/shapes/<shape>/ finds a page, /library/shapes/<shape>/falling-lift/ is one page in that shape. The public build leaves this file out: see pageExtensions in next.config.mjs. */
type P = { params: Promise<{ at?: string[] }> };
export const generateStaticParams = () => [{ at: [] as string[] }, ...SHAPES.flatMap(([k]) => [{ at: [k] }, { at: [k, SHOWN] }])];
export const metadata: Metadata = { title: { absolute: 'K Library: shape drafts' }, robots: { index: false }, icons: { icon: '/logos/k-library-tile.svg' } };

export default async function Page({ params }: P) {
  const [shape = 'robot', slug, more] = (await params).at ?? [];
  if (more || slug && slug !== SHOWN || !SHAPES.some(s => s[0] === shape)) notFound();
  const all = source.getPages().filter(p => p.slugs.length), leaf: Record<string, Leaf> = Object.fromEntries(all.map(p => [slugOf(p), { slug: slugOf(p), short: String(shortFor(p)), title: String(p.data.title), desc: String(p.data.description ?? ''), icon: iconFor(p) }]));
  const pairs = links(await Promise.all(all.map(async p => [slugOf(p), await p.data.getText('raw')] as [string, string])));
  return <Shell shape={shape as Shape} inside={!!slug}>{slug ? await inside(shape as Shape, leaf, pairs) : front(shape as Shape, leaf, pairs)}</Shell>;
}

function front(shape: Shape, leaf: Record<string, Leaf>, pairs: [string, string][]) {
  const topics: Topic[] = pageTree().children.flatMap(t => t.type !== 'folder' ? [] : [{ key: t.$id ?? '', name: String(t.name), groups: [t, ...t.children].flatMap(s => s.type !== 'folder' ? [] : [{ name: s === t ? '' : String(s.name), pages: s.children.flatMap(n => n.type === 'page' ? [n.url.split('/').filter(Boolean).pop()!] : []) }]).filter(g => g.pages.length) }]);
  if (shape === 'robot') return <RobotFront leaf={leaf} />;
  if (shape === 'loop') return <LoopFront leaf={leaf} />;
  if (shape === 'branches') return <BranchFront leaf={leaf} topics={topics} />;
  const sheet = (way: 'wide' | 'tall', W: number, H: number, per: number, pad: number, big: number) => ({ W, H, at: layout([
    ...topics.map(t => ({ id: `t:${t.key}`, group: t.key, head: true, w: t.name.length * big + 20, h: 38 })),
    ...topics.flatMap(t => t.groups.flatMap(g => g.pages).map(id => ({ id, group: t.key, w: leaf[id].short.length * per + pad, h: way === 'wide' ? 30 : 34 })))], pairs, HOMES[way], W, H) });
  return <MapFront leaf={leaf} pairs={pairs} topics={topics.map(t => ({ key: t.key, name: t.name, pages: t.groups.flatMap(g => g.pages) }))} wide={sheet('wide', 1330, 700, 7.4, 42, 10.5)} tall={sheet('tall', 358, 2300, 7.7, 18, 10)} />;
}

const span = (p: ComponentProps<'span'>) => p.className === 'katex-display' ? <MathBox><span {...p} /></MathBox> : <span {...p} />;
type El = ReactElement<{ children?: ReactNode; id?: string }>;
const kids = (n: ReactNode) => Children.toArray(n).filter(isValidElement) as El[];
/** Everything of one kind inside a piece of the page. */
const find = (n: ReactNode, is: (e: El) => boolean): El[] => kids(n).flatMap(e => is(e) ? [e] : find(e.props.children, is));

/** Cut the page at its own headings, so every draft shows the same words and none are typed twice. */
async function inside(shape: Shape, leaf: Record<string, Leaf>, pairs: [string, string][]) {
  const page = source.getPage([SHOWN])!, { body: Body } = await page.data.load(), h2 = (defaults as any).h2, table = (defaults as any).table;
  const wrapper = ({ children }: { children?: ReactNode }) => {
    const intro: El[] = [], cut: { name: string; body: El[] }[] = [];
    // MDX hands over one component that makes the page. Run it, to get at the pieces.
    const made = children as El, whole = typeof made.type === 'function' ? (made.type as (p: unknown) => El)(made.props) : made;
    for (const e of kids(whole.props.children)) if (e.type === h2 || e.type === 'h2') cut.push({ name: String(e.props.children), body: [] }); else (cut.at(-1)?.body ?? intro).push(e);
    const grid = intro.find(e => e.type === table || e.type === 'table'), rows = grid ? find(grid.props.children, e => e.type === 'tr').map(r => kids(r.props.children).map(c => c.props.children)) : [];
    const get = (name: string) => { const s = cut.find(c => c.name === name); if (!s) throw new Error(`The shape drafts need a section called "${name}" in ${SHOWN}.mdx`); return <>{s.body}</>; };
    const math = cut.find(c => c.name === 'The math')!.body;
    if (!grid || rows.length < 2 || cut.length !== 6) throw new Error(`${SHOWN}.mdx changed. The shape drafts expect an opening, one table and six sections.`);
    const p: Parts = { symptom: intro[0], heads: rows[0], causes: rows.slice(1), drawing: <>{intro.slice(intro.indexOf(grid) + 1)}</>, math: <>{math}</>, formula: <>{math.slice(0, 2)}</>, drives: <>{math.slice(2)}</>, spring: get('Counterbalance'), measure: get('Measure it yourself'), worked: get('How you know it worked'), next: get('Read next'), sources: get('Sources') };
    const near = { to: pairs.filter(([a]) => a === SHOWN).map(([, b]) => leaf[b]), from: pairs.filter(([, b]) => b === SHOWN).map(([a]) => leaf[a]) }, me = { ...leaf[SHOWN], draft: page.data.status === 'draft' };
    const Shown = { robot: RobotPage, loop: LoopPage, branches: BranchPage, map: MapPage }[shape];
    return <Shown p={p} me={me} near={near} />;
  };
  return <><CopySelection /><Body components={{ ...defaults, ...diagrams, span, Write, wrapper } as any} /></>;
}
