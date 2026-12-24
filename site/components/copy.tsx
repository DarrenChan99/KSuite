'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Check, Image as Pic, Sigma } from 'lucide-react';

const SCALE = 4;
/** Draws a KaTeX equation on a white picture, dark on light, so it fits a document or a slide. Reads the finished layout from the page, so it looks the same in every browser. */
export function drawMath(root: HTMLElement): HTMLCanvasElement {
  const html = root.querySelector<HTMLElement>('.katex-html') ?? root, all = [...html.querySelectorAll<HTMLElement | SVGElement>('*')], pad = 14, range = document.createRange();
  type Ink = { box: DOMRect; draw: (g: CanvasRenderingContext2D, x: number, y: number) => void }; const ink: Ink[] = [], shut = (e: Element) => { for (let p: Element | null = e; p && p !== html; p = p.parentElement) if (getComputedStyle(p).visibility === 'hidden' || getComputedStyle(p).opacity === '0') return true; return false; };
  const walk = document.createTreeWalker(html, NodeFilter.SHOW_TEXT);
  for (let t = walk.nextNode(); t; t = walk.nextNode()) {
    const e = t.parentElement!, text = t.nodeValue!; if (!text.trim() || shut(e)) continue; const c = getComputedStyle(e), font = `${c.fontStyle} ${c.fontWeight} ${c.fontSize} ${c.fontFamily}`;
    let i = 0; for (const ch of text) { range.setStart(t, i); range.setEnd(t, i + ch.length); i += ch.length; const b = range.getBoundingClientRect(); if (!b.width && !b.height) continue; ink.push({ box: b, draw: (g, x, y) => { g.font = font; g.textBaseline = 'alphabetic'; const m = g.measureText(ch), up = m.fontBoundingBoxAscent, down = m.fontBoundingBoxDescent; g.fillText(ch, b.left - x, b.top - y + (b.height - up - down) / 2 + up); } }); }
  }
  for (const e of all) {
    if (e instanceof SVGSVGElement) {
      // Roots, wide hats and tall brackets. The drawing is far wider than its box and gets cut off there.
      const b = e.getBoundingClientRect(), cut = (e.closest('.hide-tail') ?? e).getBoundingClientRect(), has = e.viewBox.baseVal, v = has?.width ? has : { x: 0, y: 0, width: b.width, height: b.height }; if (!v.width) continue;
      // \cancel has no view box.
      const [align, meet] = (e.getAttribute('preserveAspectRatio') ?? 'xMidYMid meet').split(' ');
      const s = (meet === 'slice' ? Math.max : Math.min)(b.width / v.width, b.height / v.height), sx = align === 'none' ? b.width / v.width : s, sy = align === 'none' ? b.height / v.height : s, off = (k: string, space: number) => k === 'Min' ? 0 : k === 'Max' ? space : space / 2, dx = align === 'none' ? 0 : off(align.slice(1, 4), b.width - v.width * s), dy = align === 'none' ? 0 : off(align.slice(5), b.height - v.height * s);
      const box = new DOMRect(Math.max(b.left, cut.left), b.top, Math.min(b.right, cut.right) - Math.max(b.left, cut.left), b.height);
      ink.push({ box, draw: (g, x, y) => { g.save(); g.beginPath(); g.rect(box.left - x, box.top - y, box.width, box.height); g.clip(); g.translate(b.left - x + dx, b.top - y + dy); g.scale(sx, sy); g.translate(-v.x, -v.y); for (const p of e.querySelectorAll('path')) g.fill(new Path2D(p.getAttribute('d')!)); for (const l of e.querySelectorAll('line')) { g.lineWidth = .046 * parseFloat(getComputedStyle(e).fontSize) / Math.min(sx, sy); g.beginPath(); const n = (k: string, w: number) => { const a = l.getAttribute(k) ?? '0'; return a.endsWith('%') ? parseFloat(a) / 100 * w : parseFloat(a); }; g.moveTo(n('x1', v.width), n('y1', v.height)); g.lineTo(n('x2', v.width), n('y2', v.height)); g.stroke(); } g.restore(); } });
    } else if (e instanceof HTMLElement && !shut(e)) {
      // Fraction bars, overlines, table lines and boxes are borders.
      const c = getComputedStyle(e), b = e.getBoundingClientRect(), w = (['Top', 'Right', 'Bottom', 'Left'] as const).map(k => c[`border${k}Style`] === 'none' ? 0 : parseFloat(c[`border${k}Width`]) || 0); if (!w.some(Boolean)) continue;
      const bars = [[b.left, b.top, b.width, w[0]], [b.right - w[1], b.top, w[1], b.height], [b.left, b.bottom - w[2], b.width, w[2]], [b.left, b.top, w[3], b.height]].filter(r => r[2] > 0 && r[3] > 0); for (const [l, t, wd, h] of bars) ink.push({ box: new DOMRect(l, t, wd, h), draw: (g, x, y) => g.fillRect(l - x, t - y, wd, h) });
    }
  }
  const x = Math.min(...ink.map(i => i.box.left)) - pad, y = Math.min(...ink.map(i => i.box.top)) - pad, w = Math.max(...ink.map(i => i.box.right)) + pad - x, h = Math.max(...ink.map(i => i.box.bottom)) + pad - y;
  const c = document.createElement('canvas'); c.width = Math.ceil(w * SCALE); c.height = Math.ceil(h * SCALE); const g = c.getContext('2d')!; g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.scale(SCALE, SCALE); g.fillStyle = g.strokeStyle = '#111'; for (const i of ink) i.draw(g, x, y); return c;
}

