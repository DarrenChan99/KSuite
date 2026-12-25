import Link from 'next/link';
import type { ReactNode } from 'react';
import { iconFor, source } from '@/lib/source';
import ideas from '@/lib/ideas.json';
import { Icon, type IconName } from './icons';

/** The library's front page: every page, in sidebar order, under its sidebar heading. */
export function Pages() {
  const groups: { name: string; icon?: ReactNode; pages: NonNullable<ReturnType<typeof source.getPage>>[] }[] = [];
  for (const n of source.getPageTree().children) {
    if (n.type === 'separator') { groups.push({ name: String(n.name), icon: n.icon, pages: [] }); continue; }
    const page = n.type === 'page' && source.getPages().find(p => p.url === n.url);
    if (!page || !page.slugs.length) continue;
    if (!groups.length) groups.push({ name: 'Pages', pages: [] });
    groups.at(-1)!.pages.push(page);
  }
  const full = groups.filter(g => g.pages.length);
  if (!full.length) return <><p>No page is ready yet. A page goes up once it has been tested on a robot and a person has checked it.</p><p><Link href="/">Back to K Suite</Link></p></>;
  return <div className="not-prose">{full.map(g => <section className="shelf" key={g.name}><h2>{g.icon}{g.name}</h2><ul>{g.pages.map(p => <li key={p.url}><Link className="tile" href={p.url}><Icon name={iconFor(p)} /><b>{p.data.title}</b><span>{p.data.description}</span></Link></li>)}</ul></section>)}<Ideas /></div>;
}

/** Pages nobody has written yet, from lib/ideas.json. The public build leaves them out. */
function Ideas() {
  if (process.env.PUBLIC) return null;
  return <section className="shelf ideas"><h2>Page ideas</h2><p>Not written yet. Start one with <code>npm run page</code> and its title. The icon, the question and the drawing idea come filled in.</p>
    <ul>{ideas.map(i => <li key={i.title}><div className="tile"><Icon name={i.icon as IconName} /><b>{i.title}</b><span>{i.asks}</span><span className="need">Needs: {i.needs}</span></div></li>)}</ul></section>;
}
