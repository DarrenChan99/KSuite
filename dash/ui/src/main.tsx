import { useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { DockviewReact, type DockviewApi, type IDockviewPanelProps } from 'dockview-react';
import { Activity, SlidersHorizontal, ScrollText, Bot, History, Map as MapIcon, Square, Play, Power, LineChart, X } from 'lucide-react';
import 'dockview-react/dist/styles/dockview.css';
import 'uplot/dist/uPlot.min.css';
import './style.css';
import { S, useStore, connect, cmd, isDemo } from './store';
import { Graph } from './Graph';
import { Signals, Tune, Runs, Logs, Agent, Field } from './panels';
import { CopyToAgent } from './Copy';

const GraphPanel = (p: IDockviewPanelProps<{ signals: string[] }>) => {
  const [signals, set] = useState(p.params.signals ?? []);
  return <Graph signals={signals} onChange={s => { set(s); p.api.updateParameters({ signals: s }); p.api.setTitle(title(s)); }} />;
};
const title = (s: string[]) => s.length ? s.map(n => n.split('/').pop()).join(', ') : 'Graph';
const views = { graph: GraphPanel, field: () => <Field /> };
const LAYOUT = 'k-dash-layout-1', SIDES = 'k-dash-sides-1';

type Tool = 'signals' | 'tune' | 'agent' | 'runs' | 'logs';
const TOOLS: Record<Tool, { side: 'left' | 'right' | 'bottom'; name: string; icon: typeof Activity }> = {
  tune: { side: 'left', name: 'Tune', icon: SlidersHorizontal }, signals: { side: 'left', name: 'Signals', icon: Activity },
  agent: { side: 'right', name: 'Agent', icon: Bot }, runs: { side: 'right', name: 'Runs', icon: History }, logs: { side: 'bottom', name: 'Logs', icon: ScrollText },
};
type Sides = { left: Tool | null; right: Tool | null; bottom: Tool | null; w: { left: number; right: number; bottom: number } };
const load = <T,>(k: string, d: T): T => { try { return JSON.parse(localStorage.getItem(k)!) ?? d; } catch { return d; } };

function App() {
  useStore();
  const dock = useRef<DockviewApi | null>(null), small = innerWidth < 900;
  const [sides, setSides] = useState<Sides>(() => isDemo || small ? { left: small ? null : 'tune', right: innerWidth > 1150 ? 'agent' : null, bottom: null, w: { left: 270, right: 300, bottom: 200 } } : load(SIDES, { left: 'tune', right: 'agent', bottom: null, w: { left: 280, right: 320, bottom: 200 } }));
  useEffect(() => { if (!isDemo) localStorage.setItem(SIDES, JSON.stringify(sides)); }, [sides]);
  const n = useRef(Date.now());
  const addGraph = useCallback((signals: string[]) => dock.current?.addPanel({ id: `g${n.current++}`, component: 'graph', title: title(signals), params: { signals } }), []);
  const addField = () => { const f = dock.current?.getPanel('field'); if (f) f.api.setActive(); else dock.current?.addPanel({ id: 'field', component: 'field', title: 'Field' }); };
  const toggle = (t: Tool) => setSides(s => { const side = TOOLS[t].side; const next = { ...s, [side]: s[side] === t ? null : t }; if (small && side !== 'bottom' && next[side]) next[side === 'left' ? 'right' : 'left'] = null; if (small && t === 'logs' && next.bottom) next.left = next.right = null; return next; });
  const [choice, setChoice] = useState(''), op = S.phase === 'stopped' ? choice || S.op || S.ops[0]?.name || '' : S.op;

  // Plain functions, not components. A component made here is a new one on every sample, so its buttons would be replaced mid-click.
  const stripe = (side: 'left' | 'right') => <nav className={'stripe ' + side} aria-label={`${side} tools`}>
    {(Object.keys(TOOLS) as Tool[]).filter(t => TOOLS[t].side === side).map(tab)}
    <span className="sp" />{side === 'left' && tab('logs')}</nav>;
  const tab = (t: Tool) => { const I = TOOLS[t].icon, on = sides[TOOLS[t].side] === t; return <button key={t} className={'tab' + (t === 'agent' && S.agent ? ' live' : '')} aria-pressed={on} onClick={() => toggle(t)}><I size={19} strokeWidth={1.6} /><span>{TOOLS[t].name}</span></button>; };
  const tool = (side: 'left' | 'right' | 'bottom') => { const t = sides[side]; if (!t) return null;
    const drag = (e: React.PointerEvent) => { const a = side === 'bottom' ? e.clientY : e.clientX, w = sides.w[side]; e.currentTarget.setPointerCapture(e.pointerId); const el = e.currentTarget as HTMLElement;
      el.onpointermove = m => { const d = (side === 'bottom' ? m.clientY : m.clientX) - a; setSides(s => ({ ...s, w: { ...s.w, [side]: Math.max(side === 'bottom' ? 110 : 210, Math.min(side === 'bottom' ? innerHeight * 0.6 : 560, w + (side === 'left' ? d : -d))) } })); }; el.onpointerup = () => { el.onpointermove = null; }; };
    return <aside className={'tool ' + side} style={side === 'bottom' ? { height: sides.w.bottom } : { width: sides.w[side] }}><header><h2>{TOOLS[t].name}</h2><button className="ic" aria-label={`Close ${TOOLS[t].name}`} onClick={() => toggle(t)}><X size={15} /></button></header>
      {t === 'signals' ? <Signals open={s => addGraph([s])} /> : t === 'tune' ? <Tune /> : t === 'agent' ? <Agent /> : t === 'runs' ? <Runs /> : <Logs />}<div className="grip" onPointerDown={drag} /></aside>; };

  return <div className="app">
    <header className="top"><b className="logo">K Dash</b>
      <select className="op" aria-label="OpMode" value={op} disabled={S.phase !== 'stopped'} onChange={e => setChoice(e.target.value)}>{S.ops.map(o => <option key={o.name}>{o.name}</option>)}{!S.ops.length && <option>No OpModes</option>}</select>
      {S.phase === 'stopped' && <button className="btn" disabled={!op || S.link !== 'live'} onClick={() => cmd.op('init', op)}><Power size={15} />Init</button>}
      {S.phase === 'init' && <button className="btn go" onClick={() => cmd.op('start')}><Play size={15} />Start</button>}
      {S.phase !== 'stopped' && <button className="btn stop" onClick={() => cmd.op('stop')}><Square size={14} />Stop</button>}
      <span className={'phase ' + S.phase}>{S.phase === 'running' ? 'Running' : S.phase === 'init' ? 'Ready' : 'Stopped'}</span>
      <span className="sp" />
      <button className="btn ghosty" onClick={() => addGraph([])}><LineChart size={15} /><span>Graph</span></button><button className="btn ghosty" onClick={addField}><MapIcon size={15} /><span>Field</span></button>
      <CopyToAgent />
    </header>
    <div className="mid">{stripe('left')}{tool('left')}
      <main><div className="dock"><DockviewReact className="dockview-theme-k" components={views} onReady={e => {
        dock.current = e.api;
        const saved = isDemo ? null : load<any>(LAYOUT, null);
        try { if (!saved) throw 0; e.api.fromJSON(saved); } catch {
          e.api.clear();
          const a = e.api.addPanel({ id: 'g1', component: 'graph', title: 'target, speed', params: { signals: ['flywheel/target', 'flywheel/speed'] } });
          const b = e.api.addPanel({ id: 'g2', component: 'graph', title: 'error', params: { signals: ['flywheel/error'] }, position: { referencePanel: a, direction: 'below' } });
          if (innerWidth > 760) e.api.addPanel({ id: 'g3', component: 'graph', title: 'power', params: { signals: ['flywheel/power'] }, position: { referencePanel: b, direction: 'right' } });
        }
        if (!isDemo) e.api.onDidLayoutChange(() => localStorage.setItem(LAYOUT, JSON.stringify(e.api.toJSON())));
      }} /></div>{tool('bottom')}</main>
      {tool('right')}{stripe('right')}</div>
    <footer className="status"><span className={'link ' + S.link}>{S.link === 'live' ? S.robot : S.link === 'lost' ? 'Lost the robot. Trying again every second.' : 'Looking for the robot'}</span>{isDemo && <span>Physics from one real Kalipso wheel. The ball dip is invented.</span>}<span className="sp" /><span className={S.battery != null && S.battery < 11 ? 'low' : ''}>{S.battery == null ? '' : `${S.battery.toFixed(2)} V`}</span></footer>
    {S.toast && <div className="toast" role="status">{S.toast}</div>}
  </div>;
}
connect();
createRoot(document.getElementById('root')!).render(<App />);
