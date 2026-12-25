import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import uPlot from 'uplot';
import { Plus, Minus, X, Pause, Play, ChevronDown, LineChart, ArrowRight, MoveVertical, RotateCcw } from 'lucide-react';
import { S, useStore, show as short, last, isDemo, isInside } from './store';
import { auto, steady, ticks, label, zoom, stepFor, nice, type Auto, type Range, type Y } from './scale';
import { view, now, zero, source, find, freeze, goLive, pan, zoomTime, setSpan, show, ghost } from './view';
import { useMenu, type Item } from './bits';
import './graph.css';

/** Lavender is missing on purpose. In K Suite it means the agent. */
export const COLORS = ['#7cc8ff', '#f5b83d', '#5fd39a', '#ff8a6b', '#f29ac0', '#6fd6cf', '#c9d36a', '#b6b6b6'];
const goal = (n: string) => /target|goal|setpoint/i.test(n);
export const color = (name: string) => goal(name) ? '#b6b6b6' : COLORS[Math.max(0, S.names.filter(n => !goal(n)).indexOf(name)) % (COLORS.length - 1)];
const sync = uPlot.sync('k');
export const DRAG = 'text/k-signal';
/** The signal being dragged, and the graph it leaves. The browser hides a drag's own data until it is dropped. */
export let dragged: { n: string; from?: string } | null = null;
export const dragSignal = (e: React.DragEvent, n: string, from?: string) => { dragged = { n, from }; e.dataTransfer.setData(DRAG, n); e.dataTransfer.effectAllowed = 'copyMove'; };
export type Moves = { others: () => { id: string; title: string; signals: string[] }[]; /** No graph id means a new graph. */ move: (n: string, to?: string) => void };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

/** Each set of signals remembers its own Y axis. */
const KEY = 'k-dash-y-1';
const saved = (): Record<string, Y> => { try { return JSON.parse(localStorage.getItem(KEY)!) ?? {}; } catch { return {}; } };
const remember = (k: string, y: Y) => { if (isDemo || !k) return; const all = saved(); delete all[k]; if (y.mode !== 'auto') all[k] = y; localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(all).slice(-40)))); };

const time = (s: number, step: number) => { const v = +s.toFixed(3), a = Math.abs(v); if (a < 60) return `${label(v, Math.min(1, step))}s`; const m = Math.floor(a / 60), r = a - m * 60; return `${v < 0 ? '-' : ''}${m}:${label(r, Math.min(1, step)).padStart(step < 1 ? 4 : 2, '0')}`; };

