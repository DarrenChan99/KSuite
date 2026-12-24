import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Copy, Folder, ScrollText } from 'lucide-react';
import { copy } from './panels';
import { prompt, type Ask } from './prompt';

const KEY = 'k-dash-copy-1';
const saved = (): Ask => { const d: Ask = { mode: 'logs', question: '', folder: '', system: false }; try { return { ...d, ...JSON.parse(localStorage.getItem(KEY)!), question: '' }; } catch { return d; } };
/** Four characters a token is a common rule of thumb. The real count depends on the agent. */
const tokens = (s: string) => { const n = s.length / 4; return n < 1000 ? `${Math.max(100, Math.round(n / 100) * 100)}` : `${(n / 1000).toFixed(1)}k`; };

export function CopyToAgent() {
  const [ask, setAsk] = useState(saved), [open, setOpen] = useState(false), [tick, setTick] = useState(0), box = useRef<HTMLDivElement>(null);
  const set = (x: Partial<Ask>) => setAsk(a => { const n = { ...a, ...x }; const { question, ...keep } = n; localStorage.setItem(KEY, JSON.stringify(keep)); return n; });
  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => setTick(n => n + 1), 2000);
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('pointerdown', out); addEventListener('keydown', esc);
    return () => { clearInterval(t); removeEventListener('pointerdown', out); removeEventListener('keydown', esc); };
  }, [open]);
  const size = useMemo(() => open ? tokens(prompt(ask)) : '', [open, ask, tick]);
  const go = () => { const text = prompt(ask); copy(text, `Copied, about ${tokens(text)} tokens. Paste it to your agent.`); setOpen(false); };
  const folder = ask.mode === 'folder';
  return <div className="copy" ref={box}>
    <button className="k-copy tight" onClick={go}><span className="who">{['claude', 'codex', 'gemini'].map(l => <span key={l}><img src={`./logos/${l}.svg`} alt="" /></span>)}</span><em>Copy to agent</em><Copy className="cp" /></button>
    <button className="ic" aria-label="Choose what to copy" aria-expanded={open} onClick={() => setOpen(!open)}><ChevronDown size={16} /></button>
    {open && <div className="sheet" role="dialog" aria-label="Copy to agent">
      <div className="seg" role="tablist"><button role="tab" aria-selected={!folder} onClick={() => set({ mode: 'logs' })}><ScrollText size={15} strokeWidth={1.6} />Logs</button><button role="tab" aria-selected={folder} onClick={() => set({ mode: 'folder' })}><Folder size={15} strokeWidth={1.6} />Folder</button></div>
      <p>{folder ? 'For an agent on your laptop. It opens your code and pulls the full logs itself.' : 'Works in any chat. The last run and its log are inside the prompt.'}</p>
      <label>Question<textarea rows={2} placeholder="What went wrong in this run?" value={ask.question} onChange={e => set({ question: e.target.value })} /></label>
      <label>{folder ? 'Your code folder' : 'Your code folder (optional)'}<input type="text" spellCheck={false} placeholder="/Users/you/FtcRobotController" value={ask.folder} onChange={e => set({ folder: e.target.value })} /></label>
      {!folder && <label className="tick"><input type="checkbox" checked={ask.system} onChange={e => set({ system: e.target.checked })} />Include system lines</label>}
      <button className="btn" disabled={folder && !ask.folder.trim()} onClick={go}>Copy, about {size} tokens</button>
    </div>}
  </div>;
}
