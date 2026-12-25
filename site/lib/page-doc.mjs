// Turns a library page into an editor document and back. A block nobody changed keeps its exact text, so a diff only shows real edits.
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkStringify from 'remark-stringify';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkMdx from 'remark-mdx';
import { parseDocument } from 'yaml';

const md = unified().use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkMdx).use(remarkStringify, { bullet: '-', emphasis: '*', rule: '-', fences: true, incrementListMarker: true, listItemIndent: 'one', resourceLink: true }).freeze();
export const KINDS = ['info', 'warn', 'error'];
export const HEAD = ['title', 'description', 'status', 'result', 'testedOn', 'date', 'notTested', 'stillFails'];

export const slugOf = t => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60).replace(/-$/, '') || 'page';

/** Something the editor has no shape for. The whole block is then shown as source, never dropped. */
class Unknown extends Error {}
const T = (type, attrs, content) => ({ type, ...(attrs && { attrs }), ...(content?.length && { content }) });

function inline(nodes, marks = []) {
  const out = [];
  for (const n of nodes) {
    const add = m => out.push(...inline(n.children, [...marks, m]));
    if (n.type === 'text') n.value.split('\n').forEach((t, i) => { const v = (i ? ' ' : '') + t; if (v) out.push({ type: 'text', text: v, ...(marks.length && { marks }) }); });
    else if (n.type === 'strong') add({ type: 'bold' }); else if (n.type === 'emphasis') add({ type: 'italic' }); else if (n.type === 'delete') add({ type: 'strike' });
    else if (n.type === 'inlineCode') out.push({ type: 'text', text: n.value, marks: [...marks, { type: 'code' }] });
    else if (n.type === 'link' && !n.title) add({ type: 'link', attrs: { href: n.url } });
    else if (n.type === 'inlineMath') out.push(T('mathInline', { tex: n.value }));
    else if (n.type === 'break') out.push({ type: 'hardBreak' });
    else throw new Unknown(n.type);
  }
  return out.reduce((a, n) => { const l = a.at(-1); if (l?.type === 'text' && n.type === 'text' && JSON.stringify(l.marks) === JSON.stringify(n.marks)) l.text += n.text; else a.push(n); return a; }, []);
}
const attr = (n, k) => { const a = n.attributes.find(a => a.name === k); if (a && typeof a.value !== 'string') throw new Unknown('attribute'); return a?.value; };
const only = (n, ...keys) => { for (const a of n.attributes) if (a.type !== 'mdxJsxAttribute' || !keys.includes(a.name)) throw new Unknown('attribute'); };

function block(n, src, figures) {
  switch (n.type) {
    case 'paragraph':
      if (n.children.length === 1 && n.children[0].type === 'image' && !n.children[0].title) return T('picture', { src: n.children[0].url, alt: n.children[0].alt ?? '' });
      return T('paragraph', null, inline(n.children));
    case 'heading': return T('heading', { level: n.depth }, inline(n.children));
    case 'thematicBreak': return T('horizontalRule');
    case 'blockquote': return T('blockquote', null, blocks(n.children, src, figures, true));
    case 'code': return T('codeBlock', { language: n.lang ?? null, meta: n.meta ?? null }, n.value ? [{ type: 'text', text: n.value }] : []);
    case 'math': if (n.meta) throw new Unknown('math'); return T('mathBlock', { tex: n.value });
    case 'list': {
      if (n.children.some(c => c.checked != null)) throw new Unknown('tick boxes');
      const items = n.children.map(c => T('listItem', null, (c.children.length ? c.children : [{ type: 'paragraph', children: [] }]).map((x, i) => { if (!i && x.type !== 'paragraph') throw new Unknown('list'); if (x.type !== 'paragraph' && x.type !== 'list') throw new Unknown('list'); return block(x, src, figures); })));
      return n.ordered ? T('orderedList', { start: n.start ?? 1 }, items) : T('bulletList', null, items);
    }
    case 'table': return T('table', { align: n.align?.some(Boolean) ? n.align.map(a => a ?? '').join(',') : null }, n.children.map((r, i) => { if (r.children.length !== n.children[0].children.length) throw new Unknown('table'); return T('tableRow', null, r.children.map(c => T(i ? 'tableCell' : 'tableHeader', null, [T('paragraph', null, inline(c.children))]))); }));
    case 'mdxJsxFlowElement':
      if (n.name === 'Write') { only(n, 'about'); return T('gap', { about: attr(n, 'about') ?? '' }, n.children.length ? blocks(n.children, src, figures, true) : [T('paragraph')]); }
      if (n.name === 'Callout') { only(n, 'type', 'title'); const type = attr(n, 'type') ?? 'info'; if (!KINDS.includes(type)) throw new Unknown('callout'); return T('callout', { type, title: attr(n, 'title') ?? '' }, n.children.length ? blocks(n.children, src, figures, true) : [T('paragraph')]); }
      if (figures.includes(n.name) && !n.attributes.length && !n.children.length) return T('figure', { name: n.name });
  }
  throw new Unknown(n.type);
}
function blocks(nodes, src, figures, inside) {
  return nodes.map(n => { try { return block(n, src, figures); } catch (e) { if (!(e instanceof Unknown) || inside) throw e; return T('source', { text: src.slice(n.position.start.offset, n.position.end.offset) }); } });
}