/** A menu that is never cut off by a small graph. */
function Menu({ button, name, title, children }: { button: ReactNode; name: string; title?: string; children: (close: () => void) => ReactNode }) {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null), b = useRef<HTMLButtonElement>(null), m = useRef<HTMLDivElement>(null);
  const close = () => { setAt(null); b.current?.focus({ preventScroll: true }); };
  useEffect(() => {
    if (!at) return;
    const r = m.current!.getBoundingClientRect(); m.current!.style.left = Math.max(8, Math.min(at.x, innerWidth - r.width - 8)) + 'px'; m.current!.style.top = Math.max(8, Math.min(at.y, innerHeight - r.height - 8)) + 'px';
    m.current!.querySelector<HTMLElement>('button,input')?.focus({ preventScroll: true });
    const out = (e: PointerEvent) => { if (!m.current?.contains(e.target as Node) && !b.current?.contains(e.target as Node)) setAt(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
    addEventListener('pointerdown', out, true); addEventListener('keydown', key, true);
    return () => { removeEventListener('pointerdown', out, true); removeEventListener('keydown', key, true); };
  }, [at]);
  return <><button ref={b} className="ic menu-b" aria-label={name} title={title ?? name} aria-haspopup="dialog" aria-expanded={!!at} onClick={() => { const r = b.current!.getBoundingClientRect(); setAt(at ? null : { x: r.left, y: r.bottom + 4 }); }}>{button}</button>
    {at && createPortal(<div className="gmenu" role="dialog" aria-label={name} ref={m} style={{ left: at.x, top: at.y }}>{children(close)}</div>, document.body)}</>;
}

const num = (s: string) => { const v = Number(s.trim().replace(',', '.')); return s.trim() && isFinite(v) ? v : null; };
function YMenu({ y, range, pick, close }: { y: Y; range: Range; pick: (y: Y) => void; close: () => void }) {
  const r3 = (v: number) => String(+v.toPrecision(4));
  const [tall, setTall] = useState(r3(y.mode === 'steady' ? y.height : nice(range[1] - range[0]))), [lo, setLo] = useState(r3(y.mode === 'locked' ? y.min : range[0])), [hi, setHi] = useState(r3(y.mode === 'locked' ? y.max : range[1]));
  const h = num(tall), a = num(lo), b = num(hi), okH = h != null && h > 0, okR = a != null && b != null && a < b;
  return <>
    <button className="opt" aria-pressed={y.mode === 'auto'} onClick={() => { pick({ mode: 'auto' }); close(); }}><b>Auto</b><span>Fits what is on screen</span></button>
    <form className="opt" data-on={y.mode === 'steady'} onSubmit={e => { e.preventDefault(); if (okH) { pick({ mode: 'steady', height: h }); close(); } }}>
      <b>Same height</b><span>Follows the line up and down, but never stretches</span>
      <div><input aria-label="Height" inputMode="decimal" value={tall} aria-invalid={!okH} onFocus={e => e.target.select()} onChange={e => setTall(e.target.value)} /><i>tall</i><button className="btn" disabled={!okH}>Use</button></div></form>
    <form className="opt" data-on={y.mode === 'locked'} onSubmit={e => { e.preventDefault(); if (okR) { pick({ mode: 'locked', min: a, max: b }); close(); } }}>
      <b>Locked</b><span>Never moves</span>
      <div><input aria-label="Lowest" inputMode="decimal" value={lo} aria-invalid={!okR} onFocus={e => e.target.select()} onChange={e => setLo(e.target.value)} /><i>to</i><input aria-label="Highest" inputMode="decimal" value={hi} aria-invalid={!okR} onFocus={e => e.target.select()} onChange={e => setHi(e.target.value)} /><button className="btn" disabled={!okR}>Use</button></div></form>
    <p>{isInside ? 'The plus and minus buttons zoom time. Drag the numbers to stretch them.' : 'Scroll to zoom in time. Scroll on the numbers to zoom them.'} Drag to move. Shift and drag to zoom into a box. Double click to go back.</p></>;
}

export function Graph({ id: panel, signals, onChange, moves }: { id: string; signals: string[]; onChange: (s: string[]) => void; moves: Moves }) {
  const box = useRef<HTMLDivElement>(null);
  // Coming back changes its size, which draws it again.
  useStore(() => box.current?.isConnected ?? true);
  const rubber = useRef<HTMLDivElement>(null), plot = useRef<uPlot | null>(null), data = useRef<uPlot.AlignedData | null>(null);
  const [cursor, setCursor] = useState<number | null>(null), [hidden, setHidden] = useState<string[]>([]), [turn, redraw] = useState(0), drawn = useRef<{ b: number; as: unknown[] } | null>(null);
  const id = signals.join('|'), key = id + S.ghost;
  const [y, setY] = useState<Y>(() => saved()[id] ?? { mode: 'auto' });
  /** `hand` is a zoom made by hand. It wins until you double click, and is never saved. */
  const axis = useRef({ auto: null as Auto | null, steady: null as Range | null, hand: null as Range | null, shown: null as Range | null, step: 1, raf: 0 });
  const live = useRef({ y, hidden, id }); live.current = { y, hidden, id };
  const touch = () => redraw(n => n + 1);
  const pickY = (n: Y) => { setY(n); remember(id, n); Object.assign(axis.current, { hand: null, steady: null, auto: null }); touch(); };
  const change = (s: string[]) => { remember(s.join('|'), y); axis.current.auto = null; onChange(s); };
  const reset = () => { axis.current.hand = null; axis.current.auto = null; goLive(); touch(); };

  useEffect(() => {
    const el = box.current!, A = axis.current;
    const look = { stroke: '#929292', font: '12px "Geist Mono", monospace', grid: { stroke: '#272727', width: 1 }, ticks: { show: false } };
    let wide = 40;
    const u = new uPlot({
      width: el.clientWidth || 400, height: el.clientHeight || 200, pxAlign: false, legend: { show: false }, padding: [8, 10, 0, 0],
      cursor: { sync: { key: 'k' }, drag: { x: false, y: false, setScale: false }, points: { size: 6 }, bind: { dblclick: () => null, mousedown: () => null, mouseup: () => null } as any },
      scales: { x: { time: false, auto: false }, y: { auto: false, range: (_u, a, b) => [a, b] } },
      axes: [
        { ...look, size: 28, splits: (u, _i, a, b) => { const z = zero(), st = timeStep(b - a, u.bbox.width / devicePixelRatio); return ticks([a - z, b - z], st).map(v => v + z); }, values: (u, v) => { const st = timeStep(u.scales.x.max! - u.scales.x.min!, u.bbox.width / devicePixelRatio), z = zero(); return v.map(x => time(x - z, st)); } },
        { ...look, splits: (_u, _i, a, b) => ticks([a, b], A.step), values: (_u, v) => v.map(x => label(x, A.step)), size: (_u, v) => wide = Math.max(wide, 16 + Math.max(0, ...(v ?? []).map(s => s.length)) * 7.4) },
      ],
      series: [{}, ...signals.map(n => ({ stroke: () => color(n), width: 1.75, dash: goal(n) ? [6, 5] : undefined, points: { show: false } })),
        ...(S.ghost == null ? [] : signals.map(n => ({ stroke: () => color(n) + '66', width: 1.5, points: { show: false } })))],
      hooks: {
        setCursor: [u => setCursor(u.cursor.idx ?? null)],
        // A line where each constant changed, so cause and effect sit on the same graph.
        draw: [u => {
          const { ctx, bbox: b } = u; ctx.save(); ctx.font = `${11 * devicePixelRatio}px "Geist Mono", monospace`;
          let edge = -1e9, row = 0;
          for (const m of S.marks) {
            const x = u.valToPos(m.t / 1000, 'x', true); if (x < b.left || x > b.left + b.width) continue;
            ctx.strokeStyle = '#4a4a4a'; ctx.beginPath(); ctx.moveTo(x, b.top); ctx.lineTo(x, b.top + b.height); ctx.stroke();
            const w = ctx.measureText(m.text).width + 10 * devicePixelRatio; row = x < edge ? row + 1 : 0; edge = Math.max(edge, x + w);
            const left = x + w > b.left + b.width; ctx.fillStyle = '#b6b6b6'; ctx.textAlign = left ? 'right' : 'left'; ctx.fillText(m.text, x + (left ? -5 : 5) * devicePixelRatio, b.top + (13 + row * 14) * devicePixelRatio);
          }
          ctx.restore();
        }],
      },
    }, [[], ...signals.map(() => []), ...(S.ghost == null ? [] : signals.map(() => []))] as any, el);
    sync.sub(u); plot.current = u; data.current = null;
    const ro = new ResizeObserver(() => { u.setSize({ width: el.clientWidth, height: el.clientHeight }); touch(); }); ro.observe(el);

    // ---- hands on the graph ----
    type Area = 'plot' | 'x' | 'y';
    const where = (e: { clientX: number; clientY: number }): { area: Area; x: number; y: number; w: number; h: number } => { const r = u.over.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; return { area: x < 0 ? 'y' : y > r.height ? 'x' : 'plot', x: Math.max(0, Math.min(r.width, x)), y: Math.max(0, Math.min(r.height, y)), w: r.width, h: r.height }; };
    const yr = (): Range => A.hand ?? A.shown ?? [0, 1], xAt = (p: { x: number; w: number }) => { const [a, b] = now(); return a + (b - a) * p.x / p.w; }, yAt = (p: { y: number; h: number }) => { const [a, b] = yr(); return b - (b - a) * p.y / p.h; };
    const hand = (r: Range) => { A.hand = r; A.shown = r; touch(); };
    const zoomY = (f: number, at: number) => {
      const c = live.current.y;
      // In the same height mode the numbers' own zoom changes that height, and it keeps following.
      if (c.mode === 'steady' && !A.hand) { const n: Y = { mode: 'steady', height: +(c.height * f).toPrecision(3) }; if (n.height > 1e-9 && isFinite(n.height)) { setY(n); remember(live.current.id, n); } return; }
      hand(zoom(yr(), f, at));
    };
    const wheel = (e: WheelEvent) => {
      e.preventDefault(); const p = where(e), unit = e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? 300 : 1, dx = e.deltaX * unit, dy = e.deltaY * unit;
      const side = e.shiftKey && !dx ? dy : dx, [a, b] = now();
      if (p.area !== 'y' && !e.ctrlKey && (Math.abs(side) > Math.abs(dy) || e.shiftKey)) { pan(side / p.w * (b - a)); return; }
      const f = Math.exp(Math.max(-120, Math.min(120, dy)) * (e.ctrlKey ? 0.01 : 0.002));
      if (p.area === 'y') return zoomY(f, yAt(p));
      zoomTime(f, xAt(p));
      // A pinch on a trackpad zooms both ways, as on a map.
      if ((e.ctrlKey || e.metaKey) && p.area === 'plot') zoomY(f, yAt(p));
    };
    const down = new Map<number, { x: number; y: number }>();
    let drag: null | { area: Area; x: number; y: number; t: Range; v: Range; moved: boolean; up: boolean; box: boolean; far: number } = null, tap = { t: 0, x: 0, y: 0 };
    const begin = (e: PointerEvent) => {
      if (e.button) return;
      down.set(e.pointerId, { x: e.clientX, y: e.clientY }); try { el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      const p = where(e); drag = { area: p.area, x: e.clientX, y: e.clientY, t: now(), v: yr(), moved: false, up: !!A.hand || live.current.y.mode === 'locked', box: e.shiftKey && p.area === 'plot', far: 0 };
    };
    const move = (e: PointerEvent) => {
      const was = down.get(e.pointerId); if (!was || !drag) return;
      const r = u.over.getBoundingClientRect(), dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (down.size === 2) {
        const other = [...down].find(([k]) => k !== e.pointerId)![1], fx = grip(Math.abs(was.x - other.x), Math.abs(e.clientX - other.x)), fy = grip(Math.abs(was.y - other.y), Math.abs(e.clientY - other.y)), mid = where({ clientX: (e.clientX + other.x) / 2, clientY: (e.clientY + other.y) / 2 });
        drag.moved = true; if (fx !== 1) zoomTime(fx, xAt(mid)); if (fy !== 1) zoomY(fy, yAt(mid)); was.x = e.clientX; was.y = e.clientY; return;
      }
      was.x = e.clientX; was.y = e.clientY; drag.far = Math.max(drag.far, Math.hypot(dx, dy));
      if (!drag.moved) { if (drag.far < 5) return; drag.moved = true; el.classList.add('moving'); if (Math.abs(dy) > Math.abs(dx)) drag.up = true; }
      if (drag.box) { const s = rubber.current!.style, o = el.getBoundingClientRect(); s.display = 'block'; s.left = Math.max(r.left, Math.min(drag.x, e.clientX)) - o.left + 'px'; s.top = Math.max(r.top, Math.min(drag.y, e.clientY)) - o.top + 'px'; s.width = Math.min(r.right, Math.max(drag.x, e.clientX)) - Math.max(r.left, Math.min(drag.x, e.clientX)) + 'px'; s.height = Math.min(r.bottom, Math.max(drag.y, e.clientY)) - Math.max(r.top, Math.min(drag.y, e.clientY)) + 'px'; return; }
      const [a, b] = drag.v, tall = b - a, wideT = drag.t[1] - drag.t[0];
      // Dragging an axis stretches it. Dragging the graph moves it, and a mostly sideways drag leaves an automatic Y axis alone.
      if (drag.area === 'y') { hand(zoom(drag.v, Math.exp(dy / r.height * 2), (a + b) / 2)); return; }
      if (drag.area === 'x') { const f = Math.exp(-dx / r.width * 2); if (view.live) zoomTime(wideT * f / view.span, drag.t[1]); else show(drag.t[1] - wideT * f, drag.t[1]); return; }
      if (drag.up) hand([a + dy / r.height * tall, b + dy / r.height * tall]);
      if (!view.live || Math.abs(dx) > 5) show(drag.t[0] - dx / r.width * wideT, drag.t[1] - dx / r.width * wideT);
    };
    const end = (e: PointerEvent) => {
      if (!down.delete(e.pointerId) || !drag) return; el.classList.remove('moving');
      if (down.size) { const [o] = down.values(); drag = { ...drag, x: o.x, y: o.y, t: now(), v: yr(), moved: true, box: false }; return; }
      const d = drag; drag = null; rubber.current!.style.display = 'none';
      if (e.type === 'pointercancel') return;
      if (d.box && d.moved) { const p = where({ clientX: d.x, clientY: d.y }), q = where(e); if (Math.abs(p.x - q.x) > 8 && Math.abs(p.y - q.y) > 8) { const t = [xAt(p), xAt(q)].sort((a, b) => a - b), v = [yAt(p), yAt(q)].sort((a, b) => a - b) as Range; freeze(); hand(v); view.min = t[0]; view.max = t[1]; view.span = t[1] - t[0]; touch(); } return; }
      if (d.moved) return;
      if (e.timeStamp - tap.t < 350 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 25) { tap.t = 0; if (d.area === 'y') { A.hand = null; A.auto = null; touch(); } else reset(); } else tap = { t: e.timeStamp, x: e.clientX, y: e.clientY };
    };
    const press = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const [a, b] = now(), v = yr(), t = v[1] - v[0], mid = (v[0] + v[1]) / 2;
      const f: Record<string, () => void> = { ArrowLeft: () => pan(-(b - a) * 0.1), ArrowRight: () => pan((b - a) * 0.1), ArrowUp: () => hand([v[0] + t * 0.1, v[1] + t * 0.1]), ArrowDown: () => hand([v[0] - t * 0.1, v[1] - t * 0.1]), '+': () => zoomTime(0.8, (a + b) / 2), '=': () => zoomTime(0.8, (a + b) / 2), '-': () => zoomTime(1.25, (a + b) / 2), '[': () => zoomY(1.25, mid), ']': () => zoomY(0.8, mid), '0': reset, Home: reset, ' ': () => view.live ? freeze() : goLive() };
      if (f[e.key]) { e.preventDefault(); f[e.key](); }
    };
    // Inside another page the wheel belongs to that page. Only listening would already make its scrolling wait for this one.
    if (!isInside) el.addEventListener('wheel', wheel, { passive: false });
    el.addEventListener('pointerdown', begin); el.addEventListener('pointermove', move); el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end); el.addEventListener('keydown', press);
    return () => { cancelAnimationFrame(A.raf); el.removeEventListener('wheel', wheel); el.removeEventListener('pointerdown', begin); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', end); el.removeEventListener('pointercancel', end); el.removeEventListener('keydown', press); ro.disconnect(); sync.unsub(u); u.destroy(); plot.current = null; };
  }, [key]);

  useEffect(() => {
    const u = plot.current; if (!u) return; const A = axis.current;
    const [a, b] = now();
    // Samples arrive faster than a long stretch of time moves. Less than a pixel can't be seen, so it isn't drawn. Anything else that changed is.
    const as = [y, hidden, A.hand, view.live, view.span, zero(), S.phase, S.t, S.marks.length, S.ghost, u, u.width, u.height, turn], p = drawn.current;
    if (view.live && p && b > p.b && (b - p.b) * u.bbox.width < view.span && as.every((v, i) => v === p.as[i])) return;
    drawn.current = { b, as };
    const src = source(), from = Math.max(0, find(src.t, a * 1000) - 1), to = Math.min(src.t.length, find(src.t, b * 1000) + 1), T = src.t.slice(from, to);
    const cols = signals.map(n => src.cols.get(n)?.slice(from, to) ?? T.map(() => undefined)), old = S.ghost == null ? [] : signals.map(n => ghost(n, T));
    let lo = Infinity, hi = -Infinity, newest: number | null = null;
    [...cols, ...old].forEach((c, k) => { const n = signals[k % signals.length]; if (hidden.includes(n)) return; for (const v of c) if (v != null) { if (v < lo) lo = v; if (v > hi) hi = v; }
      if (k < signals.length && (newest == null || !goal(n))) for (let i = c.length - 1; i >= 0; i--) if (c[i] != null) { if (newest == null || goal(signals[0])) newest = c[i]!; break; } });
    const high = Math.max(40, u.bbox.height / devicePixelRatio);
    let want: Range;
    if (A.hand) want = A.hand;
    else if (y.mode === 'locked') want = [y.min, y.max];
    else if (y.mode === 'steady') want = A.steady = steady(A.steady, y.height, lo, hi, newest);
    else { A.auto = auto(A.auto, lo, hi, high, performance.now()); want = A.auto.range; }
    A.step = y.mode === 'steady' && !A.hand ? nice(y.height / Math.max(2, Math.min(6, Math.floor(high / 45)))) : stepFor(want[1] - want[0], high);
    data.current = [T.map(t => t / 1000), ...cols, ...old] as any;
    signals.forEach((n, i) => { const on = !hidden.includes(n); for (const k of S.ghost == null ? [i + 1] : [i + 1, i + 1 + signals.length]) if (u.series[k] && u.series[k].show !== on) u.setSeries(k, { show: on }); });
    const draw = (r: Range) => { A.shown = r; u.batch(() => { u.setData(data.current!, false); u.setScale('x', { min: a, max: b }); u.setScale('y', { min: r[0], max: r[1] }); }); };
    // A new scale slides into place, so your eye can follow it.
    cancelAnimationFrame(A.raf);
    const glide = () => { const s = A.shown!, t = Math.max(want[1] - want[0], s[1] - s[0]), r: Range = [s[0] + (want[0] - s[0]) * 0.35, s[1] + (want[1] - s[1]) * 0.35]; if (Math.abs(r[0] - want[0]) + Math.abs(r[1] - want[1]) < t * 0.004) draw(want); else { draw(r); A.raf = requestAnimationFrame(glide); } };
    if (!A.shown || A.hand || calm.matches || !isFinite(want[1] - want[0])) draw(want); else glide();
  });

  const add = (n: string) => { if (n && !signals.includes(n)) change([...signals, n]); };
  const at = (i: number) => cursor != null && data.current ? (data.current[i + 1] as any)?.[cursor] ?? null : last(signals[i]);
  const rest = [...S.cols.keys()].filter(n => !signals.includes(n)), A = axis.current, spans = [5, 15, 30, 60, 180], sec = +view.span.toPrecision(2);
  const items = (n: string): Item[] => { const l = moves.others().filter(g => !g.signals.includes(n)); return [...(signals.length > 1 ? [{ label: 'Move to a new graph', icon: <LineChart size={14} />, run: () => moves.move(n) }] : []), ...(l.length ? [{ head: 'Move to' }, ...l.map(g => ({ label: g.title, icon: <ArrowRight size={14} />, run: () => moves.move(n, g.id) }))] : []), { label: 'Remove', icon: <X size={14} />, run: () => change(signals.filter(s => s !== n)) }]; };
  const menu = useMenu(items);
  const mid = () => { const [a, b] = now(); return (a + b) / 2; };
  return <div className="graph">
    <div className="ghead">
      {signals.map((n, i) => <span className={'key' + (hidden.includes(n) ? ' off' : '')} key={n} draggable={!matchMedia('(pointer: coarse)').matches} onDragStart={e => dragSignal(e, n, panel)} {...menu.on(n)}><button className="name" aria-haspopup="menu" aria-pressed={!hidden.includes(n)} title={`Click to ${hidden.includes(n) ? 'show' : 'hide'}, drag it anywhere, or right click for more`} onClick={() => menu.held() || setHidden(h => h.includes(n) ? h.filter(x => x !== n) : [...h, n])}><i style={{ background: color(n) }} />{n.split('/').pop()}<b>{short(at(i) == null ? null : +(at(i) as number).toFixed(3))}</b></button><button className="x" aria-label={`Remove ${n}`} title="Remove" onClick={() => change(signals.filter(s => s !== n))}><X size={12} /></button></span>)}
      <Menu name="Add a signal" button={<Plus size={15} />}>{close => rest.length ? <div className="list">{rest.map(n => <button key={n} onClick={() => { add(n); close(); }}><i style={{ background: color(n) }} />{n}</button>)}</div> : <p>Every signal is already here.</p>}</Menu>
      <span className="sp" />
      {(A.hand || !view.live) && <button className="ic" aria-label="Reset the view" title="Reset the view (double click the graph)" onClick={reset}><RotateCcw size={14} /></button>}
      <Menu name="Y axis" title="Y axis scale" button={<><MoveVertical size={13} /><span>{A.hand ? 'Zoomed' : y.mode === 'auto' ? 'Auto' : y.mode === 'steady' ? `${short(y.height)} tall` : `${short(y.min)} to ${short(y.max)}`}</span><ChevronDown size={12} /></>}>{close => <YMenu y={y} range={A.shown ?? [0, 1]} pick={pickY} close={close} />}</Menu>
      <select aria-label="Time shown" value={sec} onChange={e => setSpan(+e.target.value)}>{(spans.includes(sec) ? spans : [...spans, sec].sort((a, b) => a - b)).map(s => <option key={s} value={s}>{s < 60 || s % 60 ? `${s} s` : `${s / 60} min`}</option>)}</select>
      <button className={'ic' + (view.live ? '' : ' back')} aria-label={view.live ? 'Pause' : 'Go live'} title={view.live ? 'Pause every graph (space)' : 'Follow the robot again (space)'} onClick={() => view.live ? freeze() : goLive()}>{view.live ? <Pause size={14} /> : <><Play size={13} /><span>Live</span></>}</button>
    </div>
    <div className="plot" ref={box} tabIndex={0} role="application" aria-label={`Graph of ${signals.join(', ') || 'nothing yet'}. Arrow keys move, plus and minus zoom time, square brackets zoom the numbers, 0 resets, space pauses.`}><div className="rubber" ref={rubber} /></div>
    {signals.length > 0 && <div className="zoom"><button aria-label="Zoom in" title="Zoom in" onClick={() => zoomTime(0.6, mid())}><Plus size={14} /></button><button aria-label="Zoom out" title="Zoom out" onClick={() => zoomTime(1 / 0.6, mid())}><Minus size={14} /></button></div>}
    {!signals.length && <p className="hint">Drag a signal here, or press the plus.</p>}
    {menu.shown}
  </div>;
}
const grip = (was: number, is: number) => was < 24 || is < 24 ? 1 : was / is;
const timeStep = (span: number, wide: number) => { const raw = span / Math.max(2, Math.floor(wide / 85)); return raw <= 5 ? nice(raw) : [10, 15, 30, 60, 120, 300, 600].find(s => s >= raw) ?? 600; };
