'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import type { Slice } from '@tiptap/pm/model';
import { Bold, Italic, Strikethrough, Code, Link2, Sigma, Heading2, Heading3, Plus, GripVertical, Eye, PanelLeft, Copy, Trash2, ArrowUp, ArrowDown, Undo2, Redo2 } from 'lucide-react';
import type { Head } from '@/lib/page-doc.mjs';
import { extensions, PagesList } from './nodes';
import { slash, SlashMenu, type Open } from './slash';
import { Side } from './side';
import { Mark } from '../mark';
import { Clash, type Page, type Store, type Tree } from './store';
import './editor.css';

type Say = { text: string; undo?: () => void; bad?: boolean } | null;

export function App({ store, view }: { store: Store; view?: (p: string) => string }) {
  const [tree, setTree] = useState<Tree>(), [page, setPage] = useState(() => decodeURIComponent(location.hash.slice(1)) || 'index'), [say, setSay] = useState<Say>(null), [side, setSide] = useState(false), flush = useRef<() => Promise<boolean>>(async () => true);
  const wrong = useCallback((e: unknown) => setSay({ text: (e as Error).message, bad: true }), []);
  useEffect(() => { store.tree().then(t => { setTree(t); setPage(p => t.info[p] ? p : 'index'); }, wrong); }, [store, wrong]);
  // The old page is saved before the next one opens. If it can't be saved, you stay on it.
  const go = useCallback(async (p: string) => { setSide(false); if (!await flush.current()) return; setPage(p); history.replaceState(null, '', '#' + p); scrollTo(0, 0); }, []);
  useEffect(() => { const f = () => { const p = decodeURIComponent(location.hash.slice(1)); if (p) go(p); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, [go]);
  useEffect(() => { if (!say || say.bad) return; const t = setTimeout(() => setSay(null), say.undo ? 12000 : 4000); return () => clearTimeout(t); }, [say]);
  if (!tree) return <div className="w-app">{say && <p className="w-say bad" role="alert">{say.text}</p>}</div>;
  const order = (list: string[]) => { const was = tree; setTree({ ...tree, list }); store.order(list).then(setTree, e => { setTree(was); wrong(e); }); };
  const add = async (after?: string) => { try { if (!await flush.current()) return; const t = await store.add('New page', after); setTree(t); await go(t.page); } catch (e) { wrong(e); } };
  const remove = async (p: string) => { try { if (!await flush.current()) return; const t = await store.remove(p); if (p === page) { flush.current = async () => true; await go('index'); } setTree(t); setSay({ text: `Deleted ${tree.info[p].title}`, undo: () => { setSay(null); store.restore(p, t.was).then(n => { setTree(n); go(p); }, wrong); } }); } catch (e) { wrong(e); } };
  return <PagesList.Provider value={<ul className="w-pages">{tree.list.filter(p => !p.startsWith('---') && p !== 'index').map(p => <li key={p}>{tree.info[p]?.title}</li>)}</ul>}>
    <div className={'w-app' + (side ? ' open' : '')}>
      <aside><b className="lib-logo"><Mark of="library" />K Library</b><Side tree={tree} page={page} go={go} order={order} add={add} remove={remove} /></aside>
      {side && <button type="button" className="w-shade" aria-label="Close the page list" onClick={() => setSide(false)} />}
      <Doc key={page} store={store} page={page} view={view?.(page)} flush={flush} side={() => setSide(true)} wrong={wrong} named={(title, status) => setTree(t => t && ({ ...t, info: { ...t.info, [page]: { title: title || page, status } } }))} />
      {say && <div className={'w-say' + (say.bad ? ' bad' : '')} role={say.bad ? 'alert' : 'status'}>{say.text}{say.undo && <button type="button" onClick={say.undo}>Undo</button>}{say.bad && <button type="button" onClick={() => setSay(null)}>OK</button>}</div>}
    </div></PagesList.Provider>;
}

type D = { store: Store; page: string; view?: string; flush: React.RefObject<() => Promise<boolean>>; side: () => void; wrong: (e: unknown) => void; named: (title: string, status: string) => void };
function Doc(p: D) {
  const [got, set] = useState<Page>(), [n, again] = useState(0);
  useEffect(() => { let on = true; p.store.page(p.page).then(g => on && set(g), p.wrong); return () => { on = false; }; }, [n]);
  return got ? <Edit key={got.rev + n} {...p} got={got} reload={() => again(n + 1)} /> : <main className="w-main" />;
}

const PROOF: [keyof Head, string, string][] = [['result', 'Result', 'What happened, with a number'], ['testedOn', 'Conditions', 'Which robot or part, how many runs'], ['date', 'Date', 'December 23, 2026'], ['notTested', 'Not covered', 'What you left out'], ['stillFails', 'Known limits', 'What still goes wrong']];
const looksLikeMarkdown = (t: string) => /^(#{1,6} |[-*] |\d+\. |> |```|\$\$|\|.*\|)/m.test(t) || /\*\*[^*]+\*\*|\[[^\]]+\]\([^)]+\)/.test(t);

function Edit({ store, page, view, got, flush, side, wrong, named, reload }: D & { got: Page; reload: () => void }) {
  const [head, setHead] = useState(got.head), [state, setState] = useState<'saved' | 'dirty' | 'saving' | 'bad' | 'clash'>('saved'), [why, setWhy] = useState(''), [menu, setMenu] = useState<Open>(null), menuNow = useRef<Open>(null), file = useRef<HTMLInputElement>(null);
  const rev = useRef(got.rev), h = useRef(got.head), ed = useRef<Editor>(null), dirty = useRef(false), timer = useRef<ReturnType<typeof setTimeout>>(undefined), busy = useRef<Promise<boolean> | null>(null);
  const show = useCallback((o: Open) => { menuNow.current = o; setMenu(o); }, []);

  const save = useCallback(async (force = false): Promise<boolean> => {
    clearTimeout(timer.current); if (busy.current) await busy.current; if (!dirty.current && !force) return true;
    dirty.current = false; setState('saving');
    busy.current = store.save(page, { head: h.current, doc: ed.current!.getJSON() as Page['doc'], rev: rev.current, force }).then(r => { rev.current = r.rev; if (!dirty.current) setState('saved'); return true; }, e => { dirty.current = true; if (e instanceof Clash) setState('clash'); else { setState('bad'); setWhy(e.message); } return false; });
    const ok = await busy.current; busy.current = null; return ok;
  }, [store, page]);
  const touch = useCallback(() => { dirty.current = true; setState(s => s === 'clash' ? s : 'dirty'); clearTimeout(timer.current); timer.current = setTimeout(() => save(), 700); }, [save]);
  useEffect(() => { flush.current = () => save(); const leave = (e: BeforeUnloadEvent) => { if (dirty.current || busy.current) { save(); e.preventDefault(); } }, hide = () => { if (document.hidden) save(); }; addEventListener('beforeunload', leave); document.addEventListener('visibilitychange', hide); return () => { clearTimeout(timer.current); removeEventListener('beforeunload', leave); document.removeEventListener('visibilitychange', hide); }; }, [save, flush]);

  const pictures = (files: File[], at?: number) => { const pics = files.filter(f => f.type.startsWith('image/')); for (const f of pics) store.image(f).then(src => { const e = ed.current!; if (at != null) e.commands.insertContentAt(Math.min(at, e.state.doc.content.size), { type: 'picture', attrs: { src } }); else e.chain().focus().insertContent({ type: 'picture', attrs: { src } }).run(); }, wrong); return pics.length > 0; };
  const editor = useEditor({
    extensions: useMemo(() => [...extensions, slash(() => file.current?.click(), show, () => menuNow.current)], [show]), content: got.doc, immediatelyRender: true, enableContentCheck: true,
    onContentError: () => { ed.current?.setEditable(false); wrong(new Error("This page has something the editor can't open, so it is read only. The file is unchanged.")); },
    onUpdate: touch,
    editorProps: {
      attributes: { class: 'prose w-body', 'aria-label': 'Page text', role: 'textbox', 'aria-multiline': 'true' },
      handlePaste: (v, e) => {
        const d = e.clipboardData; if (!d) return false; if (d.files.length && !d.getData('text/html')) return pictures([...d.files]);
        const t = d.getData('text/plain'); if (d.types.includes('text/html') && /data-pm-slice/.test(d.getData('text/html')) || v.state.selection.$from.parent.type.spec.code || !looksLikeMarkdown(t)) return false;
        store.paste(t).then(b => ed.current!.chain().focus().insertContent(b).run(), () => ed.current!.commands.insertContent({ type: 'text', text: t })); return true;
      },
      handleDrop: (v, e, _s, moved) => moved || !e.dataTransfer?.files.length ? false : (e.preventDefault(), pictures([...e.dataTransfer.files], v.posAtCoords({ left: e.clientX, top: e.clientY })?.pos)),
    },
  }, []);
  ed.current = editor;
  const info = useEditorState({ editor, selector: ({ editor: e }) => { let gaps = 0; e.state.doc.descendants(n => { if (n.type.name === 'gap') gaps++; return n.type.name === 'gap' ? false : !n.isTextblock; }); return { gaps, undo: e.can().undo(), redo: e.can().redo() }; } });
  const change = (k: keyof Head, v: string) => { const n = { ...h.current, [k]: v }; h.current = n; setHead(n); touch(); if (k === 'title' || k === 'status') named(n.title, n.status || 'draft'); };
  useEffect(() => { const f = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); save(); } }; addEventListener('keydown', f); return () => removeEventListener('keydown', f); }, [save]);
  const missing = [info.gaps ? `${info.gaps} gap${info.gaps > 1 ? 's' : ''} left to write` : '', ...PROOF.filter(([k]) => ['testedOn', 'date', 'notTested'].includes(k) && !head[k].trim()).map(([, n]) => `${n} is empty`)].filter(Boolean), ready = head.status === 'ready', first = page === 'index';

  /** A block dropped anywhere under the text goes to the end. */
  const below = (e: React.DragEvent) => !editor.view.dom.contains(e.target as globalThis.Node) && e.clientY > editor.view.dom.getBoundingClientRect().bottom - 4;

  return <main className="w-main">
    <header className="w-bar"><button type="button" className="w-ico menu" aria-label="Pages" onClick={side}><PanelLeft /></button>
      <span className={'w-state ' + state} role="status">{{ saved: 'Saved', dirty: 'Saving', saving: 'Saving', bad: 'Not saved', clash: 'Not saved' }[state]}</span><i />
      <button type="button" className="w-ico" aria-label="Undo" title="Undo" disabled={!info.undo} onClick={() => editor.chain().focus().undo().run()}><Undo2 /></button><button type="button" className="w-ico" aria-label="Redo" title="Redo" disabled={!info.redo} onClick={() => editor.chain().focus().redo().run()}><Redo2 /></button>
      {!first && <button type="button" className={'w-ready' + (ready ? ' on' : '')} disabled={!ready && missing.length > 0} title={missing.length && !ready ? `Before it's ready: ${missing.join(', ')}` : ''} onClick={() => change('status', ready ? 'draft' : 'ready')}>{ready ? 'Ready' : missing.length ? `Draft, ${missing.length} to do` : 'Mark ready'}</button>}
      {view && <a className="w-view" aria-label="View page" href={view} target="k-view" title="Opens the real page in another tab" onClick={() => save()}><Eye />View page</a>}</header>
    {state === 'bad' && <p className="w-alert" role="alert">{why}<button type="button" onClick={() => save(true)}>Try again</button></p>}
    {state === 'clash' && <p className="w-alert" role="alert">This file was changed outside the editor.<button type="button" onClick={() => { dirty.current = false; reload(); }}>Open that version</button><button type="button" onClick={() => save(true)}>Keep mine</button></p>}
    {ready && missing.length > 0 && <p className="w-alert" role="alert">Marked ready, but the site won&apos;t build: {missing.join(', ')}.<button type="button" onClick={() => change('status', 'draft')}>Back to draft</button></p>}
    <div className="w-page" onDragOver={e => { if (editor.view.dragging && below(e)) e.preventDefault(); }}
        onDrop={e => { const v = editor.view, d = v.dragging as unknown as { slice: Slice; node?: NodeSelection } | null; if (!d || !below(e)) return; e.preventDefault(); const tr = v.state.tr; if (d.node) d.node.replace(tr); else tr.deleteSelection(); tr.insert(tr.doc.content.size, d.slice.content); v.dragging = null; v.dispatch(tr); }}>
      <div className="lib-head"><Grow big label="Title" value={head.title} set={v => change('title', v)} next={() => (document.querySelector('.w-sub') as HTMLElement)?.focus()} /><Grow label="Description" value={head.description} set={v => change('description', v)} next={() => { editor.commands.focus('start'); editor.view.focus(); }} /></div>
      <Blocks editor={editor} /><Bubble editor={editor} /><TableBar editor={editor} /><EditorContent editor={editor} />
      <button type="button" className="w-end" aria-label="Write at the end of the page" tabIndex={-1} onClick={() => { const last = editor.state.doc.lastChild; if (last?.type.name === 'paragraph' && !last.content.size) editor.commands.focus('end'); else editor.chain().insertContentAt(editor.state.doc.content.size, { type: 'paragraph' }).focus('end').run(); editor.view.focus(); /* now, not next frame, or a fast typist loses a letter */ }} />
      {!first && <section className="w-testing"><h2>Testing</h2><p>Shown at the end of the page. Empty lines are left out.</p><dl className="w-proof">{PROOF.map(([k, n, hint]) => <div key={k} data-k={n}><dt><label htmlFor={`w-${k}`}>{n}</label></dt><dd><Grow id={`w-${k}`} hint={hint} label={n} value={head[k]} set={v => change(k, v)} /></dd></div>)}</dl></section>}
    </div>
    <input ref={file} type="file" hidden accept="image/png,image/jpeg,image/webp,image/gif" onChange={e => { pictures([...e.target.files ?? []]); e.target.value = ''; }} />
    {menu && <SlashMenu o={menu} hover={at => show({ ...menu, at })} />}
  </main>;
}

