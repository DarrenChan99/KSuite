import { useEffect, useRef, useState } from 'react';
import uPlot from 'uplot';
import { Plus, X, Pause, Play } from 'lucide-react';
import { S, useStore, show, last } from './store';

/** Lavender is missing on purpose. In K Suite it means the agent. */
export const COLORS = ['#7cc8ff', '#f5b83d', '#5fd39a', '#ff8a6b', '#f29ac0', '#6fd6cf', '#c9d36a', '#b6b6b6'];
export const color = (name: string) => /target|goal|setpoint/i.test(name) ? '#b6b6b6' : COLORS[Math.max(0, S.names.filter(n => !/target|goal|setpoint/i.test(n)).indexOf(name)) % (COLORS.length - 1)];
const sync = uPlot.sync('k');
export const DRAG = 'text/k-signal';

/** The saved run lined up on the live time axis, so both start together. */
function ghost(name: string, T: number[]) {
  const r = S.runs.find(r => r.n === S.ghost), c = r?.cols.get(name), start = S.runStart ?? S.runs[0]?.t0;
  if (!r || !c || start == null) return T.map(() => undefined);
  let j = 0;
  return T.map(t => { const want = t - start + r.t0; if (want < r.t[0] || want > r.t.at(-1)!) return null; while (j < r.t.length - 1 && r.t[j] < want) j++; return c[j]; });
}

export function Graph({ signals, onChange }: { signals: string[]; onChange: (s: string[]) => void }) {
  useStore();
  const box = useRef<HTMLDivElement>(null), plot = useRef<uPlot | null>(null);
  const [span, setSpan] = useState(15), [paused, setPaused] = useState(false), [over, setOver] = useState(false), [cursor, setCursor] = useState<number | null>(null), [pick, setPick] = useState(false);
  const held = useRef<uPlot.AlignedData | null>(null);
  const key = signals.join('|') + S.ghost;

  useEffect(() => {
    const el = box.current!;
    const axis = { stroke: '#929292', font: '12px "Geist Mono", monospace', grid: { stroke: '#272727', width: 1 }, ticks: { show: false } };
    const u = new uPlot({
      width: el.clientWidth || 400, height: el.clientHeight || 200, pxAlign: false, legend: { show: false },
      cursor: { sync: { key: 'k' }, drag: { x: true, y: false }, points: { size: 6 } },
      scales: { x: { time: false } },
      axes: [{ ...axis, values: (_u, v) => v.map(x => `${+x.toFixed(2)}s`), size: 28 }, { ...axis, size: 52 }],
      series: [{}, ...signals.map(n => ({ stroke: () => color(n), width: 1.75, dash: /target|goal|setpoint/i.test(n) ? [6, 5] : undefined, points: { show: false } })),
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
    sync.sub(u); plot.current = u; held.current = null;
    const ro = new ResizeObserver(() => u.setSize({ width: el.clientWidth, height: el.clientHeight })); ro.observe(el);
    return () => { ro.disconnect(); sync.unsub(u); u.destroy(); plot.current = null; };
  }, [key]);

  useEffect(() => {
    const u = plot.current; if (!u) return;
    if (!paused || !held.current || held.current.length !== u.series.length) {
      let a = 0; const end = S.t.at(-1) ?? 0; while (a < S.t.length && S.t[a] < end - span * 1000) a++;
      const T = S.t.slice(a);
      held.current = [T.map(t => t / 1000), ...signals.map(n => S.cols.get(n)?.slice(a) ?? T.map(() => undefined)), ...(S.ghost == null ? [] : signals.map(n => ghost(n, T)))] as any;
      u.setData(held.current!, true);
      if (T.length) u.setScale('x', { min: end / 1000 - span, max: end / 1000 });
    }
  });

  const add = (n: string) => { if (n && !signals.includes(n)) onChange([...signals, n]); };
  const at = (i: number) => cursor != null && held.current ? (held.current[i + 1] as any)?.[cursor] ?? null : last(signals[i]);
  const rest = [...S.cols.keys()].filter(n => !signals.includes(n));
  return <div className={'graph' + (over ? ' over' : '')} onDragOver={e => { if (e.dataTransfer.types.includes(DRAG)) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={e => { setOver(false); add(e.dataTransfer.getData(DRAG)); }}>
    <div className="ghead">
      {signals.map((n, i) => <span className="key" key={n}><i style={{ background: color(n) }} />{n.split('/').pop()}<b>{show(at(i) == null ? null : +(at(i) as number).toFixed(3))}</b><button aria-label={`Remove ${n}`} onClick={() => onChange(signals.filter(s => s !== n))}><X size={12} /></button></span>)}
      <span className="menu"><button className="ic" aria-label="Add a signal" title="Add a signal" onClick={() => setPick(!pick)}><Plus size={15} /></button>
        {pick && <div className="pop" onMouseLeave={() => setPick(false)}>{rest.length ? rest.map(n => <button key={n} onClick={() => { add(n); setPick(false); }}><i style={{ background: color(n) }} />{n}</button>) : <p>Every signal is already here.</p>}</div>}</span>
      <span className="sp" />
      <select aria-label="Time shown" value={span} onChange={e => setSpan(+e.target.value)}>{[5, 15, 30, 60, 180].map(s => <option key={s} value={s}>{s < 60 ? `${s} s` : `${s / 60} min`}</option>)}</select>
      <button className="ic" aria-label={paused ? 'Resume' : 'Pause'} title={paused ? 'Resume' : 'Pause this graph'} onClick={() => setPaused(!paused)}>{paused ? <Play size={14} /> : <Pause size={14} />}</button>
    </div>
    <div className="plot" ref={box} />
    {!signals.length && <p className="hint">Drag a signal here, or press the plus.</p>}
  </div>;
}
