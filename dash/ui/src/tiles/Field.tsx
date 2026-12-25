import { useEffect, useMemo, useRef, useState } from 'react';
import { S, useStore, held, isDemo, type Num } from '../store';
import { toFtc, toScene, type Sys } from './fieldmap';
import { createFlat, type Drawing, type Picture, type View } from './fieldview';
import { create3d } from './field3d';
import * as picture from './robotpic';
import './field.css';

type Saved = { view: View; sys: Sys; unit: 'm' | 'in'; length: number; width: number };
const KEY = 'k-dash-field-1', HALF = 18.29, LEAST = 0.2, MOST = 0.8;
const saved = (): Saved => { const d: Saved = { view: 'top', sys: 'ftc', unit: 'm', length: 0.45, width: 0.45 }; try { const s = JSON.parse(localStorage.getItem(KEY)!); return { ...d, ...(s?.size && { length: s.size, width: s.size }), ...s }; } catch { return d; } };
/** Each wall's name, and the middle of that wall. +x and +y are written on the walls they point at. */
const WALLS: Record<Sys, [text: string, x: number, z: number, side?: boolean][]> = {
  ftc: [['Audience  +x', 0, HALF], ['Far side', 0, -HALF], ['Blue  +y', HALF, 0, true], ['Red', -HALF, 0, true]],
  pedro: [['Audience', 0, HALF], ['Far side  +y', 0, -HALF], ['Blue  +x', HALF, 0, true], ['Red', -HALF, 0, true], ['0, 0', -HALF, HALF]],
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
  const [o, set] = useState(saved), put = (p: Partial<Saved>) => set(o => { const n = { ...o, ...p }; try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { /* Full or blocked. A throw here takes the whole page down, Stop button and all. */ } return n; });
  const [flat, setFlat] = useState(false);
  const [menu, setMenu] = useState(false), [url, setUrl] = useState(picture.stored), [image, setImage] = useState<HTMLImageElement | null>(null), [note, setNote] = useState('');
  useEffect(() => { if (!url) return setImage(null); const i = new Image(); let on = true; i.src = url; i.decode().then(() => { if (on) setImage(i); }, () => { if (on) { picture.forget(); setUrl(null); } }); return () => { on = false; }; }, [url]);
  const pick = (file?: File) => { if (!file) return; setNote(''); picture.take(file).then(p => { setUrl(p.url); if (!p.kept) setNote('This browser would not store it, so it is gone when you close the page.'); }, e => setNote(e.message)); };
  const robotButton = useRef<HTMLButtonElement>(null), menuBox = useRef<HTMLDivElement>(null);
  // Wherever the keyboard is, Escape or a click outside closes the Robot box and goes back to its button.
  useEffect(() => {
    if (!menu) return;
    const shut = () => { setMenu(false); robotButton.current?.focus(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); shut(); } };
    const out = (e: Event) => { const t = e.target as Node; if (menuBox.current?.contains(t) || robotButton.current?.contains(t)) return; setMenu(false); setTimeout(() => { if (document.activeElement === document.body) robotButton.current?.focus(); }); };
    addEventListener('keydown', key, true); addEventListener('pointerdown', out, true);
    return () => { removeEventListener('keydown', key, true); removeEventListener('pointerdown', out, true); };
  }, [menu]);
  const side = (name: 'length' | 'width', text: string) => <label>{text}<input type="number" min={LEAST} max={MOST} step={0.01} key={o[name]} defaultValue={o[name]} aria-label={`Robot ${name} in metres`} onBlur={e => { const v = +e.target.value; if (v >= LEAST && v <= MOST) put({ [name]: v }); else e.target.value = String(o[name]); }} onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }} />m</label>;
  const box = useRef<HTMLDivElement>(null), drawing = useRef<Drawing | null>(null), shown = useRef<Picture | null>(null), sys = useRef(o.sys); sys.current = o.sys;
  /** The wall names follow the camera. */
  const place = useRef(() => {
    const d = drawing.current, el = box.current; if (!d || !el) return;
    const above = el.classList.contains('top'), w = el.clientWidth, h = el.clientHeight;
    el.querySelectorAll<HTMLElement>(':scope>span').forEach((s, i) => {
      let [, x, z] = WALLS[sys.current][i];
      // Turned, the HIVE hides the middle of the far wall, so the names sit along it, to one side.
      if (!above && (!x || !z)) { x ||= HALF * 0.65; z ||= -HALF * 0.65; }
      // Just outside the wall, and never off the edge.
      const [cx, cy] = d.at(0, 0), [px, py] = d.at(x, z), n = Math.hypot(px - cx, py - cy) || 1, ux = (px - cx) / n, uy = (py - cy) / n, b = s.getBoundingClientRect(), by = 3 + Math.abs(ux) * b.width / 2 + Math.abs(uy) * b.height / 2;
      s.style.left = Math.max(b.width / 2 + 2, Math.min(w - b.width / 2 - 2, px + ux * by)) + 'px'; s.style.top = Math.max(b.height / 2 + 2, Math.min(h - b.height / 2 - 2, py + uy * by)) + 'px';
    });
  }).current;

  useEffect(() => {
    const el = box.current!; let d: Drawing;
    try { d = flat ? createFlat(el, place) : create3d(el, place, () => setFlat(true)); } catch (e) { console.warn('No 3D field', e); setFlat(true); return; }
    drawing.current = d; shown.current = null;
    const ro = new ResizeObserver(() => d.size(el.clientWidth, el.clientHeight)); ro.observe(el);
    return () => { ro.disconnect(); drawing.current = null; d.dispose(); };
  }, [flat, place]);

  const x = held('pose/x'), y = held('pose/y'), h = held('pose/heading'), tx = held('pose/targetX'), ty = held('pose/targetY');
  const at = x != null && y != null ? toFtc(o.sys, { x, y, h: h ?? 0 }) : null;
  const run = S.ghost == null ? undefined : S.runs.find(r => r.n === S.ghost);
  // A saved run does not change, and can be long.
  const ghost = useMemo(() => path(run?.cols.get('pose/x'), run?.cols.get('pose/y'), o.sys, Infinity), [run, o.sys]);

  useEffect(() => { const d = drawing.current; if (!d) return; d.view(o.view); d.size(box.current!.clientWidth, box.current!.clientHeight); }, [o.view, o.sys, flat]);
  useEffect(() => {
    const d = drawing.current; if (!d) return;
    const was = shown.current, trail = path(S.cols.get('pose/x'), S.cols.get('pose/y'), o.sys, 3000);
    const p: Picture = { robot: at && [...toScene(at), h == null ? null : at.h], length: o.length, width: o.width, image, target: tx != null && ty != null ? toScene(toFtc(o.sys, { x: tx, y: ty, h: 0 })) : null,
      trail: was && same(was.trail, trail) ? was.trail : trail, ghost };
    // Nothing moved, nothing to draw.
    if (was && was.trail === p.trail && was.ghost === p.ghost && was.image === p.image && String([was.robot, was.length, was.width, was.target]) === String([p.robot, p.length, p.width, p.target])) return;
    shown.current = p; d.show(p);
  });

  // Half the field is 1.83 m. Far past that the units or the coordinate choice are wrong, and the drawing shows no robot.
  const off = !!at && Math.max(Math.abs(at.x), Math.abs(at.y)) > 2.1;
  const inches = o.sys === 'pedro' || o.unit === 'in';
  const len = (v: Num) => v == null ? '–' : o.sys === 'pedro' ? `${v.toFixed(1)} in` : inches ? `${(v / 0.0254).toFixed(1)} in` : `${v.toFixed(2)} m`;
  const seg = (name: string, of: [string, string][], now: string, pick: (v: string) => void, off = false) => <div className="pick" role="group" aria-label={name}>{of.map(([v, text]) => <button key={v} aria-pressed={now === v} disabled={off} onClick={() => pick(v)}>{text}</button>)}</div>;
  return <div className="field3d">
    <div className="fbar">
      {seg('View', [['top', 'Top'], ['3d', '3D']], flat ? 'top' : o.view, v => put({ view: v as View }), flat)}
      <select aria-label="Coordinates you send" title="What your x and y mean" value={o.sys} onChange={e => put({ sys: e.target.value as Sys })}><option value="ftc">FTC, m</option><option value="pedro">Pedro, in</option></select>
      <button ref={robotButton} className="fbtn" aria-expanded={menu} onClick={() => setMenu(m => !m)}>Robot</button>
      {menu && <div ref={menuBox} className="fmenu" role="group" aria-label="Robot">
        {side('length', 'Length')}{side('width', 'Width')}
        <label className="file">Picture from above, front up<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-label="Picture of your robot from above" onChange={e => { pick(e.target.files?.[0]); e.target.value = ''; }} /></label>
        {url && <button className="fbtn" onClick={() => { picture.forget(); setUrl(null); setNote(''); }}>Remove picture</button>}
        {note && <p role="alert">{note}</p>}
        <p>The picture stays in this browser. Its middle is the point your odometry reports.</p>
      </div>}
    </div>
    <div ref={box} className={'fview ' + (flat ? 'top' : o.view)}>
      {WALLS[o.sys].map(([text, , , side]) => <span key={o.sys + text} className={side ? 'side' : undefined}>{text}</span>)}
      {x == null && <p className="hint">{isDemo ? 'Run Drive Square to see the robot here.' : <>Call <code>KDash.pose(x, y, heading)</code> to see the robot here.</>}</p>}
      {off && <p className="hint" role="status">The robot is off the field. {o.sys === 'ftc' ? 'FTC wants meters from the middle.' : 'Pedro wants inches from the corner.'}</p>}
    </div>
    <div className="fread" aria-label="Robot position"><span>x <b>{len(x)}</b></span><span>y <b>{len(y)}</b></span><span>heading <b>{h == null ? '–' : `${Math.round(Math.atan2(Math.sin(h), Math.cos(h)) * 180 / Math.PI)}°`}</b></span>{o.sys === 'ftc' && <button className="unit" title="Read in metres or inches" aria-label={`Read in ${inches ? 'inches' : 'metres'}. Change`} onClick={() => put({ unit: inches ? 'm' : 'in' })}>{inches ? 'in' : 'm'}</button>}{flat && <span>No 3D in this browser, so this is the flat drawing.</span>}</div>
  </div>;
}
