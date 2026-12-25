'use client';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Search, X } from 'lucide-react';
import type { SharedProps } from 'fumadocs-ui/contexts/search';
import { Icon } from './icons';
import { PROBLEMS } from '@/lib/problems.mjs';
import { searcher, type Doc } from '@/lib/search.mjs';

type Way = 'fix' | 'learn';
/** The page can open the box on one of its two ways in. */
let asked: Way = 'fix';
export const openOn = (way: Way) => { asked = way; };

type Row = { url: string; main: string; side?: string; small?: string; head?: string };
export default function SearchBox({ open, onOpenChange }: SharedProps) {
  const [docs, setDocs] = useState<Doc[]>(), [q, setQ] = useState(''), [way, setWay] = useState<Way>('fix'), [at, setAt] = useState(0), [failed, setFailed] = useState(false);
  const box = useRef<HTMLDialogElement>(null), input = useRef<HTMLInputElement>(null), router = useRouter(), path = usePathname();
  useEffect(() => {
    const d = box.current!;
    if (!open) return void (d.open && d.close());
    setWay(asked); setQ(''); setAt(0); if (!d.open) d.showModal(); input.current?.focus();
    if (!docs) fetch('/api/search').then(r => r.json()).then(setDocs, () => setFailed(true));
  }, [open]);
  useEffect(() => { onOpenChange(false); }, [path]);
  const find = useMemo(() => docs && searcher(docs, PROBLEMS), [docs]);

  // Every row is a link, so arrows and Enter work the same in all the lists.
  const rows: Row[] = useMemo(() => {
    if (!find || !docs) return [];
    if (q.trim()) {
      const r = find(q);
      const ill: Row[] = r.problems.flatMap(p => p.causes.map((c, i) => ({ url: c.url!, main: c.cause, side: c.title, small: `Quick test: ${c.test}`, head: i ? undefined : `Problem: ${p.say}` })));
      const pages: Row[] = r.pages.map((p, i) => ({ url: p.url, main: p.title, side: p.topic, small: p.why, head: i ? undefined : 'Pages' }));
      return r.first === 'problems' ? [...ill, ...pages] : [...pages, ...ill];
    }
    if (way === 'fix') { const have = new Set(docs.map(d => d.url)); return PROBLEMS.flatMap(p => { const c = p.causes.find(c => have.has(`/library/${c[2]}/`)); return c ? [{ url: '', main: p.say }] : []; }); }
    return docs.map((d, i) => ({ url: d.url, main: d.title, side: d.aliases.slice(0, 3).join(', '), head: d.topic === docs[i - 1]?.topic ? undefined : d.topic }));
  }, [find, docs, q, way]);

  useEffect(() => { document.getElementById(`k-hit-${at}`)?.scrollIntoView({ block: 'nearest' }); }, [at]);
  const go = (r?: Row) => { if (!r) return; if (!r.url) { setQ(r.main); setAt(0); input.current?.focus(); return; } onOpenChange(false); router.push(r.url); };
  const keys = (e: KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt(a => rows.length ? (a + (e.key === 'ArrowDown' ? 1 : rows.length - 1)) % rows.length : 0); }
    else if (e.key === 'Enter' && e.target === input.current) { e.preventDefault(); go(rows[at]); }
  };
  return <dialog ref={box} className="ks" aria-label="Search the library" onClose={() => onOpenChange(false)} onKeyDown={keys} onClick={e => e.target === box.current && onOpenChange(false)}>
    <div className="ks-top"><Search aria-hidden /><input ref={input} value={q} onChange={e => { setQ(e.target.value); setAt(0); }} placeholder="A problem, or an idea: robot drifts left, SOTM" aria-label="Search for a problem or an idea" role="combobox" aria-expanded aria-controls="ks-list" aria-activedescendant={rows.length ? `k-hit-${at}` : undefined} autoComplete="off" spellCheck={false} />
      <button type="button" aria-label="Close search" onClick={() => onOpenChange(false)}><X /></button></div>
    {!q.trim() && <div className="ks-ways" role="group" aria-label="Two ways in">{([['fix', 'Fix a problem'], ['learn', 'Learn an idea']] as const).map(([k, n]) => <button type="button" key={k} aria-pressed={way === k} onClick={() => { setWay(k); setAt(0); }}>{n}</button>)}</div>}
    <div id="ks-list" role="listbox" aria-label="Results">{rows.map((r, i) => <div key={i} role="presentation">{r.head && <h3 role="presentation">{r.head}</h3>}
      <button type="button" role="option" id={`k-hit-${i}`} aria-selected={i === at} tabIndex={-1} data-pic={!!r.url || undefined} onPointerMove={() => setAt(i)} onClick={() => go(r)}>{r.url && <Icon name="page" page={/^\/library\/([^/]+)/.exec(r.url)?.[1]} />}<b>{r.main}</b>{r.side && <i>{r.side}</i>}{r.small && <span>{r.small}</span>}</button></div>)}
      {!rows.length && <p>{failed ? 'Search could not load. Check the connection and reload.' : !docs ? 'Loading…' : 'Nothing matches. Try the symptom in other words, or one term.'}</p>}</div>
  </dialog>;
}
