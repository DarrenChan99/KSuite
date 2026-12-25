'use client';
import { CopyFigure } from './copy';
import { Pause, Play as Go } from 'lucide-react';
import { place, type Tag } from '@/lib/labels';
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import rough from 'roughjs';

/** Hand-drawn shapes in the Excalidraw look. The same seed gives the same wobble, so a drawing stays still while you drag. */
export const INK = '#d6d6d6', DIM = '#7d7d7d', BLUE = '#7cc8ff', AMBER = '#f5b83d', GREEN = '#5fd39a', CORAL = '#ff8a6b';
/** One meaning each, on every drawing: measured or real, the target or what to watch, good, wrong. */
export const REAL = BLUE, TARGET = AMBER, GOOD = GREEN, WRONG = CORAL;
type S = { stroke?: string; width?: number; fill?: string; dash?: string; seed?: number; rough?: number };
const gen = rough.generator();
const opts = (s: S) => ({ stroke: s.stroke ?? INK, strokeWidth: s.width ?? 1.8, roughness: s.rough ?? 0.9, bowing: 0.8, seed: s.seed ?? 7, fill: s.fill, fillStyle: 'solid' as const, preserveVertices: true });
/** Rounded, because the server and the browser disagree on the last decimals and React then reports a mismatch. */
function Draw({ d, dash }: { d: ReturnType<typeof gen.line>; dash?: string }) {
  return <>{gen.toPaths(d).map((p, i) => <path key={i} d={p.d.replace(/-?\d+\.\d+/g, n => (+n).toFixed(2))} stroke={p.stroke} strokeWidth={p.strokeWidth} fill={p.fill ?? 'none'} strokeDasharray={p.stroke === 'none' ? undefined : dash} strokeLinecap="round" />)}</>;
}
export const Line = ({ p, ...s }: { p: [number, number][] } & S) => <Draw d={gen.linearPath(p, opts(s))} dash={s.dash} />;
export const Box = ({ x, y, w, h, ...s }: { x: number; y: number; w: number; h: number } & S) => { const r = Math.min(10, w / 4, h / 4); return <Draw d={gen.path(`M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`, opts(s))} />; };
export const Circle = ({ x, y, r, ...s }: { x: number; y: number; r: number } & S) => <Draw d={gen.circle(x, y, r * 2, opts(s))} dash={s.dash} />;
export const Path = ({ d, ...s }: { d: string } & S) => <Draw d={gen.path(d, opts(s))} dash={s.dash} />;
export function Arrow({ a, b, ...s }: { a: [number, number]; b: [number, number] } & S) {
  const t = Math.atan2(b[1] - a[1], b[0] - a[0]), h = (k: number): [number, number] => [b[0] - 11 * Math.cos(t + k), b[1] - 11 * Math.sin(t + k)];
  return <><Line p={[a, b]} {...s} /><Line p={[h(0.45), b, h(-0.45)]} {...s} dash={undefined} /></>;
}
export const Label = ({ x, y, children, color = INK, size = 18, anchor = 'middle' }: { x: number; y: number; children: ReactNode; color?: string; size?: number; anchor?: 'start' | 'middle' | 'end' }) => <text x={x} y={y} fill={color} fontSize={size} textAnchor={anchor} fontFamily="Excalifont, cursive">{children}</text>;

/** Names next to the things they name, moved apart so none covers another. A name that had to go far gets a thin line back. About four at once is plenty.
 *  <Tags w={w} h={300} at={[{ x, y, text: 'target', color: TARGET }]} /> */
export function Tags({ at, w, h }: { at: (Tag & { color?: string })[]; w: number; h: number }) {
  return <>{place(at, w, h).map((p, i) => <g key={i}>{p.far && <path d={`M${at[i].x} ${at[i].y}L${p.x} ${p.y - (p.y > at[i].y ? 14 : -5)}`} stroke={DIM} strokeWidth={1} />}<Label x={p.x} y={p.y} color={at[i].color} size={at[i].size ?? 17}>{at[i].text}</Label></g>)}</>;
}

/** Time for a figure that plays: `clock.t` runs from 0 to `seconds` and starts again, until the reader presses Pause or moves a time slider.
 *  It only runs while on screen. With reduced motion it waits at `rest`, so choose a moment that shows the idea.
 *  const clock = useClock(ref, 4, 2); ... controls={<><PlayPause clock={clock} /><Slide name="Time" value={clock.t} set={clock.set} min={0} max={4} step={0.05} unit=" s" digits={1} /></>} */
export function useClock(ref: RefObject<Element | null>, seconds: number, rest = 0) {
  const [t, show] = useState(rest), [playing, play] = useState(false), now = useRef(rest);
  useEffect(() => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) play(true); }, []);
  useEffect(() => {
    if (!playing) return; let raf = 0, last = 0;
    const tick = (ms: number) => { raf = requestAnimationFrame(tick); if (last && ms - last < 32) return; now.current = (now.current + (last ? Math.min(50, ms - last) / 1000 : 0)) % seconds; last = ms; show(now.current); };
    const o = new IntersectionObserver(e => { cancelAnimationFrame(raf); last = 0; if (e.at(-1)!.isIntersecting) raf = requestAnimationFrame(tick); }); o.observe(ref.current!);
    return () => { o.disconnect(); cancelAnimationFrame(raf); };
  }, [playing, seconds, ref]);
  return { t, playing, stop: () => play(false), toggle: () => play(p => !p), set: (v: number) => { play(false); now.current = v; show(v); } };
}
export const PlayPause = ({ clock }: { clock: { playing: boolean; toggle: () => void } }) => <button type="button" className="btn play" data-clock="" onClick={clock.toggle}>{clock.playing ? <Pause aria-hidden /> : <Go aria-hidden />}{clock.playing ? 'Pause' : 'Play'}</button>;

