'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

type Pair = [from: string, to: string, on?: boolean];
/** A box with soft lines between things in it, by id. Measured after layout, so the words can wrap however they like. The lines are decoration: the order in the page says the same. */
export function Wired({ pairs, className, children }: { pairs: Pair[]; className: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), [lines, set] = useState<{ d: string; on?: boolean }[]>([]), key = JSON.stringify(pairs);
  useEffect(() => {
    const list = JSON.parse(key) as Pair[], el = (id: string) => document.getElementById(id);
    const draw = () => { const o = box.current!.getBoundingClientRect(); set(list.flatMap(([a, b, on]) => {
      const p = el(a)?.getBoundingClientRect(), q = el(b)?.getBoundingClientRect(); if (!p?.width || !q?.width) return [];
      const s = q.x + q.width / 2 > p.x + p.width / 2 ? 1 : -1, x1 = (s > 0 ? p.right : p.left) - o.x, x2 = (s > 0 ? q.left - 9 : q.right + 9) - o.x, y1 = p.y + p.height / 2 - o.y, y2 = q.y + q.height / 2 - o.y, m = (x1 + x2) / 2;
      return [{ d: `M${x1} ${y1}C${m} ${y1} ${m} ${y2} ${x2} ${y2}`, on }];
    })); };
    const r = new ResizeObserver(draw); r.observe(box.current!); for (const id of new Set(list.flatMap(p => [p[0], p[1]]))) { const e = el(id); if (e) r.observe(e); }
    return () => r.disconnect();
  }, [key]);
  return <div className={`wired ${className}`} ref={box}>{children}<svg className="wires" aria-hidden>{lines.map((l, i) => <path key={i} d={l.d} data-on={l.on || undefined} />)}</svg></div>;
}
