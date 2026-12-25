'use client';
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Search } from 'lucide-react';
import * as diagrams from './diagrams';
import { Icon, type IconName } from './icons';
import { Auto } from './learn';
import { Mark } from './mark';
import { openOn } from './search';

export type Leaf = { url: string; slug: string; short: string; icon: IconName; title?: string; desc?: string; draft: boolean; fig?: string; moves: Record<string, [number, number]> };
export type Topic = { name: string; short: string; icon: IconName; groups: { name: string; pages: Leaf[] }[] };

const KEEP = 'k-library-open', pagesOf = (t: Topic) => t.groups.flatMap(g => g.pages);
/** Pick a topic by its picture, then a page by its picture. The figure of whatever you point at plays beside them. */
export function Outline({ topics, children }: { topics: Topic[]; children?: ReactNode }) {
  const [on, setOn] = useState(0), topic = topics[on], [at, setAt] = useState(pagesOf(topic).find(p => p.fig));
  const { setOpenSearch } = useSearchContext(), wait = useRef<ReturnType<typeof setTimeout>>(undefined), tabs = useRef<HTMLDivElement>(null);
  const pick = (i: number) => { clearTimeout(wait.current); setOn(i); setAt(pagesOf(topics[i]).find(p => p.fig)); try { localStorage.setItem(KEEP, topics[i].name); } catch {} };
  useEffect(() => { let was = ''; try { was = localStorage.getItem(KEEP) ?? ''; } catch {} const i = topics.findIndex(t => t.name === was); if (i > 0) pick(i); return () => clearTimeout(wait.current); }, []);
  // A short wait, so running the pointer across the pictures doesn't redraw at every one.
  const show = (p: Leaf) => { clearTimeout(wait.current); if (p.fig) wait.current = setTimeout(() => setAt(p), 140); };
  const keys = (e: KeyboardEvent) => { const to = { ArrowRight: on + 1, ArrowLeft: on - 1, Home: 0, End: topics.length - 1 }[e.key]; if (to === undefined) return; e.preventDefault(); const i = (to + topics.length) % topics.length; pick(i); (tabs.current!.children[i] as HTMLElement).focus(); };
  const Fig = at?.fig ? (diagrams as unknown as Record<string, () => ReactNode>)[at.fig] : undefined;
  return <div className="lib-map not-prose">
    <header><h1><Mark of="library" />K Library</h1><Link href="/">K Suite</Link>
      <button type="button" className="find" onClick={() => { openOn('fix'); setOpenSearch(true); }}><Search aria-hidden />What is going wrong?<kbd>⌘ K</kbd></button></header>
    <div className="topics" role="tablist" aria-label="Topics" ref={tabs} onKeyDown={keys}>{topics.map((t, i) => <button type="button" role="tab" id={`t-${i}`} key={t.name} aria-label={t.name} aria-selected={i === on} aria-controls="lib-pages" tabIndex={i === on ? 0 : -1} onClick={() => pick(i)}><Icon name={t.icon} />{t.short}</button>)}</div>
    <div className="cols"><div className="shelf" id="lib-pages" role="tabpanel" aria-labelledby={`t-${on}`} key={topic.name}>{topic.groups.map(g => <section key={g.name || topic.name}>{g.name && <h2>{g.name}</h2>}
      <ul>{g.pages.map(p => <li key={p.url}><Link href={p.url} title={p.title} onPointerEnter={() => show(p)} onFocus={() => show(p)} data-on={at?.url === p.url || undefined}><Icon name={p.icon} page={p.slug} />{p.short}</Link></li>)}</ul></section>)}</div>
      {at && Fig && <aside className="peek"><Link href={at.url} key={at.url} className="peek-in" tabIndex={-1}>
        <div className="peek-fig" aria-hidden="true" inert><Auto moves={Object.keys(at.moves).length ? at.moves : undefined}><Fig /></Auto></div><p>{at.desc}</p></Link></aside>}
    </div>{children}
  </div>;
}
