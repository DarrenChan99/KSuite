import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { S, useStore, type Log } from './store';
import { copy, Empty, Find } from './bits';
import { isSystem } from '../../agent/logs.mjs';

const about = new WeakMap<Log, { system: boolean; text: string; key: number }>(); let keys = 0;
const know = (x: Log) => { let k = about.get(x); if (!k) about.set(x, k = { key: ++keys, system: isSystem(x), text: (x.tag + ' ' + x.text).toLowerCase() }); return k; };
const LINE = 21, SPARE = 12;

function Lit({ text, want }: { text: string; want: string }) {
  const low = text.toLowerCase(); if (!want || low.length !== text.length || !low.includes(want)) return text;
  const out: React.ReactNode[] = []; let i = 0;
  for (let j; (j = low.indexOf(want, i)) >= 0; i = j + want.length) out.push(text.slice(i, j), <mark key={j}>{text.slice(j, j + want.length)}</mark>);
  return <>{out}{text.slice(i)}</>;
}
const Line = memo(({ x, want }: { x: Log; want: string }) => <li className={'l' + x.level} onClick={() => { if (getSelection()?.isCollapsed ?? true) copy(`${(x.t / 1000).toFixed(2)} ${x.level} ${x.tag}: ${x.text}${x.n > 1 ? ` (x${x.n})` : ''}`, 'Line copied'); }}>
  <span>{(x.t / 1000).toFixed(2)}</span><b><Lit text={x.tag} want={want} /></b><p><Lit text={x.text} want={want} /></p>{x.n > 1 && <em title={`${x.n} lines like this in a row. This is the last one.`}>×{x.n}</em>}</li>);

/** Only the lines you can see are on the page, so a full log scrolls as easily as a short one. */
export function Logs() {
  useStore();
  const [q, setQ] = useState(''), [lvl, setLvl] = useState(''), [all, setAll] = useState(false), [, again] = useState(0), box = useRef<HTMLDivElement>(null), list = useRef<HTMLUListElement>(null);
  const stick = useRef(true), hold = useRef<{ x: Log; dy: number } | null>(null), newest = useRef<Log | undefined>(undefined), high = useRef(new WeakMap<Log, number>()), wide = useRef(0);
  const want = q.trim().toLowerCase(), first = S.logs[0], final = S.logs.at(-1);
  const l = useMemo(() => S.logs.filter(x => { const k = know(x); return (!lvl || lvl.includes(x.level)) && (all || !k.system) && (!want || k.text.includes(want)); }), [S.logs, S.logs.length, first, final, want, lvl, all]);
  const tall = (x: Log) => high.current.get(x) ?? LINE;
  // Where each line starts. Lines nobody has looked at yet count as one row tall until they are measured.
  const tops = [0]; for (const x of l) tops.push(tops.at(-1)! + tall(x));
  const total = tops.at(-1)!, view = box.current?.clientHeight || 400, find = (y: number) => { let a = 0, b = l.length; while (a < b) { const m = (a + b) >> 1; if (tops[m + 1] <= y) a = m + 1; else b = m; } return a; };
  const kept = hold.current ? l.indexOf(hold.current.x) : -1;
  if (!stick.current && kept < 0 && l.length) { if (hold.current && first && hold.current.x.t < l[0].t) hold.current = { x: l[0], dy: 0 }; else stick.current = true; }
  const at = stick.current ? Math.max(0, total - view) : tops[Math.max(0, kept)] + (hold.current?.dy ?? 0);
  const a = Math.max(0, find(at) - SPARE), b = Math.min(l.length, find(at + view) + 1 + SPARE);
  if (stick.current) newest.current = l.at(-1);
  const missed = stick.current ? 0 : l.length - 1 - l.lastIndexOf(newest.current!);

  useLayoutEffect(() => {
    const e = box.current!, u = list.current; let moved = false;
    if (u) {
      if (u.clientWidth !== wide.current) { wide.current = u.clientWidth; high.current = new WeakMap(); moved = true; }
      [...u.children].forEach((c, i) => { const h = c.getBoundingClientRect().height; if (h && Math.abs(h - tall(l[a + i])) > 0.5) { high.current.set(l[a + i], h); moved = true; } });
    }
    const y = stick.current ? e.scrollHeight - e.clientHeight : at; if (Math.abs(e.scrollTop - y) > 1) e.scrollTop = y;
    if (moved) again(n => n + 1);
  });
  const scrolled = () => {
    const e = box.current!, y = e.scrollTop; stick.current = e.scrollHeight - y - e.clientHeight < 12;
    const i = Math.min(l.length - 1, find(y)); hold.current = stick.current || i < 0 ? null : { x: l[i], dy: y - tops[i] }; again(n => n + 1);
  };
  return <><div className="bar"><Find hint="Search the log" q={q} set={setQ} /><select aria-label="Level" value={lvl} onChange={e => setLvl(e.target.value)}><option value="">Everything</option><option value="WE">Warnings and errors</option><option value="E">Errors</option></select><label className="tick"><input type="checkbox" checked={all} onChange={e => setAll(e.target.checked)} />System lines</label>{(want || lvl) && <span className="count" role="status">{l.length === 1 ? '1 line' : `${l.length.toLocaleString()} lines`}</span>}</div>
    <div className="logbox"><div className="scroll logs" ref={box} onScroll={scrolled} tabIndex={0} role="region" aria-label="Log lines">
      {l.length > 0 ? <ul ref={list} title="Click a line to copy it" style={{ paddingTop: tops[a], paddingBottom: total - tops[b] }}>{l.slice(a, b).map((x, i) => <Line key={know(x).key} x={x} want={want} />)}</ul> : <Empty>{want ? 'No line has that text.' : 'Nothing to show.'}</Empty>}</div>
      {!stick.current && l.length > 0 && <button className="btn newest" onClick={() => { stick.current = true; hold.current = null; again(n => n + 1); box.current?.focus({ preventScroll: true }); }}><ArrowDown size={14} />{missed > 0 ? `${missed.toLocaleString()} new` : 'Newest'}</button>}</div></>;
}
