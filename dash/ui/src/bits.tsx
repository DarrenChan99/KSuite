import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X } from 'lucide-react';
import { toast } from './store';

export async function copy(text: string, said: string) {
  try { await navigator.clipboard.writeText(text); }
  catch { // The hub's page isn't https, so browsers hide the clipboard. This older way still works.
    const back = document.activeElement as HTMLElement | null, a = document.createElement('textarea'); a.value = text; document.body.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); back?.focus();
    if (!ok) { toast('Your browser blocked copying'); return false; }
  }
  toast(said); return true;
}

export const Empty = ({ children }: { children: React.ReactNode }) => <p className="empty">{children}</p>;
export const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

/** Every search box: a clear X, and Escape clears before it closes anything. */
export function Find({ hint, q, set }: { hint: string; q: string; set: (q: string) => void }) {
  const box = useRef<HTMLInputElement>(null);
  return <label className="find"><Search size={14} /><input ref={box} placeholder={hint} aria-label={hint} value={q} spellCheck={false} autoCapitalize="off" autoCorrect="off" onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Escape' && q) { e.preventDefault(); set(''); } }} />
    {q && <button type="button" className="clear" aria-label="Clear search" title="Clear" onClick={e => { e.preventDefault(); set(''); box.current?.focus(); }}><X size={13} /></button>}</label>;
}

export type Item = { label: string; icon?: React.ReactNode; run: () => void } | { head: string };
/** A right click menu. Arrows move, Enter picks, Escape closes, and focus goes back to where it was. */
export function Menu({ x, y, name, items, close }: { x: number; y: number; name: string; items: Item[]; close: () => void }) {
  const box = useRef<HTMLDivElement>(null), [at, setAt] = useState({ left: x, top: y }), shut = useRef(close); shut.current = close;
  useEffect(() => {
    const b = box.current!, r = b.getBoundingClientRect(), back = document.activeElement as HTMLElement | null;
    setAt({ left: Math.max(8, Math.min(x, innerWidth - r.width - 8)), top: y + r.height > innerHeight - 8 ? Math.max(8, y - r.height) : y }); b.focus();
    const out = (e: Event) => { if (!b.contains(e.target as Node)) shut.current(); }, away = () => shut.current();
    addEventListener('pointerdown', out, true); addEventListener('wheel', out, true); addEventListener('resize', away); addEventListener('blur', away);
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('wheel', out, true); removeEventListener('resize', away); removeEventListener('blur', away); if (b.contains(document.activeElement) || document.activeElement === document.body) back?.focus(); };
  }, [x, y]);
  const key = (e: React.KeyboardEvent) => {
    const l = [...box.current!.querySelectorAll('button')], i = l.indexOf(document.activeElement as HTMLButtonElement), to = { ArrowDown: (i + 1) % l.length, ArrowUp: i <= 0 ? l.length - 1 : i - 1, Home: 0, End: l.length - 1 }[e.key];
    if (to != null) { e.preventDefault(); l[to].focus(); } else if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); close(); }
  };
  return createPortal(<div className="kmenu" role="menu" aria-label={name} tabIndex={-1} ref={box} style={at} onKeyDown={key} onContextMenu={e => e.preventDefault()}>
    {items.map((m, i) => 'head' in m ? <h3 key={i} role="presentation">{m.head}</h3> : <button key={i} role="menuitem" tabIndex={-1} onClick={() => { close(); m.run(); }}>{m.icon}<span>{m.label}</span></button>)}</div>, document.body);
}

/** Right click, a long press or the menu key opens `items` for the thing it was used on. */
export function useMenu(items: (n: string) => Item[]) {
  const [at, setAt] = useState<{ n: string; x: number; y: number } | null>(null), press = useRef<{ x: number; y: number; timer: number } | null>(null), held = useRef(false);
  const drop = () => { clearTimeout(press.current?.timer); press.current = null; };
  useEffect(() => drop, []);
  return {
    /** True once after a long press, whose click must do nothing. */
    held: () => { const h = held.current; held.current = false; return h; },
    on: (n: string) => ({
      onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); drop(); const r = e.currentTarget.getBoundingClientRect(), keyed = !e.clientX && !e.clientY; setAt({ n, x: keyed ? r.left + 24 : e.clientX, y: keyed ? r.bottom : e.clientY }); },
      onPointerDown: (e: React.PointerEvent) => { held.current = false; if (e.pointerType === 'mouse') return; const x = e.clientX, y = e.clientY; press.current = { x, y, timer: window.setTimeout(() => { held.current = true; setAt({ n, x, y }); }, 500) }; },
      onPointerMove: (e: React.PointerEvent) => { const p = press.current; if (p && Math.hypot(e.clientX - p.x, e.clientY - p.y) > 9) drop(); }, onPointerUp: drop, onPointerCancel: drop,
    }),
    shown: at && <Menu x={at.x} y={at.y} name={at.n} items={items(at.n)} close={() => setAt(null)} />,
  };
}