function Grow({ value, set, label, big, next, id, hint }: { value: string; set: (v: string) => void; label: string; big?: boolean; next?: () => void; id?: string; hint?: string }) {
  const r = useRef<HTMLTextAreaElement>(null); useEffect(() => { const e = r.current!, f = () => { e.style.height = '0'; e.style.height = e.scrollHeight + 'px'; }; f(); const o = new ResizeObserver(f); o.observe(e.parentElement!); return () => o.disconnect(); }, [value]);
  return <textarea ref={r} id={id} rows={1} className={big ? 'w-title' : id ? '' : 'w-sub'} aria-label={id ? undefined : label} placeholder={hint ?? label} value={value} onChange={e => set(e.target.value.replace(/\n/g, ' '))} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); next?.(); } }} />;
}

/** Bold, links and the rest, shown over selected text. */
function Bubble({ editor }: { editor: Editor }) {
  const [link, setLink] = useState<string | null>(null), s = useEditorState({ editor, selector: ({ editor: e }) => ({ b: e.isActive('bold'), i: e.isActive('italic'), s: e.isActive('strike'), c: e.isActive('code'), l: e.isActive('link'), h2: e.isActive('heading', { level: 2 }), h3: e.isActive('heading', { level: 3 }) }) });
  useEffect(() => { const k = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key === 'k' && editor.isFocused && !editor.state.selection.empty) { e.preventDefault(); e.stopPropagation(); setLink(editor.getAttributes('link').href ?? ''); } }, off = () => setLink(null); addEventListener('keydown', k, true); editor.on('selectionUpdate', off); return () => { removeEventListener('keydown', k, true); editor.off('selectionUpdate', off); }; }, [editor]);
  const B = (n: string, I: typeof Bold, on: boolean, run: () => void) => <button type="button" className="w-ico" aria-label={n} title={n} aria-pressed={on} onMouseDown={e => e.preventDefault()} onClick={run}><I /></button>, c = () => editor.chain().focus();
  const setHref = () => { const v = link!.trim(); if (!v) c().extendMarkRange('link').unsetLink().run(); else c().extendMarkRange('link').setLink({ href: /^(https?:|mailto:|\/|#)/.test(v) ? v : 'https://' + v }).run(); setLink(null); };
  return <BubbleMenu editor={editor} className="w-bubble" options={{ placement: 'top', offset: 8 }} shouldShow={({ state, editor: e }) => state.selection instanceof TextSelection && !state.selection.empty && !e.isActive('codeBlock') && state.doc.textBetween(state.selection.from, state.selection.to).length > 0}>
    {link != null ? <form onSubmit={e => { e.preventDefault(); setHref(); }}><input autoFocus aria-label="Link address" placeholder="Paste a link, or /library/pid" value={link} onChange={e => setLink(e.target.value)} onKeyDown={e => { if (e.key === 'Escape') { setLink(null); editor.commands.focus(); } }} /><button type="submit">Set</button></form> : <>
      {B('Bold', Bold, s.b, () => c().toggleBold().run())}{B('Italic', Italic, s.i, () => c().toggleItalic().run())}{B('Strike through', Strikethrough, s.s, () => c().toggleStrike().run())}{B('Code', Code, s.c, () => c().toggleCode().run())}{B('Link', Link2, s.l, () => setLink(editor.getAttributes('link').href ?? ''))}
      {B('Math', Sigma, false, () => { const { from, to } = editor.state.selection, t = editor.state.doc.textBetween(from, to); c().insertContentAt({ from, to }, { type: 'mathInline', attrs: { tex: t } }).run(); })}<i />{B('Heading', Heading2, s.h2, () => c().toggleHeading({ level: 2 }).run())}{B('Small heading', Heading3, s.h3, () => c().toggleHeading({ level: 3 }).run())}</>}
  </BubbleMenu>;
}

function TableBar({ editor }: { editor: Editor }) {
  const c = () => editor.chain().focus(), B = (n: string, run: () => void) => <button type="button" className="w-txt" onMouseDown={e => e.preventDefault()} onClick={run}>{n}</button>;
  return <BubbleMenu editor={editor} pluginKey="tableBar" className="w-bubble" options={{ placement: 'top-start', offset: 8 }} shouldShow={({ state, editor: e }) => e.isActive('table') && state.selection.empty} getReferencedVirtualElement={() => { const n = editor.view.domAtPos(editor.state.selection.from).node, t = (n instanceof Element ? n : n.parentElement)?.closest('table'); return t ? { getBoundingClientRect: () => t.getBoundingClientRect() } : null; }}>
    {B('Add row', () => c().addRowAfter().run())}{B('Add column', () => { const t = c().addColumnAfter(); t.run(); })}<i />{B('Delete row', () => c().deleteRow().run())}{B('Delete column', () => c().deleteColumn().run())}{B('Delete table', () => c().deleteTable().run())}</BubbleMenu>;
}

/** The + and the grip beside the block under the pointer. */
function Blocks({ editor }: { editor: Editor }) {
  const [at, set] = useState<{ pos: number; top: number } | null>(null), [open, setOpen] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const page = editor.view.dom.closest('.w-page')!;
    const move = (e: Event) => { if (open || (e as PointerEvent).buttons) return; const y = (e as PointerEvent).clientY, kids = [...editor.view.dom.children] as HTMLElement[], el = kids.find(k => { const b = k.getBoundingClientRect(); return b.height > 0 && y >= b.top - 6 && y <= b.bottom + 6; }); if (!el) return; const i = editor.view.posAtDOM(el, 0), r = editor.state.doc.resolve(Math.min(i, editor.state.doc.content.size)), pos = r.depth ? r.before(1) : i, one = editor.view.nodeDOM(pos) as HTMLElement | null; const b = (one instanceof HTMLElement ? one : el).getBoundingClientRect(), line = parseFloat(getComputedStyle(el).lineHeight) || 28; set({ pos, top: b.top - page.getBoundingClientRect().top + Math.min(b.height, el.matches('p,h1,h2,h3,h4,ul,ol') ? line : 28) / 2 - 14 }); };
    const gone = () => { if (!open) set(null); }; page.addEventListener('pointermove', move); editor.on('update', gone); return () => { page.removeEventListener('pointermove', move); editor.off('update', gone); };
  }, [editor, open]);
  useEffect(() => { if (!open) return; const f = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === 'Escape' : !box.current?.contains(e.target as globalThis.Node)) setOpen(false); }; addEventListener('pointerdown', f); addEventListener('keydown', f); return () => { removeEventListener('pointerdown', f); removeEventListener('keydown', f); }; }, [open]);
  const node = at && at.pos < editor.state.doc.content.size ? editor.state.doc.nodeAt(at.pos) : null; if (!at || !node) return null;
  const { pos } = at, end = pos + node.nodeSize, act = (f: () => void) => () => { f(); setOpen(false); set(null); };
  const shiftBy = (d: 1 | -1) => act(() => { const { state, view } = editor, r = state.doc.resolve(pos), i = r.index(0), o = state.doc.maybeChild(i + d); if (!o) return; const tr = state.tr.delete(pos, end), to = d < 0 ? pos - o.nodeSize : pos + o.nodeSize; tr.insert(to, node); tr.setSelection(NodeSelection.create(tr.doc, to)); view.dispatch(tr.scrollIntoView()); view.focus(); });
  return <div ref={box} className="w-handle" style={{ top: at.top }}>
    <button type="button" className="w-ico" aria-label="Add below" title="Add below" onClick={() => { const empty = node.type.name === 'paragraph' && !node.content.size; const c = editor.chain(); if (!empty) c.insertContentAt(end, { type: 'paragraph' }); c.setTextSelection((empty ? pos : end) + 1).focus().run(); editor.view.focus(); editor.commands.insertContent('/'); }}><Plus /></button>
    <button type="button" className="w-ico grab" aria-label="Move or change this block" title="Drag to move. Click for more." aria-expanded={open} draggable onClick={() => setOpen(!open)} onDragEnd={() => set(null)}
      onDragStart={e => { const v = editor.view, s = NodeSelection.create(v.state.doc, pos); v.dispatch(v.state.tr.setSelection(s)); const { dom, text } = v.serializeForClipboard(s.content()); e.dataTransfer.clearData(); e.dataTransfer.setData('text/html', dom.innerHTML); e.dataTransfer.setData('text/plain', text); e.dataTransfer.effectAllowed = 'move'; const d = v.nodeDOM(pos); if (d instanceof HTMLElement) e.dataTransfer.setDragImage(d, 0, 0); (v as any).dragging = { slice: s.content(), move: true, node: s }; }}><GripVertical /></button>
    {open && <div className="w-menu" role="menu"><button type="button" role="menuitem" onClick={shiftBy(-1)}><ArrowUp />Move up</button><button type="button" role="menuitem" onClick={shiftBy(1)}><ArrowDown />Move down</button><button type="button" role="menuitem" onClick={act(() => editor.commands.insertContentAt(end, node.toJSON()))}><Copy />Duplicate</button><button type="button" role="menuitem" onClick={act(() => editor.chain().focus().deleteRange({ from: pos, to: end }).run())}><Trash2 />Delete</button></div>}
  </div>;
}
