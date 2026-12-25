import { useEffect, useMemo, useRef, useState } from 'react';
import { S, useStore, last, isDemo, type Num } from '../store';
import { toFtc, toScene, type Sys } from './fieldmap';
import { createFlat, type Drawing, type Picture, type View } from './fieldview';
import { create3d } from './field3d';
import './field.css';

type Saved = { view: View; sys: Sys; unit: 'm' | 'in'; size: number };
const KEY = 'k-dash-field-1', HALF = 18.29, OUT = HALF * 1.075;
const saved = (): Saved => { const d: Saved = { view: 'top', sys: 'ftc', unit: 'm', size: 0.45 }; try { return { ...d, ...JSON.parse(localStorage.getItem(KEY)!) }; } catch { return d; } };
/** Each wall's name, and where it is. +x and +y are written on the walls they point at. */
const WALLS: Record<Sys, [text: string, x: number, z: number, side?: boolean][]> = {
  ftc: [['Audience  +x', 0, OUT], ['Far side', 0, -OUT], ['Blue  +y', OUT, 0, true], ['Red', -OUT, 0, true]],
  pedro: [['Audience', 0, OUT], ['Far side  +y', 0, -OUT], ['Blue  +x', OUT, 0, true], ['Red', -OUT, 0, true], ['0, 0', -HALF * 1.01, OUT]],
};

/** The newest 3000 samples of a pose, as pieces of line. A null is a real gap, so no piece crosses it. */
function path(cx: Num[] | undefined, cy: Num[] | undefined, sys: Sys, rows: number) {
  const out: number[] = []; if (!cx || !cy) return out;
  let px: number | null = null, pz = 0;
  for (let i = Math.max(0, cx.length - rows); i < cx.length; i++) {
    const x = cx[i], y = cy[i]; if (x === null || y === null) px = null; if (x == null || y == null) continue;
    const [sx, sz] = toScene(toFtc(sys, { x, y, h: 0 }));
    if (px != null) { if (Math.hypot(sx - px, sz - pz) < 0.05) continue; out.push(px, pz, sx, sz); } px = sx; pz = sz;
  }
  return out;
}
const same = (a: number[], b: number[]) => a.length === b.length && a[0] === b[0] && a[a.length - 1] === b[b.length - 1] && a[a.length - 2] === b[b.length - 2];

export default function Field() {
  useStore();
  const [o, set] = useState(saved), put = (p: Partial<Saved>) => set(o => { const n = { ...o, ...p }; localStorage.setItem(KEY, JSON.stringify(n)); return n; });
  const [flat, setFlat] = useState(false);
  const box = useRef<HTMLDivElement>(null), drawing = useRef<Drawing | null>(null), shown = useRef<Picture | null>(null), sys = useRef(o.sys); sys.current = o.sys;
  /** The wall names follow the camera. */
  const place = useRef(() => {
    const d = drawing.current, el = box.current; if (!d || !el) return;
    el.querySelectorAll<HTMLElement>(':scope>span').forEach((s, i) => { const [, x, z] = WALLS[sys.current][i], [left, top] = d.at(x, z); s.style.left = left + 'px'; s.style.top = top + 'px'; });
  }).current;

  useEffect(() => {
    const el = box.current!; let d: Drawing;
    try { d = flat ? createFlat(el, place) : create3d(el, place, () => setFlat(true)); } catch (e) { console.warn('No 3D field', e); setFlat(true); return; }
    drawing.current = d; shown.current = null;
    const ro = new ResizeObserver(() => d.size(el.clientWidth, el.clientHeight)); ro.observe(el);
    return () => { ro.disconnect(); drawing.current = null; d.dispose(); };
  }, [flat, place]);

  const x = last('pose/x'), y = last('pose/y'), h = last('pose/heading'), tx = last('pose/targetX'), ty = last('pose/targetY');
  const at = x != null && y != null ? toFtc(o.sys, { x, y, h: h ?? 0 }) : null;
  const run = S.ghost == null ? undefined : S.runs.find(r => r.n === S.ghost);
  // A saved run does not change, and can be long.
  const ghost = useMemo(() => path(run?.cols.get('pose/x'), run?.cols.get('pose/y'), o.sys, Infinity), [run, o.sys]);

  useEffect(() => { const d = drawing.current; if (!d) return; d.view(o.view); d.size(box.current!.clientWidth, box.current!.clientHeight); }, [o.view, o.sys, flat]);
  useEffect(() => {
    const d = drawing.current; if (!d) return;
    const was = shown.current, trail = path(S.cols.get('pose/x'), S.cols.get('pose/y'), o.sys, 3000);
    const p: Picture = { robot: at && [...toScene(at), at.h], size: o.size, target: tx != null && ty != null ? toScene(toFtc(o.sys, { x: tx, y: ty, h: 0 })) : null,
      trail: was && same(was.trail, trail) ? was.trail : trail, ghost };
    // Nothing moved, nothing to draw.
    if (was && was.trail === p.trail && was.ghost === p.ghost && String([was.robot, was.size, was.target]) === String([p.robot, p.size, p.target])) return;
    shown.current = p; d.show(p);
  });

  const inches = o.sys === 'pedro' || o.unit === 'in';
  const len = (v: Num) => v == null ? '–' : o.sys === 'pedro' ? `${v.toFixed(1)} in` : inches ? `${(v / 0.0254).toFixed(1)} in` : `${v.toFixed(2)} m`;
  const seg = (name: string, of: [string, string][], now: string, pick: (v: string) => void, off = false) => <div className="pick" role="group" aria-label={name}>{of.map(([v, text]) => <button key={v} aria-pressed={now === v} disabled={off} onClick={() => pick(v)}>{text}</button>)}</div>;
  return <div className="field3d">
    <div className="fbar">
      {seg('View', [['top', 'Top'], ['3d', '3D']], flat ? 'top' : o.view, v => put({ view: v as View }), flat)}
      <select aria-label="Coordinates you send" title="What your x and y mean" value={o.sys} onChange={e => put({ sys: e.target.value as Sys })}><option value="ftc">FTC, metres</option><option value="pedro">Pedro, inches</option></select>
      {o.sys === 'ftc' && seg('Read in', [['m', 'm'], ['in', 'in']], o.unit, v => put({ unit: v as 'm' | 'in' }))}
      <label>Robot<input type="number" min={0.2} max={0.6} step={0.01} key={o.size} defaultValue={o.size} aria-label="Robot size in metres" onBlur={e => { const v = +e.target.value; if (v >= 0.2 && v <= 0.6) put({ size: v }); else e.target.value = String(o.size); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />m</label>
    </div>
    <div ref={box} className={'fview ' + (flat ? 'top' : o.view)}>
      {WALLS[o.sys].map(([text, , , side]) => <span key={o.sys + text} className={side ? 'side' : undefined}>{text}</span>)}
      {x == null && <p className="hint">{isDemo ? 'Run Drive Square to see the robot here.' : <>Call <code>KDash.pose(x, y, heading)</code> to see the robot here.</>}</p>}
    </div>
    <div className="fread" aria-label="Robot position"><span>x <b>{len(x)}</b></span><span>y <b>{len(y)}</b></span><span>heading <b>{h == null ? '–' : `${Math.round(Math.atan2(Math.sin(h), Math.cos(h)) * 180 / Math.PI)}°`}</b></span>{flat && <span>No 3D in this browser, so this is the flat drawing.</span>}</div>
  </div>;
}