/** How wide to draw. Wide screens get the 680 drawing, scaled. Phones get a drawing made for their width, so the letters keep their size. */
export function useWidth() {
  const ref = useRef<SVGSVGElement>(null), [w, set] = useState(680);
  useLayoutEffect(() => { const fit = () => { const c = ref.current!.clientWidth; if (c) set(c >= 560 ? 680 : Math.max(270, Math.floor(c))); }, o = new ResizeObserver(fit); fit(); o.observe(ref.current!); return () => o.disconnect(); }, []);
  return { ref, w, phone: w < 560 };
}
export function Figure({ w = 680, h, svg, label, children, controls, note }: { w?: number; h: number; svg?: RefObject<SVGSVGElement | null>; label: string; children: ReactNode; controls?: ReactNode; note?: ReactNode }) {
  const own = useRef<SVGSVGElement>(null), r = svg ?? own;
  return <figure className="fig not-prose copybox"><CopyFigure svg={() => r.current} /><svg ref={r} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={label}>{children}</svg>{controls && <div className="controls">{controls}</div>}{note && <figcaption>{note}</figcaption>}</figure>;
}
/** Which sliders move by themselves, and from where to where. Empty on real pages: there the reader moves them. */
export const Play = createContext<Record<string, [number, number]>>({});
export function Slide({ name, value, set, min, max, step, unit = '', digits = 0 }: { name: string; value: number; set: (n: number) => void; min: number; max: number; step: number; unit?: string; digits?: number }) {
  const go = useContext(Play)[name], put = useRef(set), box = useRef<HTMLLabelElement>(null), now = useRef(value); put.current = set; now.current = value;
  useEffect(() => {
    if (!go || matchMedia('(prefers-reduced-motion: reduce)').matches) return; // It starts from where the handle is, so pressing Play doesn't jump.
    let raf = 0, last = 0, t = 1700 * Math.acos(Math.max(-1, Math.min(1, 1 - 2 * (now.current - go[0]) / (go[1] - go[0] || 1))));
    const tick = (now: number) => { raf = requestAnimationFrame(tick); if (now - last < 32) return; t += Math.min(50, now - last); last = now; const v = go[0] + (go[1] - go[0]) * (0.5 - 0.5 * Math.cos(t / 1700)); put.current(Math.round(v / step) * step); };
    const o = new IntersectionObserver(e => { cancelAnimationFrame(raf); if (e.at(-1)!.isIntersecting) raf = requestAnimationFrame(tick); }); o.observe(box.current!); return () => { o.disconnect(); cancelAnimationFrame(raf); };
  }, [go, step]);
  return <label className="slide" ref={box}><span>{name}</span><input type="range" min={min} max={max} step={step} value={value} aria-valuetext={value.toFixed(digits) + unit} onChange={e => set(+e.target.value)} style={{ '--p': `${(value - min) / (max - min) * 100}%` } as any} /><output>{value.toFixed(digits)}{unit}</output></label>;
}
/** A row of choices, one pressed at a time. */
export const Pick = ({ of, at, set, label }: { of: string[]; at: number; set: (i: number) => void; label: string }) => <div className="toggles" role="group" aria-label={label}>{of.map((n, i) => <button key={n} className="btn" aria-pressed={at === i} onClick={() => set(i)}>{n}</button>)}</div>;
/** A smooth measured line. */
export const Curve = ({ p, color = BLUE, width = 2.6, dash }: { p: [number, number][]; color?: string; width?: number; dash?: string }) => <path d={'M' + p.map(q => `${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join('L')} fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash} />;
/** Give it a data box and it returns pixel functions. x and y move the whole chart, for figures that hold two. */
export function useAxes(x0: number, x1: number, y0: number, y1: number, w = 680, h = 320, x = 0, y = 0) {
  return useMemo(() => { const m = { l: x + (w < 560 ? 42 : 58), r: w < 560 ? 12 : 18, t: y + 18, b: 44 }, R = x + w - m.r, B = y + h - m.b; return { X: (v: number) => m.l + (v - x0) / (x1 - x0) * (R - m.l), Y: (v: number) => B - (v - y0) / (y1 - y0) * (B - m.t), L: m.l, R, T: m.t, B }; }, [x0, x1, y0, y1, w, h, x, y]);
}
export function Axes({ a, xs, ys, xl, yl, fx = String, fy = String }: { a: ReturnType<typeof useAxes>; xs: number[]; ys: number[]; xl: string; yl: string; fx?: (v: number) => string; fy?: (v: number) => string }) {
  return <><path d={`M${a.L} ${a.B}H${a.R}`} stroke="#4a4a4a" strokeWidth={1.4} />
    {ys.map(v => <text key={v} x={a.L - 10} y={a.Y(v) + 4} className="tick" textAnchor="end">{fy(v)}</text>)}
    {xs.map(v => <text key={v} x={a.X(v)} y={a.B + 20} className="tick" textAnchor="middle">{fx(v)}</text>)}
    <Label x={(a.L + a.R) / 2} y={a.B + 39} size={16} color="#a8a8a8">{xl}</Label><Label x={a.L + 12} y={a.T + 4} size={16} anchor="start" color="#a8a8a8">{yl}</Label></>;
}
