'use client';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import Link from 'next/link';
import { useSearchContext } from 'fumadocs-ui/contexts/search';
import { Search } from 'lucide-react';
import { SHAPES, SHOWN, type Shape } from '@/lib/shapes.mjs';
import { Icon } from './icons';
import { Mark } from './mark';
import { openOn } from './search';
import type { Leaf } from './shapes-front';

export const to = (shape: Shape, slug: string) => slug === SHOWN ? `/library/shapes/${shape}/${slug}/` : `/library/${slug}/`;

export function Shell({ shape, inside, children }: { shape: Shape; inside: boolean; children: ReactNode }) {
  const { setOpenSearch } = useSearchContext();
  return <div className="sh"><header className="sh-top"><Link href="/library/" className="sh-logo"><Mark of="library" />K Library</Link>
    <nav className="sh-shapes" aria-label="Shape drafts"><ul>{SHAPES.map(([k, n]) => <li key={k}><Link href={`/library/shapes/${k}/${inside ? SHOWN + '/' : ''}`} aria-current={k === shape ? 'page' : undefined} scroll={false}>{n}</Link></li>)}</ul></nav>
    <nav className="sh-level" aria-label="What to look at"><Link href={`/library/shapes/${shape}/`} aria-current={inside ? undefined : 'page'}>Find a page</Link><Link href={`/library/shapes/${shape}/${SHOWN}/`} aria-current={inside ? 'page' : undefined}>Inside a page</Link></nav>
    <button type="button" className="find" onClick={() => { openOn('fix'); setOpenSearch(true); }}><Search aria-hidden />What is going wrong?<kbd>⌘ K</kbd></button></header>
    <main>{children}</main></div>;
}

export function PageLink({ shape, leaf, icon = true }: { shape: Shape; leaf: Leaf; icon?: boolean }) {
  return <Link href={to(shape, leaf.slug)} title={leaf.title} className="sh-page" data-shown={leaf.slug === SHOWN || undefined}>{icon && <Icon name={leaf.icon} page={leaf.slug} />}<span>{leaf.short}</span></Link>;
}

/** Soft lines between things on the page, by id. Measured after layout, so the words can wrap however they like. `way` says which sides they leave from. */
export function Wires({ box, pairs, way = 'x' }: { box: RefObject<HTMLElement | null>; pairs: { a: string; b: string; on?: boolean }[]; way?: 'x' | 'near' }) {
  const [d, set] = useState<{ d: string; on?: boolean }[]>([]), key = pairs.map(p => p.a + p.b + +!!p.on).join();
  const now = useRef(pairs); now.current = pairs;
  useEffect(() => {
    const draw = () => { const o = box.current?.getBoundingClientRect(); if (!o) return; set(now.current.flatMap(({ a, b, on }) => {
      const p = document.getElementById(a)?.getBoundingClientRect(), q = document.getElementById(b)?.getBoundingClientRect(); if (!p?.width || !q?.width) return [];
      const mid = (r: DOMRect) => [r.x + r.width / 2 - o.x, r.y + r.height / 2 - o.y], [px, py] = mid(p), [qx, qy] = mid(q), side = Math.abs(qx - px) - (p.width + q.width) / 2 > -8;
      if (way === 'x' || side) { const s = qx > px ? 1 : -1, x1 = px + s * p.width / 2, x2 = qx - s * q.width / 2, m = (x1 + x2) / 2; return [{ d: `M${x1} ${py}C${m} ${py} ${m} ${qy} ${x2} ${qy}`, on }]; }
      const s = qy > py ? 1 : -1, y1 = py + s * p.height / 2, y2 = qy - s * q.height / 2, m = (y1 + y2) / 2; return [{ d: `M${px} ${y1}C${px} ${m} ${qx} ${m} ${qx} ${y2}`, on }];
    })); };
    draw(); const r = new ResizeObserver(draw); r.observe(box.current!); for (const { a, b } of now.current) for (const id of [a, b]) { const e = document.getElementById(id); if (e) r.observe(e); }
    document.fonts?.ready.then(draw); return () => r.disconnect();
  }, [key, way]);
  return <svg className="sh-wires" aria-hidden>{d.map((p, i) => <path key={i} d={p.d} data-on={p.on || undefined} />)}</svg>;
}