/** A diagram as it stands, sliders and all, with its fonts packed in. */
export async function drawFigure(svg: SVGSVGElement): Promise<HTMLCanvasElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement, from = [svg, ...svg.querySelectorAll('*')], to = [copy, ...copy.querySelectorAll('*')], used = new Set<string>(), KEEP = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity', 'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'transform', 'transform-origin', 'visibility', 'display'];
  from.forEach((e, i) => { const c = getComputedStyle(e), t = to[i] as SVGElement; for (const k of KEEP) t.style.setProperty(k, c.getPropertyValue(k)); if (/^(text|tspan)$/.test(e.tagName)) for (const f of c.fontFamily.split(',')) used.add(f.trim().replace(/["']/g, '')); });
  const b = svg.getBoundingClientRect(), pad = 22, v = svg.viewBox.baseVal, unit = v.width / b.width, m = pad * unit; copy.setAttribute('viewBox', `${v.x - m} ${v.y - m} ${v.width + 2 * m} ${v.height + 2 * m}`); copy.setAttribute('width', String(b.width + 2 * pad)); copy.setAttribute('height', String(b.height + 2 * pad)); copy.style.width = copy.style.height = ''; copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  const faces: string[] = []; for (const s of document.styleSheets) { let rules: CSSRuleList; try { rules = s.cssRules; } catch { continue; } const dig = async (list: CSSRuleList) => { for (const r of list) { if (r instanceof CSSFontFaceRule && used.has(r.style.getPropertyValue('font-family').replace(/["']/g, '').trim())) { const u = /url\(["']?([^"')]+)/.exec(r.style.getPropertyValue('src') || r.cssText)?.[1]; if (!u) continue; const blob = await fetch(new URL(u, s.href ?? location.href)).then(x => x.blob()); const data = await new Promise<string>(ok => { const f = new FileReader(); f.onload = () => ok(f.result as string); f.readAsDataURL(blob); }); faces.push(`@font-face{font-family:${JSON.stringify(r.style.getPropertyValue('font-family').replace(/["']/g, ''))};font-weight:${r.style.getPropertyValue('font-weight') || 400};src:url(${data})}`); } else if ('cssRules' in r) await dig((r as CSSGroupingRule).cssRules); } }; await dig(rules); }
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style'); style.textContent = faces.join(''); copy.prepend(style);
  const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(copy)); await img.decode(); await new Promise(r => setTimeout(r, 60)); // Safari shows the packed fonts one beat late
  const c = document.createElement('canvas'); c.width = Math.round((b.width + 2 * pad) * 3); c.height = Math.round((b.height + 2 * pad) * 3); const g = c.getContext('2d')!; g.fillStyle = '#1f1f1f'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height); return c;
}
const png = (c: HTMLCanvasElement) => new Promise<Blob>((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error('empty')), 'image/png'));

function Btn({ label, icon: I, run }: { label: string; icon: typeof Pic; run: () => Promise<unknown> }) {
  const [s, set] = useState<'' | 'ok' | 'no'>(''), t = useRef<ReturnType<typeof setTimeout>>(undefined); useEffect(() => () => clearTimeout(t.current), []);
  return <button type="button" title={label} onClick={async () => { try { await run(); set('ok'); } catch { set('no'); } clearTimeout(t.current); t.current = setTimeout(() => set(''), 1800); }}>{s === 'ok' ? <Check /> : <I />}<span aria-live="polite">{s === 'ok' ? 'Copied' : s === 'no' ? "Couldn't copy" : label}</span></button>;
}
/** The picture is handed over as a promise, because Safari wants the clipboard asked for during the click. */
const image = (make: () => Promise<Blob>) => navigator.clipboard.write([new ClipboardItem({ 'image/png': make() })]);

/** A display equation with its copy buttons. */
export function MathBox({ children }: { children: ReactNode }) {
  const r = useRef<HTMLDivElement>(null), find = () => r.current!.querySelector<HTMLElement>('.katex')!;
  return <div className="copybox math" ref={r}>{children}<div className="copies"><Btn label="LaTeX" icon={Sigma} run={() => navigator.clipboard.writeText(find().querySelector('annotation')!.textContent!.trim())} /><Btn label="Image" icon={Pic} run={() => image(async () => { await document.fonts.ready; return png(drawMath(find())); })} /></div></div>;
}
export function CopyFigure({ svg }: { svg: () => SVGSVGElement | null }) { return <div className="copies"><Btn label="Image" icon={Pic} run={() => image(async () => png(await drawFigure(svg()!)))} /></div>; }
/** Selecting any equation, even inside a sentence, copies its LaTeX. */
export function CopySelection() { useEffect(() => { import('katex/contrib/copy-tex'); }, []); return null; }
