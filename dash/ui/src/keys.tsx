import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { S, cmd, undoLast, redoLast, toast } from './store';
import { isMac } from './bits';

export const STOP = 'Shift+Space';
const mod = isMac ? '⌘' : 'Ctrl';
/** Boxes where the browser's own undo should act. A number box counts only while something is typed in it. */
const typing = (e: EventTarget | null) => e instanceof HTMLElement && (e.isContentEditable || e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/checkbox|radio|button/.test((e as HTMLInputElement).type)));
const covered = () => !!document.querySelector('dialog[open], .kmenu, .gmenu, .sheet');

export function useKeys(now: { close: () => boolean; first: string | null; help: () => void }) {
  const at = useRef(now); at.current = now;
  useEffect(() => {
    // Seen before anything else on the page, so a focused Start button can't act on the same Space. Init and Start have no shortcut on purpose.
    let held = false;
    const eat = (e: KeyboardEvent) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const down = (e: KeyboardEvent) => { if (e.code !== 'Space') return; if (e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey && S.phase !== 'stopped') { held = true; eat(e); if (!e.repeat && cmd.op('stop')) toast(`Stop sent with ${STOP}`); } else if (held) eat(e); };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space' && held) { held = false; eat(e); } };
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.isComposing) return;
      const m = isMac ? e.metaKey && !e.ctrlKey : e.ctrlKey && !e.metaKey, k = e.key.toLowerCase(), el = e.target as HTMLElement, text = typing(el);
      if (k === 'escape') { if (!covered() && !el.closest?.('.graph')) at.current.close(); return; }
      if (document.querySelector('dialog[open]')) return;
      if ((m && !e.altKey && k === 'z') || (e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && k === 'y')) { if (text && el.dataset.undo !== 'page') return; e.preventDefault(); if (k === 'y' || e.shiftKey) redoLast(); else undoLast(); return; }
      if ((k === '/' && !text && !m && !e.altKey) || (m && !e.shiftKey && !e.altKey && k === 'f')) {
        const box = (s: string | null | undefined) => s ? document.querySelector<HTMLInputElement>(`.tool[data-name=${s}] .find input`) : null, inside = el.closest?.<HTMLElement>('.tool')?.dataset.name;
        const f = box(inside) ?? box(at.current.first) ?? box('logs') ?? box('signals') ?? box('tune'); if (!f || f === el) return; e.preventDefault(); f.focus(); f.select(); return;
      }
      if (e.key === '?' && !text) { e.preventDefault(); at.current.help(); }
    };
    addEventListener('keydown', down, true); addEventListener('keyup', up, true); addEventListener('keydown', key);
    return () => { removeEventListener('keydown', down, true); removeEventListener('keyup', up, true); removeEventListener('keydown', key); };
  }, []);
}

const LIST: [string, [string, string[]][]][] = [
  ['Robot', [['Stop', ['Shift', 'Space']]]],
  ['Anywhere', [['Undo a change or a deleted run', [mod, 'Z']], ['Redo', isMac ? ['Shift', mod, 'Z'] : [mod, 'Y']], ['Search the open panel', ['/']], ['Close a panel or menu', ['Esc']], ['This list', ['?']]]],
  ['In a number box', [['One step', ['↑', '↓']], ['Ten steps', ['Shift', '↑', '↓']], ['A tenth of a step', [isMac ? '⌥' : 'Alt', '↑', '↓']], ['Save to the robot', ['Enter']], ['Throw away what you typed', ['Esc']]]],
  ['On a saved run', [['Delete', [isMac ? '⌫' : 'Delete']], ['Rename', ['F2']], ['Compare', ['Enter']]]],
];
export function Help({ close }: { close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = box.current!, back = document.activeElement as HTMLElement | null; d.showModal(); return () => { d.close(); back?.focus(); }; }, []);
  return <dialog className="help" ref={box} aria-labelledby="help-title" onCancel={e => { e.preventDefault(); close(); }} onClick={e => { if (e.target === e.currentTarget) close(); }} onKeyDown={e => { if (e.key === '?') { e.preventDefault(); close(); } }}>
    <div><header><h2 id="help-title">Keyboard shortcuts</h2><button className="ic" aria-label="Close" onClick={close}><X size={15} /></button></header>
      {LIST.map(([h, l]) => <section key={h}><h3>{h}</h3><dl>{l.map(([what, keys]) => <div key={what}><dt>{what}</dt><dd>{keys.map(k => <kbd key={k}>{k}</kbd>)}</dd></div>)}</dl></section>)}
      <p>Init and Start have no shortcut, so the robot never moves by accident.</p></div></dialog>;
}
