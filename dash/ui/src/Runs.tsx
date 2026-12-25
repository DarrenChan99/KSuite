import { useRef, useState } from 'react';
import { Download, Layers, Trash2 } from 'lucide-react';
import { S, useStore, show, changed, removeRun, renameRun, runName, type Run } from './store';
import { Empty, still } from './bits';

function csv(r: Run) {
  const n = [...r.cols.keys()], rows = r.t.map((t, i) => [((t - r.t0) / 1000).toFixed(3), ...n.map(k => r.cols.get(k)![i] ?? '')].join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([['seconds', ...n].join(',') + '\n' + rows.join('\n')], { type: 'text/csv' })); a.download = `${r.op.replace(/\W+/g, '-')}-${runName(r).replace(/\W+/g, '-').toLowerCase()}.csv`; a.click(); URL.revokeObjectURL(a.href);
}
const when = (ms: number) => { const d = new Date(ms), t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); return d.toDateString() === new Date().toDateString() ? t : `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${t}`; };
const OPEN = 88;

function Row({ r, leave }: { r: Run; leave: (row: HTMLElement) => void }) {
  const [x, setX] = useState(0), [held, setHeld] = useState(false), [naming, setNaming] = useState(false), row = useRef<HTMLDivElement>(null);
  const g = useRef<{ id: number; x: number; y: number; from: number; on: boolean; v: number; t: number } | null>(null), swiped = useRef(false), going = useRef(false);
  const on = S.ghost === r.n, mod = r.constants.filter(c => c.value !== c.start), name = runName(r), compare = () => { S.ghost = on ? null : r.n; changed(); };
  const remove = (to = 0) => { if (going.current) return; going.current = true; const go = () => { leave(row.current!); removeRun(r); }; if (!to || still()) return go(); setX(to * row.current!.offsetWidth); setTimeout(go, 170); };
  const far = () => row.current!.offsetWidth * 0.5;
  const end = (e: React.PointerEvent, cancelled = false) => { const d = g.current; if (!d || d.id !== e.pointerId) return; g.current = null; setHeld(false); if (!d.on) return;
    const quick = Math.abs(d.v) > 0.7 && Math.sign(d.v) === Math.sign(x) && Math.abs(x) > 50;
    if (cancelled) setX(0); else if (Math.abs(x) > far() || quick) remove(Math.sign(x)); else setX(Math.abs(x) > OPEN / 2 && Math.abs(x) >= Math.abs(d.from) ? Math.sign(x) * OPEN : 0); };
  return <div className={'swipe' + (held ? ' held' : '')} role="listitem">
    {x !== 0 && <button className={'del ' + (x > 0 ? 'l' : 'r')} tabIndex={-1} style={{ width: Math.abs(x) }} onClick={() => remove(Math.sign(x))}><Trash2 size={16} /><span>Delete</span></button>}
    <div ref={row} className={'run' + (on ? ' on' : '')} tabIndex={0} role="group" aria-label={`${name}, ${r.op}`} aria-keyshortcuts="Delete F2" style={x ? { transform: `translateX(${x}px)` } : undefined}
      onPointerDown={e => { swiped.current = false; if (e.pointerType === 'mouse' || naming || going.current) return; g.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: x, on: false, v: 0, t: e.timeStamp }; }}
      onPointerMove={e => { const d = g.current; if (!d || d.id !== e.pointerId) return; const dx = e.clientX - d.x;
        if (!d.on) { if (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - d.y)) return; d.on = swiped.current = true; setHeld(true); e.currentTarget.setPointerCapture(e.pointerId); }
        const to = d.from + dx; d.v = (to - x) / Math.max(1, e.timeStamp - d.t); d.t = e.timeStamp; setX(to); }}
      onPointerUp={e => end(e)} onPointerCancel={e => end(e, true)}
      onClickCapture={e => { if (swiped.current || x) { e.preventDefault(); e.stopPropagation(); swiped.current = false; if (!g.current && Math.abs(x) === OPEN) setX(0); } }}
      onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget) && Math.abs(x) === OPEN && !going.current) setX(0); }}
      onKeyDown={e => { if (naming || (e.target as HTMLElement).tagName === 'INPUT' || e.metaKey || e.ctrlKey || e.altKey) return;
        const near = (d: number) => { e.preventDefault(); const l = [...e.currentTarget.closest('.runs')!.querySelectorAll<HTMLElement>('.run')]; l[l.indexOf(e.currentTarget as HTMLElement) + d]?.focus(); };
        if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); if (!e.repeat) remove(); } else if (e.key === 'F2') { e.preventDefault(); setNaming(true); }
        else if (e.key === 'ArrowDown') near(1); else if (e.key === 'ArrowUp') near(-1); else if (e.key === 'Enter' && e.target === e.currentTarget) compare(); }}>
      {naming ? <input className="rename" aria-label={`Name for ${name}`} defaultValue={name} maxLength={60} autoFocus onFocus={e => e.target.select()}
          onKeyDown={e => { if (e.key === 'Escape') { e.preventDefault(); e.currentTarget.value = name; } if (e.key === 'Enter' || e.key === 'Escape') { e.stopPropagation(); e.currentTarget.blur(); row.current?.focus(); } }}
          onBlur={e => { const v = e.target.value.trim(); if (v !== name) renameRun(r, v === `Run ${r.n}` ? '' : v); setNaming(false); }} />
        : <b title="Double click to rename" onDoubleClick={() => setNaming(true)}>{name}</b>}
      <span>{r.op}, {((r.t.at(-1)! - r.t0) / 1000).toFixed(0)} s, {when(r.wall)}</span>
      {r.late && <span className="late">The page opened during this run, so its start may be off.</span>}
      {mod.length > 0 && <code>{mod.map(c => `${c.name} ${show(c.value)}`).join(', ')}</code>}
      <div><button className="btn" aria-pressed={on} onClick={compare}><Layers size={14} />{on ? 'Hide' : 'Compare'}</button><button className="btn" title="Save this run as a CSV file" aria-label={`Save ${name} as CSV`} onClick={() => csv(r)}><Download size={14} />Save</button><button className="ic" title="Delete" aria-label={`Delete ${name}`} onClick={() => remove()}><Trash2 size={15} /></button></div>
    </div></div>;
}

export function Runs() {
  useStore(); const list = useRef<HTMLDivElement>(null);
  /** The row under the pointer or keyboard goes away, so the next one gets the focus. */
  const leave = (row: HTMLElement) => { if (!row.contains(document.activeElement)) return; const l = [...list.current!.querySelectorAll<HTMLElement>('.run')], i = l.indexOf(row); (l[i + 1] ?? l[i - 1] ?? list.current)?.focus(); };
  return <><div className="scroll runs" role="list" aria-label="Saved runs" tabIndex={-1} ref={list}>{S.runs.map(r => <Row key={r.wall} r={r} leave={leave} />)}
    {!S.runs.length && <Empty>Each run is kept here when the OpMode stops. Compare one to see it faintly behind the live graph.</Empty>}</div>
    {!S.canSave && <footer><p>This browser can't store runs. They are gone when you close the page.</p></footer>}</>;
}