const split = file => { const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(file); return m ? { head: m[1], body: file.slice(m[0].length) } : { head: '', body: file }; };
function read(body, figures) {
  const tree = md.parse(body);
  return tree.children.map(n => ({ src: body.slice(n.position.start.offset, n.position.end.offset), node: blocks([n], body, figures)[0] }));
}
/** Markdown to editor blocks, for opening a page and for pasting. */
export const toBlocks = (body, figures) => read(body, figures).map(b => b.node);
export function open(file, figures) {
  const { head, body } = split(file.replace(/\r\n/g, '\n')), data = parseDocument(head).toJS() ?? {};
  const content = toBlocks(body, figures);
  return { head: Object.fromEntries(HEAD.map(k => [k, data[k] == null ? '' : String(data[k])])), doc: { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] } };
}

// ---- back to text ----
const WRAP = { link: 0, bold: 1, italic: 2, strike: 3 };
function phrasing(list = []) {
  const out = [];
  for (const n of list) {
    let leaf; const marks = [...(n.marks ?? [])].sort((a, b) => WRAP[a.type] - WRAP[b.type]);
    if (n.type === 'text') leaf = marks.some(m => m.type === 'code') ? { type: 'inlineCode', value: n.text } : { type: 'text', value: n.text }; else if (n.type === 'mathInline') leaf = { type: 'inlineMath', value: n.attrs.tex }; else if (n.type === 'hardBreak') leaf = { type: 'break' }; else throw new Error(`Can't write ${n.type}`);
    // Neighbours with the same style share one pair of marks.
    let into = out; for (const m of marks) { if (m.type === 'code') continue; const type = { bold: 'strong', italic: 'emphasis', strike: 'delete', link: 'link' }[m.type]; if (!type) continue; const l = into.at(-1); if (l?.type === type && (type !== 'link' || l.url === m.attrs.href)) into = l.children; else { const w = { type, children: [], ...(type === 'link' && { url: m.attrs.href }) }; into.push(w); into = w.children; } }
    into.push(leaf);
  }
  return tidy(out);
}
/** "**bold **" is not bold in Markdown, so spaces at the edges move outside. */
function tidy(nodes) {
  const out = [];
  for (const n of nodes) {
    if (!['strong', 'emphasis', 'delete'].includes(n.type)) { if (n.type === 'link') n.children = tidy(n.children); out.push(n); continue; }
    n.children = tidy(n.children); const a = n.children[0], z = n.children.at(-1); let before = '', after = '';
    if (a?.type === 'text') { before = /^\s*/.exec(a.value)[0]; a.value = a.value.slice(before.length); } if (z?.type === 'text') { after = /\s*$/.exec(z.value)[0]; z.value = z.value.slice(0, z.value.length - after.length); }
    n.children = n.children.filter(c => c.type !== 'text' || c.value); if (before) out.push({ type: 'text', value: before }); if (n.children.length) out.push(n); if (after) out.push({ type: 'text', value: after });
  }
  return out.reduce((a, n) => { const l = a.at(-1); if (l?.type === 'text' && n.type === 'text') l.value += n.value; else a.push(n); return a; }, []);
}
/** Spaces at the ends of a line mean nothing, and would be written as &#x20;. */
const trim = l => { const a = l[0], z = l.at(-1); if (a?.type === 'text') a.value = a.value.trimStart(); if (z?.type === 'text') z.value = z.value.trimEnd(); return l.filter(n => n.type !== 'text' || n.value); };
const jsx = (name, attrs, children = []) => ({ type: 'mdxJsxFlowElement', name, attributes: Object.entries(attrs).filter(([, v]) => v).map(([name, value]) => ({ type: 'mdxJsxAttribute', name, value })), children });
const blank = n => n.type === 'paragraph' && !n.content?.length;
function flow(n) {
  const c = n.content ?? [], a = n.attrs ?? {}, kids = () => c.filter(x => !blank(x)).map(flow);
  switch (n.type) {
    case 'paragraph': return { type: 'paragraph', children: trim(phrasing(c)) };
    case 'heading': return { type: 'heading', depth: a.level, children: trim(phrasing(c)) };
    case 'horizontalRule': return { type: 'thematicBreak' };
    case 'blockquote': return { type: 'blockquote', children: kids() };
    case 'codeBlock': return { type: 'code', lang: a.language || null, meta: a.language ? a.meta || null : null, value: c.map(t => t.text).join('') };
    case 'mathBlock': return { type: 'math', value: a.tex };
    case 'picture': return { type: 'paragraph', children: [{ type: 'image', url: a.src, alt: a.alt }] };
    case 'bulletList': case 'orderedList': return { type: 'list', ordered: n.type === 'orderedList', start: a.start ?? 1, spread: false, children: c.map(i => ({ type: 'listItem', spread: false, children: (i.content ?? []).filter((x, k) => !k || !blank(x)).map(flow) })) };
    case 'table': { const align = (a.align ?? '').split(',').map(x => x || null); return { type: 'table', align: c[0].content.map((_, i) => align[i] ?? null), children: c.map(r => ({ type: 'tableRow', children: r.content.map(x => ({ type: 'tableCell', children: (x.content ?? []).flatMap((p, i) => [...(i ? [{ type: 'text', value: ' ' }] : []), ...phrasing((p.content ?? []).map(t => t.type === 'hardBreak' ? { type: 'text', text: ' ' } : t))]) })) })) }; }
    case 'gap': return jsx('Write', { about: a.about || 'this part' }, kids());
    case 'callout': return jsx('Callout', { type: a.type, title: a.title }, kids());
    case 'figure': return jsx(a.name, {});
  }
  throw new Error(`Can't write ${n.type}`);
}
const text = n => {
  if (n.type === 'source') return n.attrs.text.trim();
  const s = md.stringify({ type: 'root', children: [flow(n)] }).trim();
  // A container holds Markdown between blank lines, as the pages already do, not indented.
  if (n.type === 'gap' || n.type === 'callout') { const inner = (n.content ?? []).filter(x => !blank(x)); if (!inner.length) return s.replace(/>\s*<\/\w+>$/, ' />'); return `${s.slice(0, s.indexOf('\n'))}\n\n${inner.map(text).join('\n\n')}\n\n${s.slice(s.lastIndexOf('\n') + 1)}`; }
  // At the start of a line MDX reads these words as code.
  return n.type === 'paragraph' ? s.replace(/^(?=(import|export)\b)./, c => `&#x${c.charCodeAt(0).toString(16)};`) : s;
};

/** The new file. `was` is the file on disk: blocks that say the same thing keep its exact text, and so do unknown front matter keys. */
export function save(was, head, doc, figures) {
  const old = split(was.replace(/\r\n/g, '\n')), kept = new Map(read(old.body, figures).map(b => [text(b.node), b.src])), y = parseDocument(old.head), now = y.toJS() ?? {};
  for (const k of HEAD) { const v = (head[k] ?? '').replace(/\s*\n\s*/g, ' ').trim(); if (v === (now[k] == null ? '' : String(now[k]))) continue; if (v) y.set(k, v); else y.delete(k); }
  const front = Object.keys(y.toJS() ?? {}).length ? y.toString({ lineWidth: 0, flowCollectionPadding: false }).trim() : '';
  const list = (doc.content ?? []).filter(n => !blank(n)).map(n => { const t = text(n); return { t: kept.get(t) ?? t, list: /List$/.test(n.type) && n.type }; });
  // Two lists in a row would run together.
  return `---\n${front}\n---\n${list.map((b, i) => '\n' + (i && b.list && list[i - 1].list === b.list ? '{/* */}\n\n' : '') + b.t + '\n').join('')}`;
}
