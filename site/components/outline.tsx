'use client';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { ChevronRight, Search } from 'lucide-react';
import * as diagrams from './diagrams';
import { Icon, type IconName } from './icons';
import { Auto } from './learn';
import { Mark } from './mark';
import { openOn } from './search';

export type Leaf = { url: string; title?: string; desc?: string; draft: boolean; fig?: string; moves: Record<string, [number, number]>; ask?: string };
export type Topic = { name: string; icon: IconName; groups: { name: string; pages: Leaf[] }[] };

const KEEP = 'k-library-open';
/** An outline that opens one topic at a time, with the figure of whatever you point at playing beside it. */
export function Outline({ topics, children }: { topics: Topic[]; children?: ReactNode }) {
  const all = topics.flatMap(t => t.groups.flatMap(g => g.pages)), [open, setOpen] = useState(''), [at, setAt] = useState(all.find(p => p.fig === 'LoopGap') ?? all.find(p => p.fig));
  const { setOpenSearch } = useSearchContext(), box = useRef<HTMLDivElement>(null), wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { let was = ''; try { was = localStorage.getItem(KEEP) ?? ''; } catch {} const t = topics.find(x => x.name === was); if (t) { setOpen(was); setAt(a => t.groups.flatMap(g => g.pages).find(p => p.fig) ?? a); } return () => clearTimeout(wait.current); }, []);
  // A short wait, so running the pointer down the list doesn't redraw at every line.
  const show = (p?: Leaf) => { clearTimeout(wait.current); if (p?.fig) wait.current = setTimeout(() => setAt(p), 140); };
  // Closing the topic above would pull this one up the screen, so the page scrolls by the same amount.
  const toggle = (e: MouseEvent<HTMLElement>, t: Topic) => {
    e.preventDefault(); const row = e.currentTarget, was = row.getBoundingClientRect().top, next = open === t.name ? '' : t.name;
    setOpen(next); try { localStorage.setItem(KEEP, next); } catch {}
    if (next) show(t.groups.flatMap(g => g.pages).find(p => p.fig));
    requestAnimationFrame(() => { const moved = row.getBoundingClientRect().top - was; if (Math.abs(moved) > 1) scrollBy({ top: moved, behavior: 'instant' }); });
  };
  const Fig = at?.fig ? (diagrams as unknown as Record<string, () => ReactNode>)[at.fig] : undefined;
  return <div className="lib-map not-prose" ref={box}>
    <header><h1><Mark of="library" />K Library</h1><Link href="/">K Suite</Link>
      <div className="ways">{([['fix', 'Fix a problem'], ['learn', 'Learn an idea']] as const).map(([way, name]) => <button type="button" key={way} onClick={() => { openOn(way); setOpenSearch(true); }}>{name}</button>)}</div>
      <button type="button" className="find" onClick={() => { openOn('fix'); setOpenSearch(true); }}><Search aria-hidden />A problem or an idea<kbd>⌘ K</kbd></button></header>
    <div className="cols"><div className="topics">{topics.map(t => { const n = t.groups.reduce((s, g) => s + g.pages.length, 0);
      return <details key={t.name} open={open === t.name}><summary onClick={e => toggle(e, t)} onPointerEnter={e => e.pointerType === 'mouse' && show(t.groups.flatMap(g => g.pages).find(p => p.fig))}>
        <Icon name={t.icon} /><b>{t.name}</b><span>{t.groups.map(g => g.name).filter(Boolean).join(' · ')}</span><i>{n}</i><ChevronRight aria-hidden /></summary>
        <div className="subs">{t.groups.map(g => <section key={g.name || t.name}>{g.name && <h2>{g.name}</h2>}<ul>{g.pages.map(p => <li key={p.url}><Link href={p.url} onPointerEnter={() => show(p)} onFocus={() => show(p)} data-on={at?.url === p.url || undefined}>{p.title}</Link></li>)}</ul></section>)}</div>
      </details>; })}</div>
      {at && Fig && <aside className="peek"><div key={at.url} className="peek-in">
        <div className="peek-fig" aria-hidden="true" inert><Auto moves={Object.keys(at.moves).length ? at.moves : undefined}><Fig /></Auto></div>
        <h2>{at.title}</h2><p>{at.desc}</p>{at.ask && <p className="peek-ask"><b>Can you answer this?</b> {at.ask}</p>}<Link href={at.url}>Read the page</Link></div></aside>}
    </div>{children}
  </div>;
}
