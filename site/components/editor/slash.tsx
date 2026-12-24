'use client';
import { useEffect, useRef, useState } from 'react';
import { Extension, type Editor, type Range } from '@tiptap/core';
import { Suggestion } from '@tiptap/suggestion';
import { PluginKey } from '@tiptap/pm/state';
import { computePosition, flip, offset, shift } from '@floating-ui/dom';
import { Heading2, Heading3, List, ListOrdered, Quote, Code2, Table2, Minus, Image as Pic, Sigma, SquareRadical, StickyNote, TriangleAlert, PenLine, ChartSpline } from 'lucide-react';
import { FIGURES, named } from './nodes';

type Item = { group: string; title: string; hint: string; words: string; icon: typeof List; run: (e: Editor, r: Range) => void };
/** Puts a block where the slash was, and an empty line after it if it was the last thing on the page. */
const put = (e: Editor, r: Range, node: object) => e.chain().focus().deleteRange(r).insertContent(node).run();
export const items = (pickImage: () => void): Item[] => [
  { group: 'Text', title: 'Heading', hint: '##', words: 'h2 title section', icon: Heading2, run: (e, r) => e.chain().focus().deleteRange(r).setNode('heading', { level: 2 }).run() },
  { group: 'Text', title: 'Small heading', hint: '###', words: 'h3 title', icon: Heading3, run: (e, r) => e.chain().focus().deleteRange(r).setNode('heading', { level: 3 }).run() },
  { group: 'Text', title: 'List', hint: '-', words: 'bullet ul', icon: List, run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run() },
  { group: 'Text', title: 'Numbered list', hint: '1.', words: 'steps ol ordered', icon: ListOrdered, run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run() },
  { group: 'Text', title: 'Quote', hint: '>', words: 'blockquote', icon: Quote, run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run() },
  { group: 'Math and code', title: 'Equation', hint: '$$', words: 'math latex katex formula', icon: Sigma, run: (e, r) => put(e, r, { type: 'mathBlock', attrs: { tex: '', fresh: true } }) },
  { group: 'Math and code', title: 'Math in a sentence', hint: '$x$', words: 'inline latex equation', icon: SquareRadical, run: (e, r) => put(e, r, { type: 'mathInline', attrs: { tex: '', fresh: true } }) },
  { group: 'Math and code', title: 'Code', hint: '```', words: 'java kotlin program', icon: Code2, run: (e, r) => e.chain().focus().deleteRange(r).setNode('codeBlock', { language: 'java' }).run() },
  { group: 'Blocks', title: 'Table', hint: '', words: 'grid rows columns', icon: Table2, run: (e, r) => e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { group: 'Blocks', title: 'Picture', hint: '', words: 'image photo upload', icon: Pic, run: (e, r) => { e.chain().focus().deleteRange(r).run(); pickImage(); } },
  { group: 'Blocks', title: 'Note', hint: '', words: 'callout info tip box', icon: StickyNote, run: (e, r) => put(e, r, { type: 'callout', attrs: { type: 'info' }, content: [{ type: 'paragraph' }] }) },
  { group: 'Blocks', title: 'Careful', hint: '', words: 'callout warning danger safety', icon: TriangleAlert, run: (e, r) => put(e, r, { type: 'callout', attrs: { type: 'warn' }, content: [{ type: 'paragraph' }] }) },
  { group: 'Blocks', title: 'Gap to fill later', hint: '', words: 'write todo missing', icon: PenLine, run: (e, r) => put(e, r, { type: 'gap', attrs: { about: '' }, content: [{ type: 'paragraph' }] }) },
  { group: 'Blocks', title: 'Line', hint: '---', words: 'divider rule separator', icon: Minus, run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run() },
  ...Object.keys(FIGURES).map(name => ({ group: 'Diagrams', title: named(name), hint: '', words: `${name} diagram figure graph`, icon: ChartSpline, run: (e: Editor, r: Range) => put(e, r, { type: 'figure', attrs: { name } }) })),
];
export const find = (all: Item[], q: string) => { const w = q.toLowerCase().trim(); if (!w) return all; const s = (i: Item) => { const t = i.title.toLowerCase(); return t.startsWith(w) ? 0 : t.includes(w) ? 1 : i.words.toLowerCase().includes(w) ? 2 : i.group.toLowerCase().includes(w) ? 3 : 9; }; return all.filter(i => s(i) < 9).sort((a, b) => s(a) - s(b)); };

export type Open = { items: Item[]; at: number; rect: () => DOMRect | null; pick: (i: Item) => void } | null;
/** Typing / at the start of a word opens the menu. The state lives in React, the keys come from the editor. */
export const slash = (pickImage: () => void, show: (o: Open) => void, now: () => Open) => Extension.create({
  name: 'slash',
  addProseMirrorPlugins() {
    const all = items(pickImage);
    return [Suggestion<Item>({
      editor: this.editor, char: '/', pluginKey: new PluginKey('slash'), allowSpaces: true, items: ({ query }) => find(all, query),
      allow: ({ state, range }) => { const p = state.doc.resolve(range.from); return p.parent.type.name === 'paragraph' && !p.parent.type.spec.code; },
      command: ({ editor, range, props }) => props.run(editor, range),
      render: () => ({
        onStart: p => show(p.items.length ? { items: p.items, at: 0, rect: () => p.clientRect?.() ?? null, pick: i => p.command(i) } : null),
        onUpdate: p => show(p.items.length ? { items: p.items, at: 0, rect: () => p.clientRect?.() ?? null, pick: i => p.command(i) } : null),
        onKeyDown: ({ event: e }) => { const o = now(); if (!o) return false; if (e.key === 'Escape') { show(null); return true; } if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { show({ ...o, at: (o.at + (e.key === 'ArrowDown' ? 1 : -1) + o.items.length) % o.items.length }); return true; } if (e.key === 'Enter' || e.key === 'Tab') { o.pick(o.items[o.at]); return true; } return false; },
        onExit: () => show(null),
      }),
    })];
  },
});

export function SlashMenu({ o, hover }: { o: NonNullable<Open>; hover: (i: number) => void }) {
  const r = useRef<HTMLDivElement>(null), [pos, set] = useState<{ x: number; y: number } | null>(null), moved = useRef(false);
  useEffect(() => { const rect = o.rect(); if (!rect || !r.current) return; computePosition({ getBoundingClientRect: () => rect }, r.current, { strategy: 'fixed', placement: 'bottom-start', middleware: [offset(8), flip({ padding: 12 }), shift({ padding: 12 })] }).then(set); }, [o.items]);
  useEffect(() => { moved.current = false; r.current?.querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' }); }, [o.at, o.items]);
  return <div ref={r} className="w-menu" role="listbox" aria-label="Add to the page" style={{ position: 'fixed', left: pos?.x ?? 0, top: pos?.y ?? 0, visibility: pos ? 'visible' : 'hidden' }} onMouseMove={() => { moved.current = true; }}>
    {o.items.map((i, k) => <div key={i.title}>{(!k || o.items[k - 1].group !== i.group) && <p>{i.group}</p>}<button type="button" role="option" aria-selected={k === o.at} onMouseEnter={() => moved.current && hover(k)} onMouseDown={e => { e.preventDefault(); o.pick(i); }}><i.icon />{i.title}{i.hint && <kbd>{i.hint}</kbd>}</button></div>)}
  </div>;
}
