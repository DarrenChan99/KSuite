import { useState } from 'react';
import { Pin, PinOff } from 'lucide-react';
import { S, useStore, isDemo } from '../store';
import { color, dragSignal } from '../Graph';
import './Telemetry.css';

const KEY = 'k-dash-pins-1';
const load = (): string[] => { try { const l = isDemo ? null : JSON.parse(localStorage.getItem(KEY)!); return Array.isArray(l) ? l : ['Speed']; } catch { return ['Speed']; } };

/** One line in two, at the first separator. A line with several items on it stays whole, like on the Driver Station. */
export function split(line: string, c: string, i: string): { name: string; value: string } | null {
  const at = c ? line.indexOf(c) : -1; if (at <= 0 || (i && line.includes(i))) return null;
  return { name: line.slice(0, at).trim(), value: line.slice(at + c.length).trim() };
}

/** The last few seconds of a value, so a pinned number also shows where it is going. */
function Spark({ signal }: { signal: string }) {
  const c = S.cols.get(signal), end = S.t.at(-1); if (!c || end == null) return null;
  const p: [number, number][] = []; for (let i = S.t.length - 1; i >= 0 && S.t[i] > end - 10000; i--) { const v = c[i]; if (v === null) break; if (v !== undefined) p.push([S.t[i], v]); }
  if (p.length < 3) return null;
  const v = p.map(x => x[1]), lo = Math.min(...v), hi = Math.max(...v), y = (n: number) => hi - lo < 1e-9 ? 14 : 26 - (n - lo) / (hi - lo) * 24;
  return <svg className="spark" viewBox="0 0 100 28" preserveAspectRatio="none" aria-hidden="true"><polyline points={p.map(([t, n]) => `${(100 - (end - t) / 100).toFixed(1)},${y(n).toFixed(1)}`).join(' ')} fill="none" stroke={color(signal)} strokeWidth="1.5" vectorEffect="non-scaling-stroke" /></svg>;
}

/** The Driver Station's lines, as the team's own telemetry calls send them. Pinned ones are big enough to read from across the pit. */
export default function Telemetry() {
  useStore(); const [pins, setPins] = useState(load), { l, c, i } = S.screen;
  const pin = (n: string) => setPins(p => { const q = p.includes(n) ? p.filter(x => x !== n) : [...p, n]; if (!isDemo) try { localStorage.setItem(KEY, JSON.stringify(q)); } catch { /* Only lost on the next reload. */ } return q; });
  const rows = l.map(line => ({ line, two: split(line, c, i) })), big = rows.filter(r => r.two && pins.includes(r.two.name)), rest = rows.filter(r => !big.includes(r));
  const drag = (n: string) => { const s = 'telemetry/' + n; return S.cols.has(s) && !matchMedia('(pointer: coarse)').matches ? { draggable: true, onDragStart: (e: React.DragEvent) => dragSignal(e, s), title: 'Drag onto a graph' } : {}; };
  const Btn = (n: string) => { const on = pins.includes(n), I = on ? PinOff : Pin; return <button className="ic" aria-label={`${on ? 'Unpin' : 'Pin'} ${n}`} title={on ? 'Unpin' : 'Pin, to make it big'} onClick={() => pin(n)}><I size={14} /></button>; };
  if (!l.length) return <div className="tele"><p className="empty">{S.phase === 'stopped' ? 'Nothing yet. Your telemetry shows here when an OpMode runs.' : <>No lines yet. This shows what your OpMode sends with <code>telemetry.addData()</code> and <code>telemetry.update()</code>.</>}</p></div>;
  return <div className={'tele' + (S.phase === 'stopped' || S.link !== 'live' ? ' old' : '')}>
    {(S.phase === 'stopped' || S.link !== 'live') && <p className="note">{S.link !== 'live' ? 'Lost the robot. These are the last lines.' : 'Stopped. These are the last lines.'}</p>}
    {!!big.length && <div className="pins">{big.map(({ two }, k) => <section key={k + two!.name} {...drag(two!.name)}><header><span>{two!.name}</span>{Btn(two!.name)}</header><b>{two!.value || '–'}</b><Spark signal={'telemetry/' + two!.name} /></section>)}</div>}
    <ul>{rest.map(({ line, two }, k) => two ? <li key={k} {...drag(two.name)}><span>{two.name}</span><b>{two.value}</b>{Btn(two.name)}</li> : <li key={k} className="whole">{line || '\u00a0'}</li>)}</ul>
  </div>;
}
