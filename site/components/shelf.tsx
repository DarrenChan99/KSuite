import Link from 'next/link';
import type { Node } from 'fumadocs-core/page-tree';
import { pageTree, source } from '@/lib/source';
import ideas from '@/lib/ideas.json';
import { Icon, type IconName } from './icons';
import { Outline, type Leaf, type Topic } from './outline';

/** What the outline shows beside a page: its own figure, moving as it does on the page, and its question. Read from the page's text. */
async function leaf(url: string): Promise<Leaf> {
  const p = source.getPages().find(q => q.url === url)!, raw = await p.data.getText('raw');
  const auto = /<Auto(?: moves=\{\{([\s\S]*?)\}\})?>\s*<(\w+)/.exec(raw);
  const fig = auto?.[2] ?? [...raw.matchAll(/^\s*<([A-Z]\w+) \/>/gm)][0]?.[1];
  const moves = Object.fromEntries([...(auto?.[1] ?? '').matchAll(/(["']?)([^"',:{}[\]]+)\1\s*:\s*\[\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\]/g)].map(m => [m[2].trim(), [+m[3], +m[4]] as [number, number]]));
  const ask = /<Guess [^\n]*?ask=(?:"([^"]*)"|\{'((?:[^'\\]|\\.)*)'\})/.exec(raw);
  return { url, title: p.data.title, desc: p.data.description, draft: p.data.status === 'draft', fig, moves, ask: ask?.[1] ?? ask?.[2] };
}
const leaves = (nodes: Node[]) => Promise.all(nodes.flatMap(n => n.type === 'page' && n.url !== '/library' && n.url !== '/library/' ? [leaf(n.url)] : []));

/** The library's front page: topics, their subtopics, their pages, in meta.json's order. */
export async function Pages() {
  const topics: Topic[] = await Promise.all(pageTree().children.flatMap(t => t.type !== 'folder' ? [] : [(async () => ({
    name: String(t.name), icon: ICONS[(t.icon as { props?: { of?: string } })?.props?.of ?? ''] ?? 'page',
    groups: [{ name: '', pages: await leaves(t.children) }, ...await Promise.all(t.children.flatMap(s => s.type !== 'folder' ? [] : [leaves(s.children).then(pages => ({ name: String(s.name), pages }))]))].filter(g => g.pages.length),
  }))()]));
  if (!topics.length) return <><p>No page is ready yet. A page goes up once it has been tested on a robot and a person has checked it.</p><p><Link href="/">Back to K Suite</Link></p></>;
  return <Outline topics={topics}><Ideas /></Outline>;
}
const ICONS: Record<string, IconName> = { start: 'book', building: 'gear', power: 'battery', sensors: 'sensor', code: 'code', control: 'loop', drive: 'wheel', paths: 'route', vision: 'camera', shooting: 'ball', team: 'checks' };

/** Pages nobody has written yet, from lib/ideas.json. Folded away, and the public build leaves them out. */
function Ideas() {
  if (process.env.PUBLIC) return null;
  return <details className="ideas"><summary>Page ideas, not written yet ({ideas.length})</summary><p>Start one with <code>npm run page</code> and its title. The icon, the question and the drawing idea come filled in.</p>
    <ul>{ideas.map(i => <li key={i.title}><Icon name={i.icon as IconName} /><b>{i.title}</b><span>{i.asks} Needs: {i.needs}</span></li>)}</ul></details>;
}
