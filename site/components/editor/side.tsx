'use client';
import { useRef, useState } from 'react';
import { GripVertical, Plus, Trash2, FolderPlus } from 'lucide-react';
import type { Tree } from './store';
import { SECTIONS, SectionIcon } from '../section';

/** "---[control]Control---" is a section called Control with the control icon. */
const isGroup = (p: string) => p.startsWith('---'), part = (p: string) => /^---(?:\[(\w+)\])?(.*)---$/.exec(p)!, label = (p: string) => part(p)[2], icon = (p: string) => part(p)[1] ?? 'general', group = (i: string, n: string) => `---${i === 'general' ? '' : `[${i}]`}${n}---`;
type P = { tree: Tree; page: string; go: (p: string) => void; order: (l: string[]) => void; add: (after?: string) => void; remove: (p: string) => void };
/** The page list. Drag a row, or press Alt with an arrow key on it. */
export function Side({ tree, page, go, order, add, remove }: P) {
  const [drag, setDrag] = useState<number | null>(null), [over, setOver] = useState<number | null>(null), [pick, setPick] = useState<number | null>(null), nav = useRef<HTMLElement>(null), l = tree.list;
  const move = (from: number, to: number) => { if (from === 0 || to === 0) return; const n = [...l], [x] = n.splice(from, 1); n.splice(to > from ? to - 1 : to, 0, x); if (n.join() !== l.join()) order(n); };
  const rename = (i: number, t: string) => { const v = t.replace(/[-\n]{2,}|[\[\]]/g, ' ').trim(); order(v ? l.map((x, k) => k === i ? group(icon(x), v) : x) : l.filter((_, k) => k !== i)); };
  const keys = (e: React.KeyboardEvent, i: number) => { if (!e.altKey || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const up = e.key === 'ArrowUp', to = up ? i - 1 : i + 2; if (to < 1 || to > l.length) return; move(i, to); const at = up ? i - 1 : i + 1; setTimeout(() => nav.current?.querySelectorAll<HTMLElement>('[data-row]')[at]?.focus(), 60); };
  return <nav ref={nav} className="w-side" aria-label="Pages" onDragOver={e => { if (drag != null) { e.preventDefault(); if (e.target === nav.current) setOver(l.length); } }} onDrop={e => { e.preventDefault(); if (drag != null && over != null) move(drag, over); setDrag(null); setOver(null); }}>
    {l.map((p, i) => <div key={p} className={'w-row' + (isGroup(p) ? ' group' : '') + (over === i && drag != null ? ' over' : '') + (over === l.length && i === l.length - 1 && drag != null ? ' under' : '') + (drag === i ? ' held' : '')} draggable={i > 0}
      onDragStart={e => { if ((e.target as HTMLElement).tagName === 'INPUT') { e.preventDefault(); return; } e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/x-page', p); setDrag(i); }} onDragEnd={() => { setDrag(null); setOver(null); }}
      onDragOver={e => { if (drag == null) return; e.preventDefault(); e.stopPropagation(); const b = e.currentTarget.getBoundingClientRect(); setOver(Math.max(1, e.clientY > b.top + b.height / 2 ? i + 1 : i)); }}>
      {i > 0 && <GripVertical className="grip" aria-hidden />}
      {isGroup(p) && <button type="button" className="w-ico sec" aria-label={`Icon for ${label(p)}`} title="Change the icon" aria-expanded={pick === i} onClick={() => setPick(pick === i ? null : i)}><SectionIcon of={icon(p)} /></button>}
      {isGroup(p) && pick === i && <div className="w-pick" role="group" aria-label="Icons" onKeyDown={e => e.key === 'Escape' && setPick(null)} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) setPick(null); }}>{Object.keys(SECTIONS).map((k, n) => <button key={k} type="button" autoFocus={!n} className="w-ico" aria-label={k} title={k} aria-pressed={k === icon(p)} onClick={() => { setPick(null); order(l.map((x, j) => j === i ? group(k, label(x)) : x)); }}><SectionIcon of={k} /></button>)}</div>}
      {isGroup(p) ? <input data-row key={p} defaultValue={label(p)} aria-label="Section name. Clear it to remove the section." onKeyDown={e => { keys(e, i); if (e.key === 'Enter') e.currentTarget.blur(); }} onBlur={e => e.target.value !== label(p) && rename(i, e.target.value)} />
        : <button type="button" data-row className="name" aria-current={p === page ? 'page' : undefined} onClick={() => go(p)} onKeyDown={e => keys(e, i)}><span>{tree.info[p]?.title}</span>{p !== 'index' && tree.info[p]?.status !== 'ready' && <i title="Draft" aria-label="draft" />}</button>}
      {isGroup(p) ? <button type="button" className="w-ico" aria-label={`New page in ${label(p)}`} title="New page here" onClick={() => { let k = i; while (k + 1 < l.length && !isGroup(l[k + 1])) k++; add(l[k]); }}><Plus /></button> : p !== 'index' && <button type="button" className="w-ico" aria-label={`Delete ${tree.info[p]?.title}`} title="Delete" onClick={() => remove(p)}><Trash2 /></button>}
    </div>)}
    <div className="w-new"><button type="button" onClick={() => add()}><Plus />New page</button><button type="button" onClick={() => { let n = 'New section', k = 2; while (l.includes(`---${n}---`)) n = `New section ${k++}`; order([...l, `---${n}---`]); }}><FolderPlus />New section</button></div>
  </nav>;
}
