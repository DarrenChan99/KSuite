'use client';
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { Node, mergeAttributes, InputRule } from '@tiptap/core';
import { NodeViewContent, NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { Table, TableRow, TableHeader, TableCell } from '@tiptap/extension-table';
import { Placeholder } from '@tiptap/extensions';
import { Code } from '@tiptap/extension-code';
import { CodeBlock } from '@tiptap/extension-code-block';
import { ListItem } from '@tiptap/extension-list';
import katex from 'katex';
import * as diagrams from '../diagrams';

export const FIGURES: Record<string, ComponentType> = { ...diagrams } as any;
/** "DriftLab" reads as "Drift lab". */
export const named = (n: string) => n.replace(/(?<!^)([A-Z])/g, ' $1').toLowerCase().replace(/^./, c => c.toUpperCase());
export const PagesList = createContext<ReactNode>(null);

const tex = (t: string, displayMode: boolean) => { try { return { html: katex.renderToString(t || (displayMode ? '\\text{empty equation}' : '\\text{?}'), { displayMode, throwOnError: true }), bad: '' }; } catch (e) { return { html: '', bad: (e as Error).message.replace(/^KaTeX parse error:\s*/, '') }; } };
/** Shows the last equation that worked while you are in the middle of typing the next one. */
function Tex({ t, display = false }: { t: string; display?: boolean }) { const last = useRef(''), r = useMemo(() => tex(t, display), [t, display]); if (r.html) last.current = r.html; return <><span dangerouslySetInnerHTML={{ __html: last.current }} />{r.bad && <span className="w-bad">{r.bad}</span>}</>; }

function Area({ value, set, done, label, mono = true }: { value: string; set: (v: string) => void; done: () => void; label: string; mono?: boolean }) {
  const r = useRef<HTMLTextAreaElement>(null); useEffect(() => { r.current?.focus({ preventScroll: true }); r.current?.select(); }, []); useEffect(() => { const e = r.current!; e.style.height = '0'; e.style.height = e.scrollHeight + 'px'; }, [value]);
  return <textarea ref={r} className={mono ? 'w-code' : ''} aria-label={label} spellCheck={!mono} value={value} onChange={e => set(e.target.value)} onKeyDown={e => { if (e.key === 'Escape' || (e.key === 'Enter' && (e.metaKey || e.ctrlKey))) { e.preventDefault(); done(); } }} />;
}
/** Focus moves now, not on the next frame, so the next letter isn't lost. */
const after = (p: NodeViewProps) => { const at = p.getPos()! + p.node.nodeSize; p.editor.chain().focus().command(({ tr, state, dispatch }) => { if (dispatch && !tr.doc.nodeAt(at)) tr.insert(at, state.schema.nodes.paragraph.create()); return true; }).setTextSelection(at + 1).run(); p.editor.view.focus(); };

const MathBlock = Node.create({
  name: 'mathBlock', group: 'block', atom: true, draggable: true, addAttributes: () => ({ tex: { default: '' }, fresh: { default: false, rendered: false } }), parseHTML: () => [{ tag: 'div[data-math]', getAttrs: e => ({ tex: e.getAttribute('data-math') }) }], renderHTML: ({ node }) => ['div', { 'data-math': node.attrs.tex }],
  addInputRules() { return [new InputRule({ find: /^\$\$\s$/, handler: ({ state, range }) => { const p = state.doc.resolve(range.from); state.tr.replaceWith(p.before(), p.after(), this.type.create({ fresh: true })); } })]; },
  renderText: ({ node }) => `$$\n${node.attrs.tex}\n$$`,
  addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => { const [on, set] = useState(!!p.node.attrs.fresh), t = p.node.attrs.tex; useEffect(() => { if (p.node.attrs.fresh) p.updateAttributes({ fresh: false }); }, []);
    return <NodeViewWrapper className={'w-atom' + (p.selected ? ' picked' : '')}><div className="w-math" onClick={() => set(true)} role="button" aria-label="Edit equation" tabIndex={-1}><Tex t={t} display /></div>
      {on && <div className="w-edit" onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) set(false); }}><Area label="Equation in LaTeX" value={t} set={tex => p.updateAttributes({ tex })} done={() => { set(false); after(p); }} /><p>LaTeX, for example <code>{'v = \\frac{d}{t}'}</code>. Escape when you're done.</p></div>}</NodeViewWrapper>; }),
});
const MathInline = Node.create({
  name: 'mathInline', group: 'inline', inline: true, atom: true, addAttributes: () => ({ tex: { default: '' }, fresh: { default: false, rendered: false } }), parseHTML: () => [{ tag: 'span[data-math]', getAttrs: e => ({ tex: e.getAttribute('data-math') }) }], renderHTML: ({ node }) => ['span', { 'data-math': node.attrs.tex }],
  addInputRules() { return [new InputRule({ find: /(?:^|\s)\$([^$\s](?:[^$]*[^$\s])?)\$$/, handler: ({ state, range, match }) => { const from = range.from + (match[0].startsWith('$') ? 0 : 1); state.tr.replaceWith(from, range.to, this.type.create({ tex: match[1] })); } })]; },
  renderText: ({ node }) => `$${node.attrs.tex}$`,
  addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => { const [on, set] = useState(!!p.node.attrs.fresh); useEffect(() => { if (p.node.attrs.fresh) p.updateAttributes({ fresh: false }); }, []); const done = () => { set(false); p.editor.commands.focus(p.getPos()! + 1); p.editor.view.focus(); };
    return <NodeViewWrapper as="span" className={'w-inline' + (p.selected ? ' picked' : '')}><span onClick={() => set(true)}><Tex t={p.node.attrs.tex} /></span>{on && <span className="w-pop"><input className="w-code" autoFocus aria-label="Equation in LaTeX" value={p.node.attrs.tex} onChange={e => p.updateAttributes({ tex: e.target.value })} onBlur={() => set(false)} onKeyDown={e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); done(); } }} /></span>}</NodeViewWrapper>; }),
});
const Gap = Node.create({
  name: 'gap', group: 'top', content: 'block+', defining: true, isolating: true, draggable: true, addAttributes: () => ({ about: { default: '' } }), parseHTML: () => [{ tag: 'aside[data-gap]', getAttrs: e => ({ about: e.getAttribute('data-gap') }) }], renderHTML: ({ node }) => ['aside', { 'data-gap': node.attrs.about }, 0],
  addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => <NodeViewWrapper as="aside" className="write"><div className="w-gap" contentEditable={false}><b>Ken writes: </b><input aria-label="What is missing" placeholder="what is missing here" value={p.node.attrs.about} onChange={e => p.updateAttributes({ about: e.target.value })} />
    <button type="button" className="w-mini" title="Keep the text below, drop the box. The facts inside become part of the page." onClick={() => { const at = p.getPos()!; p.editor.chain().focus().command(({ tr }) => { tr.replaceWith(at, at + p.node.nodeSize, p.node.content); return true; }).run(); }}>Filled in</button></div><NodeViewContent /></NodeViewWrapper>),
});
const Callout = Node.create({
  name: 'callout', group: 'top', content: 'block+', defining: true, isolating: true, draggable: true, addAttributes: () => ({ type: { default: 'info' }, title: { default: '' } }), parseHTML: () => [{ tag: 'div[data-callout]', getAttrs: e => ({ type: e.getAttribute('data-callout'), title: e.getAttribute('data-title') ?? '' }) }], renderHTML: ({ node }) => ['div', { 'data-callout': node.attrs.type, 'data-title': node.attrs.title }, 0],
  addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => <NodeViewWrapper className="w-callout" data-type={p.node.attrs.type}><div className="w-gap" contentEditable={false}><select aria-label="Kind of note" value={p.node.attrs.type} onChange={e => p.updateAttributes({ type: e.target.value })}><option value="info">Note</option><option value="warn">Careful</option><option value="error">Danger</option></select><input aria-label="Note title" placeholder="Title, if you want one" value={p.node.attrs.title} onChange={e => p.updateAttributes({ title: e.target.value })} /></div><NodeViewContent /></NodeViewWrapper>),
});
const Figure = Node.create({
  name: 'figure', group: 'block', atom: true, draggable: true, addAttributes: () => ({ name: { default: '' } }), parseHTML: () => [{ tag: 'div[data-figure]', getAttrs: e => ({ name: e.getAttribute('data-figure') }) }], renderHTML: ({ node }) => ['div', { 'data-figure': node.attrs.name }],
  addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => { const F = FIGURES[p.node.attrs.name], list = useContext(PagesList); return <NodeViewWrapper className={'w-atom' + (p.selected ? ' picked' : '')}><div contentEditable={false}>{p.node.attrs.name === 'Pages' ? list ?? <p className="w-note">The list of pages</p> : F ? <F /> : <p className="w-bad">No diagram is called {p.node.attrs.name}</p>}</div></NodeViewWrapper>; }, { stopEvent: ({ event }) => !/^(drag|drop)/.test(event.type) && !!(event.target as HTMLElement).closest?.('.controls,.grip,button,input') }),
});
const Picture = Node.create({
  name: 'picture', group: 'block', atom: true, draggable: true, addAttributes: () => ({ src: { default: '' }, alt: { default: '' } }), parseHTML: () => [{ tag: 'img[src]', getAttrs: e => /^(\/|https:)/.test(e.getAttribute('src') ?? '') ? ({ src: e.getAttribute('src'), alt: e.getAttribute('alt') ?? '' }) : false }], renderHTML: ({ HTMLAttributes }) => ['img', mergeAttributes(HTMLAttributes)],
  addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => <NodeViewWrapper className={'w-atom w-pic' + (p.selected ? ' picked' : '')}><img src={p.node.attrs.src} alt={p.node.attrs.alt} /><input aria-label="What the picture shows" placeholder="Say what the picture shows, for people who can't see it" value={p.node.attrs.alt} onChange={e => p.updateAttributes({ alt: e.target.value })} /></NodeViewWrapper>),
});
const Source = Node.create({
  name: 'source', group: 'top', atom: true, draggable: true, addAttributes: () => ({ text: { default: '' } }), parseHTML: () => [{ tag: 'pre[data-source]', getAttrs: e => ({ text: e.getAttribute('data-source') }) }], renderHTML: ({ node }) => ['pre', { 'data-source': node.attrs.text }],
  addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => { const [on, set] = useState(false); return <NodeViewWrapper className={'w-atom w-source' + (p.selected ? ' picked' : '')}><span>Code the editor can&apos;t show. It stays as it is.</span>{on ? <Area label="Source" value={p.node.attrs.text} set={text => p.updateAttributes({ text })} done={() => set(false)} /> : <pre onDoubleClick={() => set(true)}>{p.node.attrs.text}</pre>}</NodeViewWrapper>; }),
});

export const extensions = [
  StarterKit.configure({ document: false, underline: false, code: false, codeBlock: false, listItem: false, heading: { levels: [1, 2, 3, 4, 5, 6] }, link: { openOnClick: false, autolink: true, defaultProtocol: 'https' }, dropcursor: { color: '#ededed', width: 2 } }),
  Node.create({ name: 'doc', topNode: true, content: '(block|top)+' }),
  Code.extend({ excludes: '' }), ListItem.extend({ content: 'paragraph (paragraph|bulletList|orderedList)*' }),
  CodeBlock.extend({ addAttributes() { return { ...this.parent?.(), meta: { default: null, rendered: false } }; }, addNodeView: () => ReactNodeViewRenderer((p: NodeViewProps) => <NodeViewWrapper className="w-codeblock"><input contentEditable={false} aria-label="Language" placeholder="language" value={p.node.attrs.language ?? ''} onChange={e => p.updateAttributes({ language: e.target.value.trim() || null })} spellCheck={false} /><pre><NodeViewContent<'code'> as="code" /></pre></NodeViewWrapper>) }),
  Table.extend({ addAttributes: () => ({ align: { default: null, rendered: false } }) }).configure({ resizable: false }), TableRow, TableHeader.extend({ content: 'paragraph' }), TableCell.extend({ content: 'paragraph' }),
  MathBlock, MathInline, Gap, Callout, Figure, Picture, Source,
  Placeholder.configure({ includeChildren: true, placeholder: ({ node, editor }) => node.type.name === 'heading' ? 'Heading' : node.type.name === 'paragraph' ? (editor.isEmpty ? "Write, or type / to add something" : 'Type / to add something') : '' }),
];
